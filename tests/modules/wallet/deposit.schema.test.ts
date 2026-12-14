
import { describe, it, expect } from "vitest";
import { depositRequestSchema } from "../../../src/modules/wallet/schemas/deposit.schema.js";

const VALID_IDEMPOTENCY_KEY = "060c31b2-1409-4871-a187-d48482a1fe0c";

describe("Deposit schema", () => {
  // Monedas permitidas y sus montos mínimos válidos.
  it.each([
    ["USD", "1000.00"],
    ["EUR", "1000.00"],
    ["ARS", "1500.00"],
  ])("accepts supported currency: %s", (currency, amount) => {
    const result = depositRequestSchema.safeParse({
      currency,
      amount,
      idempotencyKey: VALID_IDEMPOTENCY_KEY,
    });

    expect(result.success).toBe(true);
  });

  // Monedas no permitidas.
  it("rejects unsupported currency", () => {
    const result = depositRequestSchema.safeParse({
      currency: "COP",
      amount: "1000.00",
      idempotencyKey: VALID_IDEMPOTENCY_KEY,
    });

    expect(result.success).toBe(false);
  });

  // Acepta exactamente los límites mínimos y máximos.
  it.each([
    ["USD", "1000.00"],
    ["USD", "5000.00"],
    ["EUR", "1000.00"],
    ["EUR", "5000.00"],
    ["ARS", "1500.00"],
    ["ARS", "8000000.00"],
  ])("accepts valid boundary: %s - %s", (currency, amount) => {
    const result = depositRequestSchema.safeParse({
      currency,
      amount,
      idempotencyKey: VALID_IDEMPOTENCY_KEY,
    });

    expect(result.success).toBe(true);
  });

  // Rechaza montos inferiores al mínimo.
  it.each([
    ["USD", "999.99"],
    ["EUR", "999.99"],
    ["ARS", "1499.99"],
  ])("rejects amount below minimum: %s - %s", (currency, amount) => {
    const result = depositRequestSchema.safeParse({
      currency,
      amount,
      idempotencyKey: VALID_IDEMPOTENCY_KEY,
    });

    expect(result.success).toBe(false);
  });

  // Rechaza montos superiores al máximo.
  it.each([
    ["USD", "5000.01"],
    ["EUR", "5000.01"],
    ["ARS", "8000000.01"],
  ])("rejects amount above maximum: %s - %s", (currency, amount) => {
    const result = depositRequestSchema.safeParse({
      currency,
      amount,
      idempotencyKey: VALID_IDEMPOTENCY_KEY,
    });

    expect(result.success).toBe(false);
  });

  // Montos con formato incorrecto.
  it.each(["0", "-50", "10.999", "abc", ""])(
    "rejects invalid amount format: %s",
    (amount) => {
      const result = depositRequestSchema.safeParse({
        currency: "USD",
        amount,
        idempotencyKey: VALID_IDEMPOTENCY_KEY,
      });

      expect(result.success).toBe(false);
    }
  );

  // Clave de idempotencia incorrecta.
  it("rejects invalid idempotency key", () => {
    const result = depositRequestSchema.safeParse({
      currency: "USD",
      amount: "1000.00",
      idempotencyKey: "invalid-key",
    });

    expect(result.success).toBe(false);
  });

  // Datos incompletos o con tipos incorrectos.
  it("rejects incomplete or malformed data", () => {
    const result = depositRequestSchema.safeParse({
      currency: ["USD"],
      amount: null,
      idempotencyKey: 12345,
    });

    expect(result.success).toBe(false);
  });
});