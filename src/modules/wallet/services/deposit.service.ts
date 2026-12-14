import { Decimal } from "decimal.js";
import { pool } from "../../../config/database.js";
import { AppError } from "../../../middleware/errorHandler.js";
import { DEPOSIT_LIMITS } from "../config/deposit-limits.js";

interface DepositData {
  userId: string;
  currency: string;
  amount: string;
  idempotencyKey: string;
}

export const createDeposit = async ({
  userId,
  currency,
  amount,
  idempotencyKey,
}: DepositData) => {
  const allowedCurrencies = ["USD", "EUR", "ARS"];

  if (!allowedCurrencies.includes(currency)) {
    throw new AppError(400, "Unsupported currency", "INVALID_CURRENCY");
  }

  if (!/^(0|[1-9]\d{0,15})(\.\d{1,2})?$/.test(amount)) {
    throw new AppError(400, "Invalid amount", "INVALID_AMOUNT");
  }

  const depositAmount = new Decimal(amount);

  if (!depositAmount.isFinite() || depositAmount.lte(0)) {
    throw new AppError(400, "Amount must be greater than zero", "INVALID_AMOUNT");
  }

    const limits = DEPOSIT_LIMITS[currency as keyof typeof DEPOSIT_LIMITS];

  if (depositAmount.lt(limits.min)) {
    throw new AppError(
      400,
      `Minimum deposit for ${currency} is ${limits.min}`,
      "DEPOSIT_BELOW_MINIMUM"
    );
  }

  if (depositAmount.gt(limits.max)) {
    throw new AppError(
      400,
      `Maximum deposit for ${currency} is ${limits.max}`,
      "DEPOSIT_ABOVE_MAXIMUM"
    );
  }

  if (
    !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
      idempotencyKey
    )
  ) {
    throw new AppError(400, "Invalid idempotency key", "INVALID_IDEMPOTENCY_KEY");
  }

  const client = await pool.connect();

  let transactionStarted = false;
  let destroyClient = false;

  try {
    await client.query("BEGIN");
    transactionStarted = true;

    const walletResult = await client.query(
      "SELECT id FROM wallets WHERE user_id = $1 FOR UPDATE",
      [userId]
    );

    if (walletResult.rows.length === 0) {
      throw new AppError(404, "Wallet not found", "WALLET_NOT_FOUND");
    }

    const walletId = walletResult.rows[0].id;
    const normalizedAmount = depositAmount.toFixed(2);

    const existingResult = await client.query(
      `SELECT id, type, target_currency, target_amount, fee_amount, status, created_at
       FROM transactions
       WHERE wallet_id = $1 AND idempotency_key = $2`,
      [walletId, idempotencyKey]
    );

    if (existingResult.rows.length > 0) {
      const existing = existingResult.rows[0];

      const sameRequest =
        existing.type === "DEPOSIT" &&
        existing.target_currency === currency &&
        new Decimal(existing.target_amount).equals(normalizedAmount);

      if (!sameRequest) {
        throw new AppError(
          409,
          "Idempotency key already used for another operation",
          "IDEMPOTENCY_CONFLICT"
        );
      }

      await client.query("COMMIT");
      transactionStarted = false;

      return {
        transaction: existing,
        replayed: true,
      };
    }

    await client.query(
      `INSERT INTO balances (wallet_id, currency_id, amount)
       SELECT $1, id, 0
       FROM currencies
       WHERE code = $2
       ON CONFLICT (wallet_id, currency_id) DO NOTHING`,
      [walletId, currency]
    );

    const transactionResult = await client.query(
      `INSERT INTO transactions (
        wallet_id, type, status, target_currency,
        target_amount, fee_amount, idempotency_key
      )
      VALUES ($1, 'DEPOSIT', 'COMPLETED', $2, $3, 0, $4)
      RETURNING id, type, status, target_currency,
                target_amount, fee_amount, created_at`,
      [walletId, currency, normalizedAmount, idempotencyKey]
    );

    const transaction = transactionResult.rows[0];

    const balanceResult = await client.query(
      `UPDATE balances b
       SET amount = b.amount + $3, updated_at = NOW()
       FROM currencies c
       WHERE b.wallet_id = $1
         AND b.currency_id = c.id
         AND c.code = $2
       RETURNING b.amount`,
      [walletId, currency, normalizedAmount]
    );

    if (balanceResult.rows.length === 0) {
      throw new AppError(400, "Currency balance not found", "BALANCE_NOT_FOUND");
    }

    await client.query(
      `INSERT INTO ledger_entries (
        transaction_id, wallet_id, currency_code, amount_delta
      )
      VALUES ($1, $2, $3, $4)`,
      [transaction.id, walletId, currency, normalizedAmount]
    );

    await client.query("COMMIT");
    transactionStarted = false;

    return {
      transaction,
      balance: balanceResult.rows[0].amount,
      replayed: false,
    };
  } catch (error) {
    if (transactionStarted) {
      try {
        await client.query("ROLLBACK");
        transactionStarted = false;
      } catch (rollbackError) {
        // Si falla el rollback, descartamos la conexión del pool.
        destroyClient = true;

        // Registramos el error secundario sin reemplazar el original.
        console.error(
          "Error al revertir la transacción del depósito:",
          rollbackError
        );
      }
    }

    // Conservamos el error original que provocó el fallo.
    throw error;
  } finally {
    // Si la conexión no pudo revertir la transacción,
    // se destruye en lugar de reutilizarse.
    client.release(destroyClient);
  }
};