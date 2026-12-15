import { describe, it, expect } from "vitest";
import { depositRequestSchema } from "../../../src/modules/wallet/schemas/deposit.schema.js";

const VALID_IDEMPOTENCY_KEY = "060c31b2-1409-4871-a187-d48482a1fe0c";

describe("Deposit schema", () => {
  // Acepta las monedas permitidas con sus montos mínimos.
  it.each([
    ["USD", "2.00"],
    ["EUR", "2.00"],
    ["ARS", "1500.00"],
  ])("accepts supported currency: %s", (currency, amount) => {
    const result = depositRequestSchema.safeParse({
      currency,
      amount,
      idempotencyKey: VALID_IDEMPOTENCY_KEY,
    });

    expect(result.success).toBe(true);
  });

  // Rechaza monedas que no están soportadas.
  it("rejects unsupported currency", () => {
    const result = depositRequestSchema.safeParse({
      currency: "COP",
      amount: "2.00",
      idempotencyKey: VALID_IDEMPOTENCY_KEY,
    });

    expect(result.success).toBe(false);
  });

  // Acepta los montos mínimos y máximos permitidos por moneda.
  it.each([
    ["USD", "2.00"],
    ["USD", "5000.00"],
    ["EUR", "2.00"],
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

  // Rechaza montos inferiores al mínimo permitido.
  it.each([
    ["USD", "1.99"],
    ["EUR", "1.99"],
    ["ARS", "1499.99"],
  ])("rejects amount below minimum: %s - %s", (currency, amount) => {
    const result = depositRequestSchema.safeParse({
      currency,
      amount,
      idempotencyKey: VALID_IDEMPOTENCY_KEY,
    });

    expect(result.success).toBe(false);
  });

  // Rechaza montos superiores al máximo permitido.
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

  // Rechaza montos con formatos incorrectos.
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

  // Rechaza claves de idempotencia inválidas.
  it("rejects invalid idempotency key", () => {
    const result = depositRequestSchema.safeParse({
      currency: "USD",
      amount: "2.00",
      idempotencyKey: "invalid-key",
    });

    expect(result.success).toBe(false);
  });

  // Rechaza datos incompletos o con tipos incorrectos.
  it("rejects incomplete or malformed data", () => {
    const result = depositRequestSchema.safeParse({
      currency: ["USD"],
      amount: null,
      idempotencyKey: 12345,
    });

    expect(result.success).toBe(false);
  });
});