import { z } from "zod";

// Monedas permitidas para las operaciones de la billetera.
const depositCurrencySchema = z.enum(["USD", "EUR", "ARS"]);

// El monto debe ser una cadena numérica positiva,
// con máximo dos decimales y hasta 16 dígitos enteros.
const depositAmountSchema = z
  .string()
  .trim()
  .regex(
    /^(0|[1-9]\d{0,15})(\.\d{1,2})?$/,
    "El monto debe tener hasta 16 dígitos enteros y máximo dos decimales"
  )
  .refine(
    (value) => /[1-9]/.test(value),
    "El monto debe ser mayor que cero"
  );

// La clave debe tener formato UUID.
const idempotencyKeySchema = z.string().uuid();

// Esquema completo de la solicitud de depósito.
export const depositRequestSchema = z.object({
  currency: depositCurrencySchema,
  amount: depositAmountSchema,
  idempotencyKey: idempotencyKeySchema,
});