
import { getTransactionHistory } from "./transaction-history.service.js";

/**
 * Obtiene los últimos movimientos del usuario autenticado
 * para proporcionar contexto al Chat.
 *
 * Reutiliza el servicio existente de historial y no modifica
 * balances, transacciones ni registros del ledger.
 */
export const getChatTransactionContext = async (userId: string) => {
  const history = await getTransactionHistory({
    userId,
    page: 1,
    limit: 10,
  });

  // Compartimos con el Chat solo los datos necesarios
  // para explicar las operaciones del usuario.
  return history.items.map((transaction) => ({
    type: transaction.type,
    status: transaction.status,
    createdAt: transaction.createdAt,
    sourceCurrency: transaction.sourceCurrency,
    sourceAmount: transaction.sourceAmount,
    targetCurrency: transaction.targetCurrency,
    targetAmount: transaction.targetAmount,
    feeAmount: transaction.feeAmount,
    exchangeRate: transaction.exchangeRate,
  }));
};