
import type { Request, Response, NextFunction } from "express";
import { createWithdrawal } from "../services/withdrawal.service.js";
import { withdrawalRequestSchema } from "../schemas/withdrawal.schema.js";

// Controlador encargado de recibir y procesar las solicitudes de retiro.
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

    // Si los datos no son válidos, devolvemos los errores.
    if (!validation.success) {
      return res.status(400).json({
        message: "Datos de retiro inválidos",
        errors: validation.error.flatten(),
      });
    }

    // Ejecutamos el retiro con los datos validados.
   const { replayed, ...result } = await createWithdrawal({
       userId,
        ...validation.data,
      });

    // Respondemos con el resultado del retiro.
    return res.status(replayed ? 200 : 201).json(result);
  } catch (error) {
    // Enviamos cualquier error al manejador global.
    next(error);
  }
};