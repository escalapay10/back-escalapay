import { describe, it, expect, vi, beforeEach } from "vitest";

// Creamos un mock de la conexión a la base de datos.
const { mockConnect } = vi.hoisted(() => ({
  mockConnect: vi.fn(),
}));

// Reemplazamos la conexión real por una conexión simulada.
vi.mock("../../../src/config/database.js", () => ({
  pool: {
    connect: mockConnect,
  },
}));

import { createDeposit } from "../../../src/modules/wallet/services/deposit.service.js";

// Simulamos el cliente que ejecuta las consultas SQL
// y libera la conexión al finalizar.
const createMockClient = () => ({
  query: vi.fn(),
  release: vi.fn(),
});

// Datos válidos que reutilizaremos en las pruebas.
const validDeposit = {
  userId: "user-id",
  currency: "USD",
  amount: "2.00",
  idempotencyKey: "060c31b2-1409-4871-a187-d48482a1fe0c",
};

describe("Deposit service", () => {
  // Limpiamos los mocks antes de cada prueba.
  beforeEach(() => {
    vi.clearAllMocks();
  });

  // 1. Rechaza monedas diferentes de USD, EUR y ARS.
  it("rejects unsupported currencies", async () => {
    await expect(
      createDeposit({ ...validDeposit, currency: "COP" })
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
        createDeposit({ ...validDeposit, amount })
      ).rejects.toMatchObject({
        code: "INVALID_AMOUNT",
      });

      expect(mockConnect).not.toHaveBeenCalled();
    }
  );

  // 3. Rechaza depósitos por debajo del mínimo permitido.
  it.each([
    ["USD", "1.99"],
    ["EUR", "1.99"],
    ["ARS", "1499.99"],
  ])(
    "rejects deposits below the minimum: %s - %s",
    async (currency, amount) => {
      await expect(
        createDeposit({ ...validDeposit, currency, amount })
      ).rejects.toMatchObject({
        code: "DEPOSIT_BELOW_MINIMUM",
      });

      expect(mockConnect).not.toHaveBeenCalled();
    }
  );

  // 4. Rechaza depósitos por encima del máximo permitido.
  it.each([
    ["USD", "5000.01"],
    ["EUR", "5000.01"],
    ["ARS", "8000000.01"],
  ])(
    "rejects deposits above the maximum: %s - %s",
    async (currency, amount) => {
      await expect(
        createDeposit({ ...validDeposit, currency, amount })
      ).rejects.toMatchObject({
        code: "DEPOSIT_ABOVE_MAXIMUM",
      });

      expect(mockConnect).not.toHaveBeenCalled();
    }
  );

  // 5. Rechaza claves de idempotencia que no sean UUID válidos.
  it("rejects an invalid idempotency key", async () => {
    await expect(
      createDeposit({
        ...validDeposit,
        idempotencyKey: "invalid-key",
      })
    ).rejects.toMatchObject({
      code: "INVALID_IDEMPOTENCY_KEY",
    });

    expect(mockConnect).not.toHaveBeenCalled();
  });

  // 6. Comprueba que se aceptan los montos mínimos de cada moneda.
  it.each([
    ["USD", "2.00"],
    ["EUR", "2.00"],
    ["ARS", "1500.00"],
  ])(
    "accepts the minimum deposit: %s - %s",
    async (currency, amount) => {
      const client = createMockClient();
      mockConnect.mockResolvedValue(client as never);

      client.query
        .mockResolvedValueOnce({ rows: [] } as never) // BEGIN
        .mockResolvedValueOnce({ rows: [{ id: "wallet-id" }] } as never) // Wallet
        .mockResolvedValueOnce({ rows: [] } as never) // Sin depósito anterior
        .mockResolvedValueOnce({ rows: [] } as never) // Crear balance
        .mockResolvedValueOnce({
          rows: [{
            id: "transaction-id",
            type: "DEPOSIT",
            status: "COMPLETED",
            target_currency: currency,
            target_amount: amount,
            fee_amount: "0.00",
          }],
        } as never) // Crear transacción
        .mockResolvedValueOnce({
          rows: [{ amount }],
        } as never) // Actualizar saldo
        .mockResolvedValueOnce({ rows: [] } as never) // Ledger
        .mockResolvedValueOnce({ rows: [] } as never); // COMMIT

      const result = await createDeposit({
        ...validDeposit,
        currency,
        amount,
      });

      expect(result.replayed).toBe(false);
      expect(result.balance).toBe(amount);
      expect(result.transaction.id).toBe("transaction-id");
      expect(client.release).toHaveBeenCalledOnce();
      expect(client.release).toHaveBeenCalledWith(false);
    }
  );

  // 7. Comprueba el flujo exitoso de un depósito.
  it("creates a deposit and updates the balance", async () => {
    const client = createMockClient();
    mockConnect.mockResolvedValue(client as never);

    client.query
      .mockResolvedValueOnce({ rows: [] } as never) // BEGIN
      .mockResolvedValueOnce({ rows: [{ id: "wallet-id" }] } as never) // Wallet
      .mockResolvedValueOnce({ rows: [] } as never) // Sin depósito anterior
      .mockResolvedValueOnce({ rows: [] } as never) // Crear balance
      .mockResolvedValueOnce({
        rows: [{
          id: "transaction-id",
          type: "DEPOSIT",
          status: "COMPLETED",
          target_currency: "USD",
          target_amount: "2.00",
          fee_amount: "0.00",
        }],
      } as never) // Crear transacción
      .mockResolvedValueOnce({
        rows: [{ amount: "2.00" }],
      } as never) // Actualizar saldo
      .mockResolvedValueOnce({ rows: [] } as never) // Ledger
      .mockResolvedValueOnce({ rows: [] } as never); // COMMIT

    const result = await createDeposit(validDeposit);

    expect(result.replayed).toBe(false);
    expect(result.balance).toBe("2.00");
    expect(result.transaction.id).toBe("transaction-id");

    expect(client.query).toHaveBeenCalledTimes(8);

    expect(client.query).toHaveBeenCalledWith(
      expect.stringContaining("INSERT INTO ledger_entries"),
      ["transaction-id", "wallet-id", "USD", "2.00"]
    );

    expect(client.release).toHaveBeenCalledOnce();
    expect(client.release).toHaveBeenCalledWith(false);
  });

  // 8. Repetir la misma solicitud devuelve la transacción existente.
  it("returns the existing transaction when the request is repeated", async () => {
    const client = createMockClient();
    mockConnect.mockResolvedValue(client as never);

    const existingTransaction = {
      id: "transaction-id",
      type: "DEPOSIT",
      target_currency: "USD",
      target_amount: "2.00",
      fee_amount: "0.00",
      status: "COMPLETED",
    };

    client.query
      .mockResolvedValueOnce({ rows: [] } as never) // BEGIN
      .mockResolvedValueOnce({ rows: [{ id: "wallet-id" }] } as never) // Wallet
      .mockResolvedValueOnce({
        rows: [existingTransaction],
      } as never) // Depósito existente
      .mockResolvedValueOnce({ rows: [] } as never); // COMMIT

    const result = await createDeposit(validDeposit);

    expect(result.replayed).toBe(true);
    expect(result.transaction).toEqual(existingTransaction);

    expect(client.query).toHaveBeenCalledTimes(4);
    expect(client.release).toHaveBeenCalledOnce();
    expect(client.release).toHaveBeenCalledWith(false);
  });

  // 9. Impide utilizar la misma clave para una solicitud diferente.
  it("rejects using the same idempotency key for a different amount", async () => {
    const client = createMockClient();
    mockConnect.mockResolvedValue(client as never);

    client.query
      .mockResolvedValueOnce({ rows: [] } as never) // BEGIN
      .mockResolvedValueOnce({ rows: [{ id: "wallet-id" }] } as never) // Wallet
      .mockResolvedValueOnce({
        rows: [{
          id: "transaction-id",
          type: "DEPOSIT",
          target_currency: "USD",
          target_amount: "2.00",
        }],
      } as never) // Operación anterior
      .mockResolvedValueOnce({ rows: [] } as never); // ROLLBACK

    await expect(
      createDeposit({ ...validDeposit, amount: "3.00" })
    ).rejects.toMatchObject({
      code: "IDEMPOTENCY_CONFLICT",
    });

    expect(client.query).toHaveBeenLastCalledWith("ROLLBACK");
    expect(client.release).toHaveBeenCalledOnce();
    expect(client.release).toHaveBeenCalledWith(false);
  });

  // 10. Revierte la transacción cuando no se puede actualizar el saldo.
  it("rolls back the transaction when the balance cannot be updated", async () => {
    const client = createMockClient();
    mockConnect.mockResolvedValue(client as never);

    client.query
      .mockResolvedValueOnce({ rows: [] } as never) // BEGIN
      .mockResolvedValueOnce({ rows: [{ id: "wallet-id" }] } as never) // Wallet
      .mockResolvedValueOnce({ rows: [] } as never) // Sin depósito anterior
      .mockResolvedValueOnce({ rows: [] } as never) // Crear balance
      .mockResolvedValueOnce({
        rows: [{ id: "transaction-id" }],
      } as never) // Crear transacción
      .mockResolvedValueOnce({ rows: [] } as never) // Sin saldo actualizado
      .mockResolvedValueOnce({ rows: [] } as never); // ROLLBACK

    await expect(
      createDeposit(validDeposit)
    ).rejects.toMatchObject({
      code: "BALANCE_NOT_FOUND",
    });

    expect(client.query).toHaveBeenLastCalledWith("ROLLBACK");
    expect(client.release).toHaveBeenCalledOnce();
    expect(client.release).toHaveBeenCalledWith(false);
  });

  // 11. Revierte toda la operación si falla la inserción del ledger.
  it("rolls back the deposit when ledger insertion fails", async () => {
    const client = createMockClient();
    mockConnect.mockResolvedValue(client as never);

    client.query
      .mockResolvedValueOnce({ rows: [] } as never) // BEGIN
      .mockResolvedValueOnce({ rows: [{ id: "wallet-id" }] } as never) // Wallet
      .mockResolvedValueOnce({ rows: [] } as never) // Sin depósito anterior
      .mockResolvedValueOnce({ rows: [] } as never) // Crear balance
      .mockResolvedValueOnce({
        rows: [{ id: "transaction-id" }],
      } as never) // Crear transacción
      .mockResolvedValueOnce({
        rows: [{ amount: "2.00" }],
      } as never) // Actualizar saldo
      .mockRejectedValueOnce(
        new Error("Ledger insertion failed")
      ) // Falla ledger
      .mockResolvedValueOnce({ rows: [] } as never); // ROLLBACK

    await expect(
      createDeposit(validDeposit)
    ).rejects.toThrow("Ledger insertion failed");

    expect(client.query).toHaveBeenLastCalledWith("ROLLBACK");
    expect(client.release).toHaveBeenCalledOnce();
    expect(client.release).toHaveBeenCalledWith(false);
  });

  // 12. Si falla BEGIN, no intenta ejecutar ROLLBACK.
  it("does not rollback when BEGIN fails", async () => {
    const client = createMockClient();
    mockConnect.mockResolvedValue(client as never);

    client.query.mockRejectedValueOnce(
      new Error("BEGIN failed")
    );

    await expect(
      createDeposit(validDeposit)
    ).rejects.toThrow("BEGIN failed");

    expect(client.query).toHaveBeenCalledTimes(1);
    expect(client.query).toHaveBeenCalledWith("BEGIN");

    expect(client.release).toHaveBeenCalledOnce();
    expect(client.release).toHaveBeenCalledWith(false);
  });

  // 13. Si falla ROLLBACK, conserva el error original
  // y descarta la conexión dañada.
  it("preserves the original error and destroys the client when rollback fails", async () => {
    const client = createMockClient();
    mockConnect.mockResolvedValue(client as never);

    const rollbackSpy = vi
      .spyOn(console, "error")
      .mockImplementation(() => {});

    client.query
      .mockResolvedValueOnce({ rows: [] } as never) // BEGIN
      .mockResolvedValueOnce({ rows: [] } as never) // Wallet inexistente
      .mockRejectedValueOnce(
        new Error("Rollback failed")
      ); // ROLLBACK falla

    await expect(
      createDeposit(validDeposit)
    ).rejects.toMatchObject({
      code: "WALLET_NOT_FOUND",
    });

    expect(client.query).toHaveBeenLastCalledWith("ROLLBACK");
    expect(client.release).toHaveBeenCalledOnce();
    expect(client.release).toHaveBeenCalledWith(true);

    expect(rollbackSpy).toHaveBeenCalledWith(
      "Error al revertir la transacción del depósito:",
      expect.any(Error)
    );
  });
});