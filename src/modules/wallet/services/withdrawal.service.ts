
import { Decimal } from "decimal.js";
import { pool } from "../../../config/database.js";
import { AppError } from "../../../middleware/errorHandler.js";

// Datos necesarios para realizar un retiro.
interface WithdrawalData {
  userId: string;
  currency: string;
  amount: string;
  idempotencyKey: string;
}

export const createWithdrawal = async ({
  userId,
  currency,
  amount,
  idempotencyKey,
}: WithdrawalData) => {
  // Monedas permitidas para realizar retiros.
  const allowedCurrencies = ["USD", "EUR", "ARS"];

  // Importe mínimo permitido según la moneda.
  const minimumAmounts: Record<string, string> = {
    USD: "2.00",
    EUR: "2.00",
    ARS: "1000.00",
  };

  // Validamos que la moneda esté permitida.
  if (!allowedCurrencies.includes(currency)) {
    throw new AppError(400, "Unsupported currency", "INVALID_CURRENCY");
  }

  // Validamos el formato del importe.
  if (!/^(0|[1-9]\d{0,15})(\.\d{1,2})?$/.test(amount)) {
    throw new AppError(400, "Invalid amount", "INVALID_AMOUNT");
  }

  // Convertimos el importe a Decimal para evitar errores de precisión.
  const withdrawalAmount = new Decimal(amount);

  // Validamos que el importe sea mayor que cero.
  if (!withdrawalAmount.isFinite() || withdrawalAmount.lte(0)) {
    throw new AppError(
      400,
      "Amount must be greater than zero",
      "INVALID_AMOUNT"
    );
  }

 
  // Obtenemos el importe mínimo correspondiente a la moneda.
  const minimumAmount = minimumAmounts[currency];

  // Verificamos que exista un mínimo configurado para esa moneda.
  if (!minimumAmount) {
    throw new AppError(400, "Unsupported currency", "INVALID_CURRENCY");
  }

  // Comprobamos que el retiro cumpla el mínimo de su moneda.
  if (withdrawalAmount.lt(minimumAmount)) {
    throw new AppError(
      400,
      "Withdrawal amount is below the minimum",
      "WITHDRAWAL_BELOW_MINIMUM"
    );
  }

  // Validamos que la clave de idempotencia tenga formato UUID.
  if (
    !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
      idempotencyKey
    )
  ) {
    throw new AppError(
      400,
      "Invalid idempotency key",
      "INVALID_IDEMPOTENCY_KEY"
    );
  }

  // Obtenemos una conexión con PostgreSQL.
  const client = await pool.connect();

  // Controlamos el inicio y la reversión de la transacción.
  let transactionStarted = false;
  let destroyClient = false;

  try {
    // Iniciamos la transacción de PostgreSQL.
    await client.query("BEGIN");
    transactionStarted = true;

    // Buscamos y bloqueamos la billetera del usuario.
    const walletResult = await client.query(
      "SELECT id FROM wallets WHERE user_id = $1 FOR UPDATE",
      [userId]
    );

    // Verificamos que exista la billetera.
    if (walletResult.rows.length === 0) {
      throw new AppError(404, "Wallet not found", "WALLET_NOT_FOUND");
    }

    const walletId = walletResult.rows[0].id;

    // Normalizamos el importe a dos decimales.
    const normalizedAmount = withdrawalAmount.toFixed(2);

    // Consultamos si ya existe una operación con la misma clave.
    const existingResult = await client.query(
      `SELECT id, type, source_currency, source_amount,
              fee_amount, status, created_at
       FROM transactions
       WHERE wallet_id = $1 AND idempotency_key = $2`,
      [walletId, idempotencyKey]
    );

    // Si la solicitud ya existe, comprobamos que sea la misma operación.
    if (existingResult.rows.length > 0) {
      const existing = existingResult.rows[0];

      const sameRequest =
        existing.type === "WITHDRAWAL" &&
        existing.source_currency === currency &&
        new Decimal(existing.source_amount).equals(normalizedAmount);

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

      return {
        transactionId: existing.id,
        type: existing.type,
        currency: existing.source_currency,
        amount: new Decimal(existing.source_amount).toFixed(2),
        feeAmount: "0.00",
        totalDebited: new Decimal(existing.source_amount).toFixed(2),
        status: existing.status,
        createdAt: existing.created_at,
        replayed: true,
      };
    }

    // Descontamos el importe únicamente si existe saldo suficiente.
    const balanceResult = await client.query(
      `UPDATE balances b
       SET amount = b.amount - $3, updated_at = NOW()
       FROM currencies c
       WHERE b.wallet_id = $1
         AND b.currency_id = c.id
         AND c.code = $2
         AND b.amount >= $3
       RETURNING b.amount`,
      [walletId, currency, normalizedAmount]
    );

    // Si no se actualizó el saldo, no hay dinero suficiente.
    if (balanceResult.rows.length === 0) {
      throw new AppError(
        409,
        "El saldo disponible es insuficiente",
        "INSUFFICIENT_FUNDS"
      );
    }

    // Registramos el retiro en la tabla de transacciones.
    const transactionResult = await client.query(
      `INSERT INTO transactions (
        wallet_id, type, status, source_currency,
        source_amount, fee_amount, idempotency_key
      )
      VALUES ($1, 'WITHDRAWAL', 'COMPLETED', $2, $3, 0, $4)
      RETURNING id, type, source_currency, source_amount,
                fee_amount, status, created_at`,
      [walletId, currency, normalizedAmount, idempotencyKey]
    );

    const transaction = transactionResult.rows[0];

    // Registramos la salida de dinero en Ledger como un valor negativo.
    await client.query(
      `INSERT INTO ledger_entries (
        transaction_id, wallet_id, currency_code, amount_delta
      )
      VALUES ($1, $2, $3, $4)`,
      [
        transaction.id,
        walletId,
        currency,
        withdrawalAmount.negated().toFixed(2),
      ]
    );

    // Confirmamos todos los cambios realizados.
    await client.query("COMMIT");
    transactionStarted = false;

    // Devolvemos la información del retiro realizado.
    return {
      transactionId: transaction.id,
      type: transaction.type,
      currency: transaction.source_currency,
      amount: withdrawalAmount.toFixed(2),
      feeAmount: "0.00",
      totalDebited: withdrawalAmount.toFixed(2),
      status: transaction.status,
      createdAt: transaction.created_at,
      replayed: false,
    };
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
          "Error al revertir la transacción del retiro:",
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