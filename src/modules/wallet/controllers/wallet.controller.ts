
import type { Request, Response, NextFunction } from "express";
import { getBalancesByUserId } from "../services/wallet.service.js";
import { createDeposit } from "../services/deposit.service.js";
import { depositRequestSchema } from "../schemas/deposit.schema.js";

// Consulta los saldos de las monedas de la billetera del usuario.
export const getBalances = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    const userId = (req as Request & { userId: string }).userId;

    const walletData = await getBalancesByUserId(userId);

    if (!walletData) {
      return res.status(404).json({
        message: "Wallet not found",
      });
    }

    return res.status(200).json(walletData);
  } catch (error) {
    next(error);
  }
};

export const deposit = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    const userId = (req as Request & { userId: string }).userId;

    // Recibimos los datos como desconocidos porque vienen del cliente.
    const input: unknown = req.body;

    // Validamos la estructura y los tipos con Zod.
    const validation = depositRequestSchema.safeParse(input);

    // Si los datos no cumplen el esquema, respondemos con error 400.
    if (!validation.success) {
      return res.status(400).json({
        status: "error",
        code: "VALIDATION_ERROR",
        message: "Los datos del depósito son inválidos o están incompletos",
        errors: validation.error.issues.map((issue) => ({
          field: issue.path.join("."),
          message: issue.message,
        })),
      });
    }

    // Solo enviamos al servicio los datos que ya fueron validados.
    const result = await createDeposit({
      userId,
      ...validation.data,
    });

    return res.status(result.replayed ? 200 : 201).json(result);
  } catch (error) {
    next(error);
  }
};