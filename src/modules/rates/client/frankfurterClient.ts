import { httpGet } from "../../../utils/httpClient.js"
import { fxRequestSchema } from "../schemas/fx.schema.js"
import { frankfurterResponseSchema, frankfurterHistoryResponseSchema } from "../schemas/frankfurter.schema.js"
import type { FxRate } from "../types/fx.types.js"

const FRANKFURTER_RATES_URL = "https://api.frankfurter.dev/v2/rates"

export async function getFrankfurterRates(
    base: string,
    targets: string[]
): Promise<FxRate[]> {
    const request = fxRequestSchema.parse({
        base,
        targets
    })

    const requestedTargets = [...new Set(request.targets)]

    const url = new URL(FRANKFURTER_RATES_URL)

    url.searchParams.set("base", request.base)
    url.searchParams.set("quotes", requestedTargets.join(","))

    const response = await httpGet(url.toString())

    const rates = frankfurterResponseSchema.refine(
        (rows) =>
            rows.every(
                (row) =>
                    row.base === request.base &&
                    requestedTargets.includes(row.quote)
            ) &&
            requestedTargets.every(
                (target) => rows.some((row) => row.quote === target)
            ),
        {
            message: "Frankfurter devolvió pares de monedas inesperados o incompletos"
        }
    ).parse(response)

    return rates.map((entry) => ({
        base: entry.base,
        quote: entry.quote,
        rate: entry.rate,
        date: entry.date,
        provider: "frankfurter"
    }))
}

export async function getFrankfurterHistory(
    base: string,
    quote: string,
    startDate: string,
    endDate: string
): Promise<FxRate[]> {
    const request = fxRequestSchema.parse({
        base,
        targets: [quote]
    })

    const target = quote.trim().toUpperCase()

    const url = new URL(FRANKFURTER_RATES_URL)

    url.searchParams.set("base", request.base)
    url.searchParams.set("quotes", target)
    url.searchParams.set("from", startDate)
    url.searchParams.set("to", endDate)

    const response = await httpGet(url.toString())

    const rates = frankfurterHistoryResponseSchema.refine(
        (rows) =>
            rows.every(
                (row) =>
                    row.base === request.base &&
                    row.quote === target &&
                    row.date >= startDate &&
                    row.date <= endDate
            ),
        {
            message: "Frankfurter devolvió monedas o fechas fuera de la consulta histórica"
        }
    ).parse(response)

    return rates
        .sort((first, second) => first.date.localeCompare(second.date))
        .map((entry) => ({
            base: entry.base,
            quote: entry.quote,
            rate: entry.rate,
            date: entry.date,
            provider: "frankfurter"
        }))
}
