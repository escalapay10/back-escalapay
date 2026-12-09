
import type { Request, Response, NextFunction } from "express";
import { getBalancesByUserId } from "../services/wallet.service.js";
import { createDeposit } from "../services/deposit.service.js";
import { depositRequestSchema } from "../schemas/deposit.schema.js";
import { notifyUserOperation } from "../../email/services/operation-notification.service.js";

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

// Registra un depósito y envía su confirmación por correo.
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

    // Ejecutamos el depósito con los datos validados.
    const result = await createDeposit({
      userId,
      ...validation.data,
    });

    // Enviamos el correo únicamente para depósitos nuevos.
    // El servicio de depósito ya confirmó la operación mediante COMMIT.
    if (!result.replayed) {
      await notifyUserOperation(userId, {
        type: "DEPOSIT",
        transactionId: result.transaction.id,
        currency: result.transaction.target_currency,
        amount: result.transaction.target_amount,
        completedAt: result.transaction.created_at,
      });
    }

    // Depósito nuevo: 201. Depósito repetido: 200.
    return res.status(result.replayed ? 200 : 201).json(result);
  } catch (error) {
    next(error);
  }
};