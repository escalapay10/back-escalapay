import type { Request, Response, NextFunction } from "express";
import { getTransactionHistory } from "../services/transaction-history.service.js";
import { transactionHistorySchema } from "../schemas/transaction-history.schema.js";

// Consulta el historial del usuario autenticado.
export const getTransactionHistoryController = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    const userId = (req as Request & { userId: string }).userId;

    // Validamos los filtros recibidos.
    const validation = transactionHistorySchema.safeParse(req.query);

    if (!validation.success) {
      return res.status(400).json({
        status: "error",
        code: "VALIDATION_ERROR",
        message: "Los filtros del historial son inválidos",
        errors: validation.error.flatten(),
      });
    }

    const result = await getTransactionHistory({
      userId,
      ...validation.data,
    });

    return res.status(200).json(result);
  } catch (error) {
    next(error);
  }
};