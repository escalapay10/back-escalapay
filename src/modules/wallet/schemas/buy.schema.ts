import { z } from "zod";

// La operación soportada por este endpoint es la compra de divisas.
const transactionTypeSchema = z.literal("BUY");

// El identificador de la cotización debe tener formato UUID.
const quoteIdSchema = z.string().uuid();

// La clave de idempotencia debe tener formato UUID.
const idempotencyKeySchema = z.string().uuid();

// Datos requeridos para ejecutar una compra con una cotización previa.
export const buyRequestSchema = z.object({
  quoteId: quoteIdSchema,
  type: transactionTypeSchema,
  idempotencyKey: idempotencyKeySchema,
});

// Tipo inferido a partir del esquema de la solicitud.
export type BuyDTO = z.infer<typeof buyRequestSchema>;
