import { z } from "zod"

const commonFields = {
    to: z.string().trim().pipe(z.email()),
    userName: z.string().trim().min(1),
    transactionId: z.string().trim().min(1),
    completedAt: z.iso.datetime({ offset: true })
}

const currencySchema = z.enum(["USD", "EUR", "ARS"])

const amountSchema = z.string().regex(
    /^\d+\.\d{2}$/,
    "El importe debe enviarse como texto con dos decimales"
)

export const operationConfirmationSchema = z.discriminatedUnion(
    "type",
    [
        z.object({
            ...commonFields,
            type: z.literal("BUY"),
            quoteId: z.uuid(),
            sourceCurrency: currencySchema,
            targetCurrency: currencySchema,
            sourceAmount: amountSchema,
            feePercentage: z.number().min(0).lt(100),
            feeAmount: amountSchema,
            amountToConvert: amountSchema,
            exchangeRate: z.number().positive(),
            targetAmount: amountSchema,
            provider: z.enum(["frankfurter", "exchange-rate-api"])
        }),

        z.object({
            ...commonFields,
            type: z.enum(["DEPOSIT", "WITHDRAWAL"]),
            currency: currencySchema,
            amount: amountSchema
        })
    ]
)

export const emailFunctionResponseSchema = z.object({
    messageId: z.string().trim().min(1)
})