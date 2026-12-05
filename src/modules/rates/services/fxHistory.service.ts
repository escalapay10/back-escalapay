import { Decimal } from "decimal.js"
import { ZodError } from "zod"
import { HttpClientError } from "../../../errors/HttpClientError.js"
import { getFrankfurterHistory } from "../client/frankfurterClient.js"
import { FxHistoryError } from "../errors/FxHistoryError.js"
import { ratesHistoryQuerySchema } from "../schemas/ratesHistory.schema.js"
import type { FxHistoryResponse, FxHistorySummary, FxRate } from "../types/fx.types.js"

export async function getFxHistory(
    input: unknown
): Promise<FxHistoryResponse> {
    const request = ratesHistoryQuerySchema.parse(input)

    let rates: FxRate[]

    try {
        rates = await getFrankfurterHistory(
            request.from,
            request.to,
            request.startDate,
            request.endDate
        )
    } catch (error) {
        if (
            error instanceof HttpClientError ||
            error instanceof ZodError
        ) {
            throw new FxHistoryError()
        }

        throw error
    }

    const points = rates.map((entry) => ({
        date: entry.date,
        rate: entry.rate
    }))

    const firstPoint = points[0]
    const lastPoint = points[points.length - 1]

    let summary: FxHistorySummary | null = null

    if (firstPoint && lastPoint) {
        const values = points.map((point) => point.rate)

        const variationPercentage = new Decimal(lastPoint.rate)
            .minus(firstPoint.rate)
            .div(firstPoint.rate)
            .mul(100)
            .toDecimalPlaces(2, Decimal.ROUND_HALF_UP)
            .toNumber()

        summary = {
            initialRate: firstPoint.rate,
            finalRate: lastPoint.rate,
            minRate: Math.min(...values),
            maxRate: Math.max(...values),
            variationPercentage
        }
    }

    return {
        from: request.from,
        to: request.to,
        startDate: request.startDate,
        endDate: request.endDate,
        provider: "frankfurter",
        points,
        summary
    }
}