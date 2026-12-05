import { getQuoteConfig } from "../config/quotes.js"
import { FxServiceError } from "../../rates/errors/FxServiceError.js"
import { QuoteAmountError } from "../errors/QuoteAmountError.js"
import { QuoteMinimumAmountError } from "../errors/QuoteMinimumAmountError.js"
import { getFxRates } from "../../rates/services/fx.service.js"
import type { QuoteDraft, QuoteResponse } from "../types/quote.types.js"
import { quoteRequestSchema, quoteAmountSchema } from "../schemas/quote.schema.js"
import { calculateQuoteAmounts } from "./quoteCalculator.js"
import { Decimal } from "decimal.js"
import { saveQuote } from "../repositories/quote.repository.js"

export async function prepareQuote(
    input: unknown
): Promise<QuoteDraft> {
    const request = quoteRequestSchema.parse(input)
    const config = getQuoteConfig()

    const minimumAmount = config.minimumAmounts[request.sourceCurrency]

    if (new Decimal(request.amount).lt(minimumAmount)) {
        throw new QuoteMinimumAmountError(
            request.sourceCurrency,
            minimumAmount
        )
    }

    const [rate] = await getFxRates(
        request.sourceCurrency,
        [request.targetCurrency]
    )

    if (!rate) {
        throw new FxServiceError()
    }

    const amounts = calculateQuoteAmounts(
        request.amount,
        rate.rate,
        config.feePercentage
    )

    const targetValidation = quoteAmountSchema.safeParse(
        amounts.targetAmount
    )

    if (!targetValidation.success) {
        throw new QuoteAmountError()
    }

    const createdAt = new Date()

    const expiresAt = new Date(
        createdAt.getTime() + config.ttlSeconds * 1000
    )

    return {
        mode: request.mode,
        sourceCurrency: request.sourceCurrency,
        targetCurrency: request.targetCurrency,
        ...amounts,
        feePercentage: config.feePercentage,
        exchangeRate: rate.rate,
        provider: rate.provider,
        createdAt: createdAt.toISOString(),
        expiresAt: expiresAt.toISOString()
    }
}

export async function createQuote(
    userId: string,
    input: unknown
): Promise<QuoteResponse> {
    const draft = await prepareQuote(input)

    const quoteId = await saveQuote(userId, draft)

    return {
        quoteId,
        ...draft
    }
}
