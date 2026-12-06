
import { describe, it, expect, vi, beforeEach } from "vitest";

// Simulamos la conexión con la base de datos.
const { mockConnect } = vi.hoisted(() => ({
  mockConnect: vi.fn(),
}));

vi.mock("../../../src/config/database.js", () => ({
  pool: {
    connect: mockConnect,
  },
}));

import { createWithdrawal } from "../../../src/modules/wallet/services/withdrawal.service.js";

// Creamos un cliente simulado para las consultas SQL.
const createMockClient = () => ({
  query: vi.fn(),
  release: vi.fn(),
});

// Datos válidos para realizar un retiro.
const validWithdrawal = {
  userId: "user-id",
  currency: "USD",
  amount: "100.00",
  idempotencyKey: "060c31b2-1409-4871-a187-d48482a1fe0c",
};

describe("Withdrawal service", () => {
  // Limpiamos los mocks antes de cada prueba.
  beforeEach(() => {
    vi.clearAllMocks();
  });

  // 1. Rechaza monedas no permitidas.
  it("rejects unsupported currencies", async () => {
    await expect(
      createWithdrawal({ ...validWithdrawal, currency: "COP" })
    ).rejects.toMatchObject({
      code: "INVALID_CURRENCY",
    });

    expect(mockConnect).not.toHaveBeenCalled();
  });

  // 2. Rechaza montos inválidos.
  it.each(["0", "-50", "10.999", "abc"])(
    "rejects invalid amount: %s",
    async (amount) => {
      await expect(
        createWithdrawal({ ...validWithdrawal, amount })
      ).rejects.toMatchObject({
        code: "INVALID_AMOUNT",
      });

      expect(mockConnect).not.toHaveBeenCalled();
    }
  );

  // 3. Rechaza retiros inferiores al mínimo permitido.
  it.each([
    ["USD", "1.00"],
    ["EUR", "1.00"],
    ["ARS", "999.00"],
  ])("rejects withdrawals below minimum: %s %s", async (currency, amount) => {
    await expect(
      createWithdrawal({
        ...validWithdrawal,
        currency,
        amount,
      })
    ).rejects.toMatchObject({
      code: "WITHDRAWAL_BELOW_MINIMUM",
    });

    expect(mockConnect).not.toHaveBeenCalled();
  });

  // 4. Rechaza claves de idempotencia inválidas.
  it("rejects an invalid idempotency key", async () => {
    await expect(
      createWithdrawal({
        ...validWithdrawal,
        idempotencyKey: "invalid-key",
      })
    ).rejects.toMatchObject({
      code: "INVALID_IDEMPOTENCY_KEY",
    });

    expect(mockConnect).not.toHaveBeenCalled();
  });

  // 5. Crea un retiro, descuenta el saldo y registra el movimiento en Ledger.
  it("creates a withdrawal and updates the balance", async () => {
    const client = createMockClient();
    mockConnect.mockResolvedValue(client as never);

    client.query
      .mockResolvedValueOnce({ rows: [] } as never) // BEGIN
      .mockResolvedValueOnce({
        rows: [{ id: "wallet-id" }],
      } as never) // Buscar billetera
      .mockResolvedValueOnce({ rows: [] } as never) // Sin retiro anterior
      .mockResolvedValueOnce({
        rows: [{ amount: "900.00" }],
      } as never) // Descontar saldo
      .mockResolvedValueOnce({
        rows: [{
          id: "transaction-id",
          type: "WITHDRAWAL",
          source_currency: "USD",
          source_amount: "100.00",
          fee_amount: "0.00",
          status: "COMPLETED",
          created_at: new Date(),
        }],
      } as never) // Crear transacción
      .mockResolvedValueOnce({ rows: [] } as never) // Registrar Ledger
      .mockResolvedValueOnce({ rows: [] } as never); // COMMIT

    const result = await createWithdrawal(validWithdrawal);

    expect(result.transactionId).toBe("transaction-id");
    expect(result.type).toBe("WITHDRAWAL");
    expect(result.currency).toBe("USD");
    expect(result.amount).toBe("100.00");
    expect(result.feeAmount).toBe("0.00");
    expect(result.totalDebited).toBe("100.00");
    expect(result.status).toBe("COMPLETED");

    expect(client.query).toHaveBeenCalledWith(
      expect.stringContaining("INSERT INTO ledger_entries"),
      ["transaction-id", "wallet-id", "USD", "-100.00"]
    );

    expect(client.release).toHaveBeenCalledOnce();
    expect(client.release).toHaveBeenCalledWith(false);
  });

  // 6. Devuelve la operación existente cuando se repite la solicitud.
  it("returns the existing withdrawal when the request is repeated", async () => {
    const client = createMockClient();
    mockConnect.mockResolvedValue(client as never);

    client.query
      .mockResolvedValueOnce({ rows: [] } as never) // BEGIN
      .mockResolvedValueOnce({
        rows: [{ id: "wallet-id" }],
      } as never) // Buscar billetera
      .mockResolvedValueOnce({
        rows: [{
          id: "transaction-id",
          type: "WITHDRAWAL",
          source_currency: "USD",
          source_amount: "100.00",
          fee_amount: "0.00",
          status: "COMPLETED",
          created_at: new Date(),
        }],
      } as never) // Retiro existente
      .mockResolvedValueOnce({ rows: [] } as never); // COMMIT

    const result = await createWithdrawal(validWithdrawal);

    expect(result.transactionId).toBe("transaction-id");
    expect(result.amount).toBe("100.00");

    // La solicitud repetida no debe generar otro descuento.
    expect(client.query).toHaveBeenCalledTimes(4);
    expect(client.release).toHaveBeenCalledWith(false);
  });

  // 7. Rechaza una clave utilizada con datos diferentes.
  it("rejects using the same idempotency key for a different amount", async () => {
    const client = createMockClient();
    mockConnect.mockResolvedValue(client as never);

    client.query
      .mockResolvedValueOnce({ rows: [] } as never) // BEGIN
      .mockResolvedValueOnce({
        rows: [{ id: "wallet-id" }],
      } as never) // Buscar billetera
      .mockResolvedValueOnce({
        rows: [{
          id: "transaction-id",
          type: "WITHDRAWAL",
          source_currency: "USD",
          source_amount: "100.00",
        }],
      } as never) // Operación anterior
      .mockResolvedValueOnce({ rows: [] } as never); // ROLLBACK

    await expect(
      createWithdrawal({ ...validWithdrawal, amount: "120.00" })
    ).rejects.toMatchObject({
      code: "IDEMPOTENCY_CONFLICT",
    });

    expect(client.query).toHaveBeenLastCalledWith("ROLLBACK");
    expect(client.release).toHaveBeenCalledWith(false);
  });

  // 8. Rechaza el retiro cuando no hay saldo suficiente.
  it("rejects a withdrawal when there are insufficient funds", async () => {
    const client = createMockClient();
    mockConnect.mockResolvedValue(client as never);

    client.query
      .mockResolvedValueOnce({ rows: [] } as never) // BEGIN
      .mockResolvedValueOnce({
        rows: [{ id: "wallet-id" }],
      } as never) // Buscar billetera
      .mockResolvedValueOnce({ rows: [] } as never) // Sin retiro anterior
      .mockResolvedValueOnce({ rows: [] } as never) // Saldo insuficiente
      .mockResolvedValueOnce({ rows: [] } as never); // ROLLBACK

    await expect(
      createWithdrawal(validWithdrawal)
    ).rejects.toMatchObject({
      code: "INSUFFICIENT_FUNDS",
    });

    expect(client.query).toHaveBeenLastCalledWith("ROLLBACK");
    expect(client.release).toHaveBeenCalledWith(false);
  });

  // 9. Revierte el retiro si falla el registro en Ledger.
  it("rolls back the withdrawal when ledger insertion fails", async () => {
    const client = createMockClient();
    mockConnect.mockResolvedValue(client as never);

    client.query
      .mockResolvedValueOnce({ rows: [] } as never) // BEGIN
      .mockResolvedValueOnce({
        rows: [{ id: "wallet-id" }],
      } as never) // Buscar billetera
      .mockResolvedValueOnce({ rows: [] } as never) // Sin retiro anterior
      .mockResolvedValueOnce({
        rows: [{ amount: "900.00" }],
      } as never) // Descontar saldo
      .mockResolvedValueOnce({
        rows: [{ id: "transaction-id" }],
      } as never) // Crear transacción
      .mockRejectedValueOnce(
        new Error("Ledger insertion failed")
      ) // Falla Ledger
      .mockResolvedValueOnce({ rows: [] } as never); // ROLLBACK

    await expect(
      createWithdrawal(validWithdrawal)
    ).rejects.toThrow("Ledger insertion failed");

    expect(client.query).toHaveBeenLastCalledWith("ROLLBACK");
    expect(client.release).toHaveBeenCalledWith(false);
  });

  // 10. No intenta revertir si falla el inicio de la transacción.
  it("does not rollback when BEGIN fails", async () => {
    const client = createMockClient();
    mockConnect.mockResolvedValue(client as never);

    client.query.mockRejectedValueOnce(
      new Error("BEGIN failed")
    );

    await expect(
      createWithdrawal(validWithdrawal)
    ).rejects.toThrow("BEGIN failed");

    expect(client.query).toHaveBeenCalledTimes(1);
    expect(client.release).toHaveBeenCalledWith(false);
  });
});