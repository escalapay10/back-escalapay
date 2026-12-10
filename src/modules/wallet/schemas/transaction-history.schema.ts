
import { z } from "zod";

// Comprueba que la fecha tenga formato YYYY-MM-DD y sea válida.
const dateSchema = z.string().refine((value) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }

  const date = new Date(`${value}T00:00:00.000Z`);

  return !Number.isNaN(date.getTime()) &&
    date.toISOString().slice(0, 10) === value;
}, {
  message: "La fecha debe ser válida y tener formato YYYY-MM-DD",
});

export const transactionHistorySchema = z.object({
  type: z.enum(["DEPOSIT", "BUY", "WITHDRAWAL"]).optional(),

  currency: z.enum(["USD", "EUR", "ARS"]).optional(),

  from: dateSchema.optional(),

  to: dateSchema.optional(),

  page: z.coerce.number().int().min(1).default(1),

  limit: z.coerce.number().int().min(1).max(100).default(20),
}).refine(
  (data) => !data.from || !data.to || data.from <= data.to,
  {
    message: "La fecha inicial no puede ser posterior a la final",
    path: ["from"],
  }
);

export type TransactionHistoryFilters =
  z.infer<typeof transactionHistorySchema>;