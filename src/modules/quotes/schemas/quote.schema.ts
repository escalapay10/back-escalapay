import { z } from "zod"

const quoteCurrencySchema = z.string()
    .trim()
    .toUpperCase()
    .pipe(z.enum(["USD", "EUR", "ARS"]))

export const quoteAmountSchema = z.string()
    .trim()
    .regex(
        /^(0|[1-9]\d{0,15})(\.\d{1,2})?$/,
        "El importe debe tener hasta 16 dígitos enteros y un máximo de dos decimales"
    )
    .refine(
        (value) => /[1-9]/.test(value),
        "El importe debe ser mayor que cero"
    )

export const quoteRequestSchema = z.object({
    sourceCurrency: quoteCurrencySchema,
    targetCurrency: quoteCurrencySchema,
    amount: quoteAmountSchema,
    mode: z.literal("SEND")
}).refine(
    ({ sourceCurrency, targetCurrency }) =>
        sourceCurrency !== targetCurrency,
    {
        message: "Las monedas de origen y destino deben ser distintas",
        path: ["targetCurrency"],
        params: {
            reason: "SAME_CURRENCY"
        }
    }
)