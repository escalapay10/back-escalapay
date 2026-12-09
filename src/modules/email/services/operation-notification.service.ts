
import { pool } from "../../../config/database.js";
import { logger } from "../../../utils/logger.js";
import { sendOperationConfirmation } from "./email.service.js";

type BuyNotification = {
  type: "BUY";
  transactionId: string;
  quoteId: string;
  sourceCurrency: string;
  sourceAmount: string | number;
  targetCurrency: string;
  targetAmount: string | number;
  feeAmount: string | number;
  exchangeRate: number;
  completedAt: Date | string;
};

type BalanceNotification = {
  type: "DEPOSIT" | "WITHDRAWAL";
  transactionId: string;
  currency: string;
  amount: string | number;
  completedAt: Date | string;
};

type OperationNotification = BuyNotification | BalanceNotification;

// Envía la confirmación de una operación sin afectar
// el resultado financiero si ocurre un error con el correo.
export async function notifyUserOperation(
  userId: string,
  operation: OperationNotification
): Promise<boolean> {
  try {
    // Consultamos los datos del usuario registrado.
    const userResult = await pool.query(
      `SELECT name, email
       FROM users
       WHERE id = $1`,
      [userId]
    );

    const user = userResult.rows[0];

    if (!user) {
      logger.warn("No se encontraron los datos del usuario para enviar el correo", {
        userId,
        transactionId: operation.transactionId,
      });

      return false;
    }

    const completedAt = new Date(operation.completedAt).toISOString();

    if (operation.type === "BUY") {
      // Recuperamos todos los datos de la cotización original.
      const quoteResult = await pool.query(
        `SELECT
           source_currency,
           target_currency,
           source_amount,
           fee_percentage,
           fee_amount,
           amount_to_convert,
           exchange_rate,
           target_amount,
           provider
         FROM quotes
         WHERE id = $1 AND user_id = $2`,
        [operation.quoteId, userId]
      );

      const quote = quoteResult.rows[0];

      if (!quote) {
        logger.warn("No se encontró la cotización de la compra", {
          quoteId: operation.quoteId,
          transactionId: operation.transactionId,
        });

        return false;
      }

      return await sendOperationConfirmation({
        type: "BUY",
        to: user.email,
        userName: user.name,
        transactionId: operation.transactionId,
        completedAt,
        quoteId: operation.quoteId,
        sourceCurrency: quote.source_currency,
        targetCurrency: quote.target_currency,
        sourceAmount: Number(quote.source_amount).toFixed(2),
        feePercentage: Number(quote.fee_percentage),
        feeAmount: Number(quote.fee_amount).toFixed(2),
        amountToConvert: Number(quote.amount_to_convert).toFixed(2),
        exchangeRate: Number(quote.exchange_rate),
        targetAmount: Number(quote.target_amount).toFixed(2),
        provider: quote.provider,
      });
    }

    // Confirmación para depósitos y retiros.
    return await sendOperationConfirmation({
      type: operation.type,
      to: user.email,
      userName: user.name,
      transactionId: operation.transactionId,
      completedAt,
      currency: operation.currency,
      amount: Number(operation.amount).toFixed(2),
    });
  } catch (error) {
    logger.warn("Error al preparar la notificación de la operación", {
      transactionId: operation.transactionId,
      errorType: error instanceof Error ? error.name : "UnknownError",
    });

    return false;
  }
}