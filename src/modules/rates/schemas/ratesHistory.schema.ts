import { z } from "zod"
import { currencySchema } from "./fx.schema.js"

const historyCurrencySchema = z.string()
    .trim()
    .toUpperCase()
    .pipe(currencySchema)

export const ratesHistoryQuerySchema = z.object({
    from: historyCurrencySchema,
    to: historyCurrencySchema,
    startDate: z.iso.date(),
    endDate: z.iso.date()
}).superRefine((request, context) => {
    if (request.from === request.to) {
        context.addIssue({
            code: "custom",
            message: "Las monedas de origen y destino deben ser distintas",
            path: ["to"]
        })
    }

    if (request.startDate > request.endDate) {
        context.addIssue({
            code: "custom",
            message: "La fecha de inicio no puede ser posterior a la fecha final",
            path: ["startDate"]
        })
    }

    const now = new Date()
    const today = now.toISOString().slice(0, 10)

    const earliestDate = new Date(now)
    earliestDate.setUTCFullYear(now.getUTCFullYear() - 1)

    if (earliestDate.getUTCMonth() !== now.getUTCMonth()) {
        earliestDate.setUTCDate(0)
    }

    const earliest = earliestDate.toISOString().slice(0, 10)

    if (request.startDate < earliest) {
        context.addIssue({
            code: "custom",
            message: `La fecha de inicio no puede ser anterior a ${earliest}`,
            path: ["startDate"]
        })
    }

    if (request.endDate > today) {
        context.addIssue({
            code: "custom",
            message: "La fecha final no puede ser posterior al día actual",
            path: ["endDate"]
        })
    }
})