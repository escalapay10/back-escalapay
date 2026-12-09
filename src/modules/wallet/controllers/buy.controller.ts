import type { Request, Response, NextFunction } from "express";
import { createBuy } from "../services/buy.service.js";
import { buyRequestSchema } from "../schemas/buy.schema.js";

// Controlador encargado de ejecutar compras de divisas con una cotización previa.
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

    // Validamos la estructura: quoteId, type BUY e idempotencyKey.
    const validation = buyRequestSchema.safeParse(input);

    // Si los datos no cumplen el esquema, respondemos con error 400.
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

    // Solo enviamos al servicio los datos que ya fueron validados.
    const { replayed, ...result } = await createBuy({
      userId,
      ...validation.data,
    });

    // Una compra nueva responde 201 y una repetida devuelve la original con 200.
    return res.status(replayed ? 200 : 201).json(result);
  } catch (error) {
    // Enviamos cualquier error al manejador global.
    next(error);
  }
};
