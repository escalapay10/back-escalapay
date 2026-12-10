
import { pool } from "../../../config/database.js";

/**
 * Consulta los balances existentes del usuario para proporcionar
 * contexto al Chat. Esta función es exclusivamente de lectura:
 * no crea billeteras, balances ni modifica saldos.
 */
export const getChatWalletContext = async (userId: string) => {
  const walletResult = await pool.query(
    `
      SELECT id
      FROM wallets
      WHERE user_id = $1
      LIMIT 1
    `,
    [userId]
  );

  if (walletResult.rows.length === 0) {
    return null;
  }

  const walletId = walletResult.rows[0].id;

  const balancesResult = await pool.query(
    `
      SELECT
        c.code,
        c.name,
        c.symbol,
        b.amount
      FROM balances b
      INNER JOIN currencies c ON c.id = b.currency_id
      WHERE b.wallet_id = $1
      ORDER BY c.code
    `,
    [walletId]
  );

  return {
    balances: balancesResult.rows,
  };
};