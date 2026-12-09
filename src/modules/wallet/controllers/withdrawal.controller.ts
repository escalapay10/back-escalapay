import type { Request, Response, NextFunction } from "express";
import { createWithdrawal } from "../services/withdrawal.service.js";
import { withdrawalRequestSchema } from "../schemas/withdrawal.schema.js";
import { notifyUserOperation } from "../../email/services/operation-notification.service.js";

// Controlador encargado de procesar los retiros
// y enviar su confirmación por correo.
export const withdrawal = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    // Obtenemos el usuario desde el token de autenticación.
    const userId = (req as Request & { userId: string }).userId;

    // Validamos los datos enviados en la solicitud.
    const validation = withdrawalRequestSchema.safeParse(req.body);

    if (!validation.success) {
      return res.status(400).json({
        message: "Datos de retiro inválidos",
        errors: validation.error.flatten(),
      });
    }

    // Ejecutamos el retiro con los datos validados.
    const result = await createWithdrawal({
      userId,
      ...validation.data,
    });

    // Enviamos el correo únicamente cuando el retiro es nuevo.
    // El servicio ya confirmó la operación mediante COMMIT.
    if (!result.replayed) {
      await notifyUserOperation(userId, {
        type: "WITHDRAWAL",
        transactionId: result.transactionId,
        currency: result.currency,
        amount: result.amount,
        completedAt: result.createdAt,
      });
    }

    // Excluimos el indicador interno de idempotencia.
    const { replayed, ...response } = result;

    // Retiro nuevo: 201. Retiro repetido: 200.
    return res.status(replayed ? 200 : 201).json(response);
  } catch (error) {
    // Enviamos cualquier error al manejador global.
    next(error);
  }
};