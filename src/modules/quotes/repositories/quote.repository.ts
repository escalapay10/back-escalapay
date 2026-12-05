import { pool } from "../../../config/database.js"
import type { QuoteDraft } from "../../../types/quote.types.js"

export async function saveQuote(
    userId: string,
    quote: QuoteDraft
): Promise<string> {
    const result = await pool.query<{ id: string }>(
        `
        INSERT INTO quotes (
            user_id,
            mode,
            source_currency,
            target_currency,
            source_amount,
            fee_percentage,
            fee_amount,
            amount_to_convert,
            exchange_rate,
            target_amount,
            provider,
            created_at,
            expires_at,
            used_at
        )
        VALUES (
            $1, $2, $3, $4, $5, $6, $7,
            $8, $9, $10, $11, $12, $13, NULL
        )
        RETURNING id
        `,
        [
            userId,
            quote.mode,
            quote.sourceCurrency,
            quote.targetCurrency,
            quote.sourceAmount,
            quote.feePercentage,
            quote.feeAmount,
            quote.amountToConvert,
            quote.exchangeRate,
            quote.targetAmount,
            quote.provider,
            quote.createdAt,
            quote.expiresAt
        ]
    )

    const savedQuote = result.rows[0]

    if (!savedQuote) {
        throw new Error("No se pudo guardar la cotización")
    }

    return savedQuote.id
}