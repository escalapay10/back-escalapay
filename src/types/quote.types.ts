import type { FxProvider } from "./fx.types.js"

export interface QuoteAmounts {
    sourceAmount: string
    feeAmount: string
    amountToConvert: string
    targetAmount: string
}

export interface QuoteDraft extends QuoteAmounts {
    mode: "SEND"
    sourceCurrency: string
    targetCurrency: string
    feePercentage: number
    exchangeRate: number
    provider: FxProvider
    createdAt: string
    expiresAt: string
}

export interface QuoteResponse extends QuoteDraft {
    quoteId: string
}