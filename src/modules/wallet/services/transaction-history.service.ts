
import { pool } from "../../../config/database.js";
import type { TransactionHistoryFilters } from "../schemas/transaction-history.schema.js";

interface TransactionHistoryData extends TransactionHistoryFilters {
  userId: string;
}

export const getTransactionHistory = async ({
  userId,
  type,
  currency,
  from,
  to,
  page,
  limit,
}: TransactionHistoryData) => {
  const offset = (page - 1) * limit;

  const filters = [
    userId,
    type ?? null,
    currency ?? null,
    from ?? null,
    to ?? null,
  ];

  const whereClause = `
    WHERE w.user_id = $1
      AND ($2::text IS NULL OR t.type = $2)
      AND (
        $3::text IS NULL
        OR t.source_currency = $3
        OR t.target_currency = $3
      )
      AND (
        $4::date IS NULL
        OR t.created_at >= ($4::date::timestamp AT TIME ZONE 'UTC')
      )
      AND (
        $5::date IS NULL
        OR t.created_at < (($5::date + 1)::timestamp AT TIME ZONE 'UTC')
      )
  `;

  const countResult = await pool.query(
    `
      SELECT COUNT(*) AS total
      FROM transactions t
      INNER JOIN wallets w ON w.id = t.wallet_id
      ${whereClause}
    `,
    filters
  );

  const total = Number(countResult.rows[0].total);

  const transactionsResult = await pool.query(
    `
      SELECT
        t.id,
        t.type,
        t.status,
        t.created_at,
        t.source_currency,
        t.source_amount,
        t.target_currency,
        t.target_amount,
        t.fee_amount,
        q.exchange_rate,
        q.provider
      FROM transactions t
      INNER JOIN wallets w ON w.id = t.wallet_id
      LEFT JOIN quotes q ON q.id = t.quote_id
      ${whereClause}
      ORDER BY t.created_at DESC, t.id DESC
      LIMIT $6 OFFSET $7
    `,
    [...filters, limit, offset]
  );

  return {
    items: transactionsResult.rows.map((transaction) => ({
      id: transaction.id,
      type: transaction.type,
      status: transaction.status,
      createdAt: transaction.created_at,
      sourceCurrency: transaction.source_currency,
      sourceAmount: transaction.source_amount,
      targetCurrency: transaction.target_currency,
      targetAmount: transaction.target_amount,
      feeAmount: transaction.fee_amount,
      exchangeRate:
        transaction.exchange_rate === null ||
        transaction.exchange_rate === undefined
          ? null
          : Number(transaction.exchange_rate),
      provider: transaction.provider ?? null,
    })),
    page,
    limit,
    total,
    totalPages: Math.ceil(total / limit),
  };
};