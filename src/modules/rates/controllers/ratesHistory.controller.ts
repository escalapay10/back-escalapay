import type { Request, Response, NextFunction } from "express"
import { ratesHistoryQuerySchema } from "../schemas/ratesHistory.schema.js"
import { getFxHistory } from "../services/fxHistory.service.js"
import { FxHistoryError } from "../errors/FxHistoryError.js"

export const getRatesHistory = async (
    req: Request,
    res: Response,
    next: NextFunction
): Promise<void> => {
    const validation = ratesHistoryQuerySchema.safeParse(req.query)

    if (!validation.success) {
        res.status(400).json({
            message: "Indicá monedas distintas y un período válido dentro del último año",
            code: "VALIDATION_ERROR"
        })
        return
    }

    try {
        const history = await getFxHistory(validation.data)

        res.status(200).json(history)
    } catch (error) {
        if (error instanceof FxHistoryError) {
            res.status(503).json({
                message: error.message,
                code: error.code
            })
            return
        }

        next(error)
    }
}