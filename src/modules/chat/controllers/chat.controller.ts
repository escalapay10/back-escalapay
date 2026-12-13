import type { Request, Response, NextFunction } from "express";
import { chatRequestSchema } from "../schemas/chat.schema.js";
import { getChatReply } from "../services/chat.service.js";

interface AuthenticatedRequest extends Request {
    userId?: string;
}

export const postChat = async (
    req: Request,
    res: Response,
    next: NextFunction
): Promise<void> => {
    const validation = chatRequestSchema.safeParse(req.body);

    if (!validation.success) {
        res.status(400).json({
            message: "Enviá únicamente un mensaje de texto no vacío de hasta 250 caracteres",
            code: "VALIDATION_ERROR"
        });
        return;
    }

    const userId = (req as AuthenticatedRequest).userId;

    if (!userId) {
        res.status(401).json({
            message: "Usuario no autenticado",
            code: "UNAUTHORIZED"
        });
        return;
    }

    try {
        const result = await getChatReply(validation.data, userId);

        res.status(200).json(result);
    } catch (error) {
        next(error);
    }
};