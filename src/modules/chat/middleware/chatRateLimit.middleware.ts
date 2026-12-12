import type { Request, Response, NextFunction } from "express"
import { AppError } from "../../../middleware/errorHandler.js"
import { chatRateLimiter } from "../utils/chatRateLimiter.js"

export const chatRateLimit = (
    req: Request,
    res: Response,
    next: NextFunction
): void => {
    const userId = (req as Request & { userId?: string }).userId

    if (!userId) {
        next(
            new AppError(
                401,
                "Usuario no autenticado",
                "UNAUTHORIZED"
            )
        )
        return
    }

    const result = chatRateLimiter.consume(userId)

    if (!result.allowed) {
        next(
            new AppError(
                429,
                "Alcanzaste el límite de cinco solicitudes por minuto",
                "RATE_LIMIT_EXCEEDED"
            )
        )
        return
    }

    next()
}