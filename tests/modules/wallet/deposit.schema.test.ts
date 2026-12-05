import { describe, it, expect } from "vitest";
import { depositRequestSchema } from "../../../src/modules/wallet/schemas/deposit.schema.js";

describe("Deposit schema", () => {
  // Monedas permitidas.
  it.each(["USD", "EUR", "ARS"])(
    "accepts supported currency: %s",
    (currency) => {
      const result = depositRequestSchema.safeParse({
        currency,
        amount: "100.00",
        idempotencyKey: "060c31b2-1409-4871-a187-d48482a1fe0c",
      });

      expect(result.success).toBe(true);
    }
  );

  // Monedas no permitidas.
  it("rejects unsupported currency", () => {
    const result = depositRequestSchema.safeParse({
      currency: "COP",
      amount: "100.00",
      idempotencyKey: "060c31b2-1409-4871-a187-d48482a1fe0c",
    });

    expect(result.success).toBe(false);
  });

  // Montos válidos.
  it.each(["1", "100.00", "999999.99"])(
    "accepts valid amount: %s",
    (amount) => {
      const result = depositRequestSchema.safeParse({
        currency: "USD",
        amount,
        idempotencyKey: "060c31b2-1409-4871-a187-d48482a1fe0c",
      });

      expect(result.success).toBe(true);
    }
  );

  // Montos inválidos.
  it.each(["0", "-50", "10.999", "abc"])(
    "rejects invalid amount: %s",
    (amount) => {
      const result = depositRequestSchema.safeParse({
        currency: "USD",
        amount,
        idempotencyKey: "060c31b2-1409-4871-a187-d48482a1fe0c",
      });

      expect(result.success).toBe(false);
    }
  );

  // Clave de idempotencia incorrecta.
  it("rejects invalid idempotency key", () => {
    const result = depositRequestSchema.safeParse({
      currency: "USD",
      amount: "100.00",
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