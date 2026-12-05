import { z } from "zod"
import { quoteAmountSchema } from "../modules/quotes/schemas/quote.schema.js"

const numericSettingSchema = z.string()
    .trim()
    .min(1, "La configuración numérica no puede estar vacía")
    .transform(Number)

const quoteConfigSchema = z.object({
    feePercentage: numericSettingSchema.pipe(
        z.number().min(0).lt(100)
    ),
    ttlSeconds: numericSettingSchema.pipe(
        z.number().int().positive()
    ),
    minimumAmounts: z.object({
        USD: quoteAmountSchema,
        EUR: quoteAmountSchema,
        ARS: quoteAmountSchema
    })
})

export function getQuoteConfig() {
    return quoteConfigSchema.parse({
        feePercentage: process.env.QUOTE_FEE_PERCENTAGE ?? "1",
        ttlSeconds: process.env.QUOTE_TTL_SECONDS ?? "60",
        minimumAmounts: {
            USD: process.env.QUOTE_MIN_USD ?? "5.00",
            EUR: process.env.QUOTE_MIN_EUR ?? "5.00",
            ARS: process.env.QUOTE_MIN_ARS ?? "10000.00"
        }
    })
}