import { Decimal } from "decimal.js";
import { pool } from "../../../config/database.js";
import { AppError } from "../../../middleware/errorHandler.js";

// Datos necesarios para ejecutar una compra de divisas.
interface BuyData {
  userId: string;
  quoteId: string;
  idempotencyKey: string;
}

// Resultado compartido para compras nuevas y repetidas.
export interface BuyResult {
  transactionId: string;
  type: string;
  sourceCurrency: string;
  sourceAmount: string;
  targetCurrency: string;
  targetAmount: string;
  feeAmount: string;
  exchangeRate: string;
  status: string;
  createdAt: Date | string;
  replayed: boolean;
}

// Formato de UUID utilizado también por depósitos y retiros.
const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

// Construye la respuesta a partir de una fila de transactions.
// La tasa se obtiene de la cotización porque transactions no la almacena.
const buildResult = (
  row: Record<string, unknown>,
  replayed: boolean
): BuyResult => ({
  transactionId: row.id as string,
  type: row.type as string,
  sourceCurrency: row.source_currency as string,
  sourceAmount: new Decimal(String(row.source_amount)).toFixed(2),
  targetCurrency: row.target_currency as string,
  targetAmount: new Decimal(String(row.target_amount)).toFixed(2),
  feeAmount: new Decimal(String(row.fee_amount)).toFixed(2),
  exchangeRate: String(row.exchange_rate),
  status: row.status as string,
  createdAt: row.created_at as Date | string,
  replayed,
});

