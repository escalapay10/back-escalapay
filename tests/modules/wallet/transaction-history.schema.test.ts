
import { describe, it, expect } from "vitest";
import { transactionHistorySchema } from "../../../src/modules/wallet/schemas/transaction-history.schema.js";

describe("Transaction History Schema", () => {
  it("acepta filtros vacíos y aplica valores por defecto", () => {
    const result = transactionHistorySchema.safeParse({});

    expect(result.success).toBe(true);

    if (result.success) {
      expect(result.data.page).toBe(1);
      expect(result.data.limit).toBe(20);
    }
  });

  it("acepta un filtro por tipo de transacción", () => {
    const result = transactionHistorySchema.safeParse({
      type: "BUY",
    });

    expect(result.success).toBe(true);
  });

  it("acepta un filtro por moneda", () => {
    const result = transactionHistorySchema.safeParse({
      currency: "USD",
    });

    expect(result.success).toBe(true);
  });

  it("acepta filtros por fechas", () => {
    const result = transactionHistorySchema.safeParse({
      from: "2026-12-01",
      to: "2026-12-09",
    });

    expect(result.success).toBe(true);
  });

  it("rechaza un tipo de transacción inválido", () => {
    const result = transactionHistorySchema.safeParse({
      type: "SELL",
    });

    expect(result.success).toBe(false);
  });

  it("rechaza una moneda no permitida", () => {
    const result = transactionHistorySchema.safeParse({
      currency: "COP",
    });

    expect(result.success).toBe(false);
  });

  it("rechaza una fecha con formato incorrecto", () => {
    const result = transactionHistorySchema.safeParse({
      from: "09/12/2026",
    });

    expect(result.success).toBe(false);
  });

  it("rechaza una fecha inexistente", () => {
    const result = transactionHistorySchema.safeParse({
      from: "2026-02-30",
    });

    expect(result.success).toBe(false);
  });

  it("rechaza una fecha inicial posterior a la final", () => {
    const result = transactionHistorySchema.safeParse({
      from: "2026-12-20",
      to: "2026-12-01",
    });

    expect(result.success).toBe(false);
  });

  it("rechaza una página menor que uno", () => {
    const result = transactionHistorySchema.safeParse({
      page: 0,
    });

    expect(result.success).toBe(false);
  });

  it("rechaza un límite superior a 100", () => {
    const result = transactionHistorySchema.safeParse({
      limit: 101,
    });

    expect(result.success).toBe(false);
  });

  it("convierte los valores de paginación a números", () => {
    const result = transactionHistorySchema.safeParse({
      page: "2",
      limit: "30",
    });

    expect(result.success).toBe(true);

    if (result.success) {
      expect(result.data.page).toBe(2);
      expect(result.data.limit).toBe(30);
    }
  });
});