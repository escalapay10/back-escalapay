
import { z } from "zod";

// Monedas permitidas para los retiros.
const withdrawalCurrencySchema = z.enum(["USD", "EUR", "ARS"]);

// El importe debe ser positivo y tener máximo dos decimales.
const withdrawalAmountSchema = z
  .string()
  .trim()
  .regex(
    /^(0|[1-9]\d{0,15})(\.\d{1,2})?$/,
    "El monto debe tener máximo dos decimales"
  )
  .refine(
    (value) => /[1-9]/.test(value),
    "El monto debe ser mayor que cero"
  );

// La clave de idempotencia debe ser un UUID.
const idempotencyKeySchema = z.string().uuid();

// Datos requeridos para solicitar un retiro.
export const withdrawalRequestSchema = z.object({
  currency: withdrawalCurrencySchema,
  amount: withdrawalAmountSchema,
  idempotencyKey: idempotencyKeySchema,
});