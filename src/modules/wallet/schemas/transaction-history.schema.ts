import { z } from "zod";

// Validamos los filtros del historial de transacciones.
export const transactionHistorySchema = z.object({
  type: z.enum(["DEPOSIT", "BUY", "WITHDRAWAL"]).optional(),

  currency: z.enum(["USD", "EUR", "ARS"]).optional(),

  fromDate: z.string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional(),

  toDate: z.string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional(),

  page: z.coerce.number().int().min(1).default(1),

  limit: z.coerce.number().int().min(1).max(100).default(20),
}).refine(
  (data) => !data.fromDate || !data.toDate ||
    data.fromDate <= data.toDate,
  {
    message: "La fecha inicial no puede ser posterior a la final",
    path: ["fromDate"],
  }
);

export type TransactionHistoryFilters =
  z.infer<typeof transactionHistorySchema>;