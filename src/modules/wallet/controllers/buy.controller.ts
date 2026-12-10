
import type { Request, Response, NextFunction } from "express";
import { createBuy } from "../services/buy.service.js";
import { buyRequestSchema } from "../schemas/buy.schema.js";
import { notifyUserOperation } from "../../email/services/operation-notification.service.js";

// Controlador encargado de ejecutar compras de divisas
// y enviar su confirmación por correo.
export const buy = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    // Obtenemos el usuario desde el token de autenticación.
    const userId = (req as Request & { userId: string }).userId;

    // Recibimos los datos como desconocidos porque vienen del cliente.
    const input: unknown = req.body;

    // Validamos la estructura de la solicitud.
    const validation = buyRequestSchema.safeParse(input);

    if (!validation.success) {
      return res.status(400).json({
        status: "error",
        code: "VALIDATION_ERROR",
        message: "Los datos de la compra son inválidos o están incompletos",
        errors: validation.error.issues.map((issue) => ({
          field: issue.path.join("."),
          message: issue.message,
        })),
      });
    }

    // Ejecutamos la compra con los datos validados.
    const result = await createBuy({
      userId,
      ...validation.data,
    });

    // Enviamos el correo únicamente cuando la compra es nueva.
    // La operación ya fue confirmada por el servicio mediante COMMIT.
    if (!result.replayed) {
      await notifyUserOperation(userId, {
        type: "BUY",
        transactionId: result.transactionId,
        quoteId: validation.data.quoteId,
        sourceCurrency: result.sourceCurrency,
        sourceAmount: result.sourceAmount,
        targetCurrency: result.targetCurrency,
        targetAmount: result.targetAmount,
        feeAmount: result.feeAmount,
        exchangeRate: Number(result.exchangeRate),
        completedAt: result.createdAt,
      });
    }

    // No exponemos el indicador interno de idempotencia.
    const { replayed, ...response } = result;

    // Compra nueva: 201. Compra repetida: 200.
    return res.status(replayed ? 200 : 201).json(response);
  } catch (error) {
    // Enviamos cualquier error al manejador global.
    next(error);
  }
};