import type { Request, Response, NextFunction } from "express"
import { quoteRequestSchema } from "../schemas/quote.schema.js"
import { createQuote } from "../services/quote.service.js"
import { FxServiceError } from "../../rates/errors/FxServiceError.js"
import { QuoteAmountError } from "../errors/QuoteAmountError.js"
import { QuoteMinimumAmountError } from "../errors/QuoteMinimumAmountError.js"

export const postQuote = async (
    req: Request,
    res: Response,
    next: NextFunction
): Promise<void> => {
    const userId = (req as Request & { userId?: string }).userId

    if (!userId) {
        res.status(401).json({
            message: "Usuario no autenticado"
        })
        return
    }

    const input: unknown = req.body
    const validation = quoteRequestSchema.safeParse(input)

    if (!validation.success) {
        const issues = validation.error.issues

        const sameCurrency = issues.some(
            (issue) =>
                issue.code === "custom" &&
                issue.params?.reason === "SAME_CURRENCY"
        )

        const amountProvided =
            typeof input === "object" &&
            input !== null &&
            "amount" in input &&
            input.amount !== undefined

        const invalidAmount =
            amountProvided &&
            issues.some((issue) => issue.path[0] === "amount")

        let code = "VALIDATION_ERROR"
        let message = "Los datos de la cotización son inválidos o están incompletos"

        if (sameCurrency) {
            code = "SAME_CURRENCY"
            message = "Las monedas de origen y destino deben ser distintas"
        } else if (invalidAmount) {
            code = "QUOTE_AMOUNT_OUT_OF_RANGE"
            message = "El importe debe ser positivo y tener hasta 16 dígitos enteros y dos decimales"
        }

        res.status(400).json({ message, code })
        return
    }

    try {
        const quote = await createQuote(userId, validation.data)

        res.status(201).json(quote)
    } catch (error) {
        if (
            error instanceof QuoteMinimumAmountError ||
            error instanceof QuoteAmountError
        ) {
            res.status(400).json({
                message: error.message,
                code: error.code
            })
            return
        }

        if (error instanceof FxServiceError) {
            res.status(503).json({
                message: "No se pudo obtener una tasa para la cotización",
                code: error.code
            })
            return
        }

        next(error)
    }
}