// Ejecuta la compra de divisas usando una cotización previamente generada.
export const createBuy = async ({
  userId,
  quoteId,
  idempotencyKey,
}: BuyData): Promise<BuyResult> => {
  // Validamos que la cotización tenga formato UUID.
  if (!UUID_REGEX.test(quoteId)) {
    throw new AppError(400, "Invalid quote id", "INVALID_QUOTE_ID");
  }

  // Validamos que la clave de idempotencia tenga formato UUID.
  if (!UUID_REGEX.test(idempotencyKey)) {
    throw new AppError(400, "Invalid idempotency key", "INVALID_IDEMPOTENCY_KEY");
  }

  // Obtenemos una conexión con PostgreSQL.
  const client = await pool.connect();

  // Controlamos el inicio y la reversión de la transacción.
  let transactionStarted = false;
  let destroyClient = false;

  try {
    // 1. Iniciamos la transacción de PostgreSQL.
    await client.query("BEGIN");
    transactionStarted = true;

    // 2. Bloqueamos la cotización para impedir compras concurrentes.
    const quoteResult = await client.query(
      `SELECT id, user_id, source_currency, target_currency,
              source_amount, fee_amount, amount_to_convert,
              exchange_rate, target_amount, expires_at, used_at
       FROM quotes
       WHERE id = $1
       FOR UPDATE`,
      [quoteId]
    );

    // Si la cotización no existe, respondemos 404.
    if (quoteResult.rows.length === 0) {
      throw new AppError(404, "Quote not found", "QUOTE_NOT_FOUND");
    }

    const quote = quoteResult.rows[0];

    // Verificamos que la cotización pertenezca al usuario autenticado.
    // Devolvemos el mismo 404 para no revelar cotizaciones ajenas.
    if (quote.user_id !== userId) {
      throw new AppError(404, "Quote not found", "QUOTE_NOT_FOUND");
    }

    // 3. Bloqueamos la billetera del usuario.
    const walletResult = await client.query(
      "SELECT id FROM wallets WHERE user_id = $1 FOR UPDATE",
      [userId]
    );

    // Verificamos que exista la billetera.
    if (walletResult.rows.length === 0) {
      throw new AppError(404, "Wallet not found", "WALLET_NOT_FOUND");
    }

    const walletId = walletResult.rows[0].id as string;

    // 4. Consultamos si esta clave ya registró una operación.
    // LEFT JOIN porque una clave usada en DEPOSIT/WITHDRAWAL no tiene cotización.
    const existingResult = await client.query(
      `SELECT t.id, t.type, t.quote_id, t.source_currency, t.target_currency,
              t.source_amount, t.target_amount, t.fee_amount, t.status,
              t.created_at, q.exchange_rate
       FROM transactions t
       LEFT JOIN quotes q ON q.id = t.quote_id
       WHERE t.wallet_id = $1 AND t.idempotency_key = $2`,
      [walletId, idempotencyKey]
    );

    // Si la solicitud ya existe, comprobamos que sea la misma compra.
    if (existingResult.rows.length > 0) {
      const existing = existingResult.rows[0];

      const sameRequest =
        existing.type === "BUY" && existing.quote_id === quoteId;

      // Si la clave fue utilizada con otros datos, rechazamos la solicitud.
      if (!sameRequest) {
        throw new AppError(
          409,
          "Idempotency key already used for another operation",
          "IDEMPOTENCY_CONFLICT"
        );
      }

      // Confirmamos la consulta y devolvemos la operación original.
      await client.query("COMMIT");
      transactionStarted = false;

      return buildResult(existing, true);
    }

    // 5. Verificamos que la cotización no esté vencida.
    if (new Date(quote.expires_at).getTime() <= Date.now()) {
      throw new AppError(409, "La cotización ha expirado", "QUOTE_EXPIRED");
    }

    // 6. Verificamos que la cotización no haya sido utilizada.
    if (quote.used_at) {
      throw new AppError(
        409,
        "La cotización ya fue utilizada",
        "QUOTE_ALREADY_USED"
      );
    }

    // 7. Normalizamos los importes persistidos en la cotización.
    const sourceAmount = new Decimal(String(quote.source_amount)).toFixed(2);
    const targetAmount = new Decimal(String(quote.target_amount)).toFixed(2);
    const feeAmount = new Decimal(String(quote.fee_amount)).toFixed(2);

    // 8. Aseguramos que existan las filas de balance de ambas monedas.
    for (const currency of [quote.source_currency, quote.target_currency]) {
      await client.query(
        `INSERT INTO balances (wallet_id, currency_id, amount)
         SELECT $1, id, 0
         FROM currencies
         WHERE code = $2
         ON CONFLICT (wallet_id, currency_id) DO NOTHING`,
        [walletId, currency]
      );
    }

    // 9. Descontamos source_amount de la moneda de origen.
    // Solo se descuenta si existe saldo suficiente.
    const debitResult = await client.query(
      `UPDATE balances b
       SET amount = b.amount - $3, updated_at = NOW()
       FROM currencies c
       WHERE b.wallet_id = $1
         AND b.currency_id = c.id
         AND c.code = $2
         AND b.amount >= $3
       RETURNING b.amount`,
      [walletId, quote.source_currency, sourceAmount]
    );

    // Si no se actualizó el saldo, no hay dinero suficiente.
    if (debitResult.rows.length === 0) {
      throw new AppError(
        409,
        "El saldo disponible es insuficiente",
        "INSUFFICIENT_FUNDS"
      );
    }

    // 10. Acreditamos target_amount en la moneda de destino.
    const creditResult = await client.query(
      `UPDATE balances b
       SET amount = b.amount + $3, updated_at = NOW()
       FROM currencies c
       WHERE b.wallet_id = $1
         AND b.currency_id = c.id
         AND c.code = $2
       RETURNING b.amount`,
      [walletId, quote.target_currency, targetAmount]
    );

    if (creditResult.rows.length === 0) {
      throw new AppError(400, "Currency balance not found", "BALANCE_NOT_FOUND");
    }

    // 11. Registramos la compra en la tabla de transacciones.
    // La comisión ya viene incluida en la cotización: no se cobra dos veces.
    const transactionResult = await client.query(
      `INSERT INTO transactions (
        wallet_id, type, status, source_currency, target_currency,
        source_amount, target_amount, fee_amount, quote_id, idempotency_key
      )
      VALUES ($1, 'BUY', 'COMPLETED', $2, $3, $4, $5, $6, $7, $8)
      RETURNING id, type, status, source_currency, target_currency,
                source_amount, target_amount, fee_amount, created_at`,
      [
        walletId,
        quote.source_currency,
        quote.target_currency,
        sourceAmount,
        targetAmount,
        feeAmount,
        quoteId,
        idempotencyKey,
      ]
    );

    const transaction = transactionResult.rows[0];

    // Si PostgreSQL no devolvió la fila, revertimos todo.
    if (!transaction) {
      throw new Error("No se pudo registrar la compra");
    }

    // 12. Registramos el DEBIT en la moneda de origen (delta negativo).
    await client.query(
      `INSERT INTO ledger_entries (
        transaction_id, wallet_id, currency_code, amount_delta
      )
      VALUES ($1, $2, $3, $4)`,
      [
        transaction.id,
        walletId,
        quote.source_currency,
        new Decimal(sourceAmount).negated().toFixed(2),
      ]
    );

    // 13. Registramos el CREDIT en la moneda de destino (delta positivo).
    await client.query(
      `INSERT INTO ledger_entries (
        transaction_id, wallet_id, currency_code, amount_delta
      )
      VALUES ($1, $2, $3, $4)`,
      [transaction.id, walletId, quote.target_currency, targetAmount]
    );

    // 14. Marcamos la cotización como utilizada.
    const usedResult = await client.query(
      `UPDATE quotes
       SET used_at = NOW()
       WHERE id = $1 AND used_at IS NULL
       RETURNING id`,
      [quoteId]
    );

    // Defensa adicional: otra transacción no pudo usarla mientras la bloqueamos.
    if (usedResult.rows.length === 0) {
      throw new AppError(
        409,
        "La cotización ya fue utilizada",
        "QUOTE_ALREADY_USED"
      );
    }

    // 15. Confirmamos todos los cambios realizados.
    await client.query("COMMIT");
    transactionStarted = false;

    // Devolvemos la información de la compra realizada.
    return buildResult(
      { ...transaction, exchange_rate: quote.exchange_rate },
      false
    );
  } catch (error) {
    // Si ocurre un error, intentamos revertir todos los cambios.
    if (transactionStarted) {
      try {
        await client.query("ROLLBACK");
        transactionStarted = false;
      } catch (rollbackError) {
        // Si falla la reversión, descartamos la conexión.
        destroyClient = true;

        console.error(
          "Error al revertir la transacción de la compra:",
          rollbackError
        );
      }
    }

    // Conservamos el error original.
    throw error;
  } finally {
    // Liberamos la conexión o la descartamos si quedó dañada.
    client.release(destroyClient);
  }
};
