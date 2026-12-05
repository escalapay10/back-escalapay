export type FxProvider = "frankfurter" | "exchange-rate-api"

export interface FxRate {
    base: string
    quote: string
    rate: number
    date: string
    provider: FxProvider
}

export interface FxCacheEntry {
    rates: FxRate[]
    expiresAt: number
}

export interface FxHistoryPoint {
    date: string
    rate: number
}

export interface FxHistorySummary {
    initialRate: number
    finalRate: number
    minRate: number
    maxRate: number
    variationPercentage: number
}

export interface FxHistoryResponse {
    from: string
    to: string
    startDate: string
    endDate: string
    provider: "frankfurter"
    points: FxHistoryPoint[]
    summary: FxHistorySummary | null
}