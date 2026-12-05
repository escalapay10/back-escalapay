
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
  amount: "100.00",
  idempotencyKey: "060c31b2-1409-4871-a187-d48482a1fe0c",
};

describe("Deposit service", () => {
  // Limpiamos los mocks antes de cada prueba
  // para evitar que una prueba afecte a otra.
  beforeEach(() => {
    vi.clearAllMocks();
  });

  // 1. Comprueba que no se permitan monedas diferentes
  // de USD, EUR y ARS.
  it("rejects unsupported currencies", async () => {
    await expect(
      createDeposit({ ...validDeposit, currency: "COP" })
    ).rejects.toMatchObject({
      code: "INVALID_CURRENCY",
    });

    // La conexión no debe abrirse si la moneda es inválida.
    expect(mockConnect).not.toHaveBeenCalled();
  });

  // 2. Comprueba que no se permitan montos inválidos.
  // Se prueban varios escenarios con una sola prueba parametrizada.
  it.each(["0", "-50", "10.999", "abc"])(
    "rejects invalid amount: %s",
    async (amount) => {
      await expect(
        createDeposit({ ...validDeposit, amount })
      ).rejects.toMatchObject({
        code: "INVALID_AMOUNT",
      });

      // No debe conectarse a la base de datos.
      expect(mockConnect).not.toHaveBeenCalled();
    }
  );

  // 3. Comprueba que la clave de idempotencia tenga formato UUID válido.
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

  // 4. Comprueba el flujo exitoso de un depósito.
  // Debe crear la transacción, actualizar el saldo
  // y registrar el movimiento en el ledger.
  it("creates a deposit and updates the balance", async () => {
    const client = createMockClient();
    mockConnect.mockResolvedValue(client as never);

    // Simulamos las respuestas de las consultas SQL
    // en el mismo orden en que las ejecuta el servicio.
    client.query
      .mockResolvedValueOnce({ rows: [] } as never) // BEGIN
      .mockResolvedValueOnce({ rows: [{ id: "wallet-id" }] } as never) // Wallet
      .mockResolvedValueOnce({ rows: [] } as never) // No existe depósito anterior
      .mockResolvedValueOnce({ rows: [] } as never) // Crear balance si no existe
      .mockResolvedValueOnce({
        rows: [{
          id: "transaction-id",
          type: "DEPOSIT",
          status: "COMPLETED",
          target_currency: "USD",
          target_amount: "100.00",
          fee_amount: "0.00",
        }],
      } as never) // Crear transacción
      .mockResolvedValueOnce({ rows: [{ amount: "100.00" }] } as never) // Actualizar saldo
      .mockResolvedValueOnce({ rows: [] } as never) // Registrar ledger
      .mockResolvedValueOnce({ rows: [] } as never); // COMMIT

    const result = await createDeposit(validDeposit);

    // Comprobamos que el depósito se creó y no fue una repetición.
    expect(result.replayed).toBe(false);
    expect(result.balance).toBe("100.00");
    expect(result.transaction.id).toBe("transaction-id");

    // Comprobamos que se ejecutaron las ocho consultas esperadas.
    expect(client.query).toHaveBeenCalledTimes(8);

    // Verificamos que el movimiento se registró en el ledger
    // con la moneda y el monto correctos.
    expect(client.query).toHaveBeenCalledWith(
      expect.stringContaining("INSERT INTO ledger_entries"),
      ["transaction-id", "wallet-id", "USD", "100.00"]
    );

    // La conexión debe liberarse al terminar.
    expect(client.release).toHaveBeenCalledOnce();
  });

  // 5. Comprueba que repetir exactamente la misma solicitud
  // devuelva la transacción existente sin crear otra.
  it("returns the existing transaction when the request is repeated", async () => {
    const client = createMockClient();
    mockConnect.mockResolvedValue(client as never);

    const existingTransaction = {
      id: "transaction-id",
      type: "DEPOSIT",
      target_currency: "USD",
      target_amount: "100.00",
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

    // No debe ejecutar nuevas inserciones ni actualizar el saldo.
    expect(client.query).toHaveBeenCalledTimes(4);
    expect(client.release).toHaveBeenCalledOnce();
  });

  // 6. Comprueba que una misma clave no pueda utilizarse
  // para realizar un depósito con un monto diferente.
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
          target_amount: "100.00",
        }],
      } as never) // Encuentra la operación anterior
      .mockResolvedValueOnce({ rows: [] } as never); // ROLLBACK

    await expect(
      createDeposit({ ...validDeposit, amount: "120.00" })
    ).rejects.toMatchObject({
      code: "IDEMPOTENCY_CONFLICT",
    });

    expect(client.query).toHaveBeenLastCalledWith("ROLLBACK");
    expect(client.release).toHaveBeenCalledOnce();
  });

  // 7. Comprueba que se revierta la transacción
  // cuando no se puede actualizar el saldo.
  it("rolls back the transaction when the balance cannot be updated", async () => {
    const client = createMockClient();
    mockConnect.mockResolvedValue(client as never);

    client.query
      .mockResolvedValueOnce({ rows: [] } as never) // BEGIN
      .mockResolvedValueOnce({ rows: [{ id: "wallet-id" }] } as never) // Wallet
      .mockResolvedValueOnce({ rows: [] } as never) // No existe depósito anterior
      .mockResolvedValueOnce({ rows: [] } as never) // Crear balance
      .mockResolvedValueOnce({
        rows: [{ id: "transaction-id" }],
      } as never) // Crear transacción
      .mockResolvedValueOnce({ rows: [] } as never) // No se actualizó ningún saldo
      .mockResolvedValueOnce({ rows: [] } as never); // ROLLBACK

    await expect(
      createDeposit(validDeposit)
    ).rejects.toMatchObject({
      code: "BALANCE_NOT_FOUND",
    });

    expect(client.query).toHaveBeenLastCalledWith("ROLLBACK");
    expect(client.release).toHaveBeenCalledOnce();
  });

  // 8. Comprueba que se revierta toda la operación
  // si falla la inserción del movimiento en el ledger.
  it("rolls back the deposit when ledger insertion fails", async () => {
    const client = createMockClient();
    mockConnect.mockResolvedValue(client as never);

    client.query
      .mockResolvedValueOnce({ rows: [] } as never) // BEGIN
      .mockResolvedValueOnce({ rows: [{ id: "wallet-id" }] } as never) // Wallet
      .mockResolvedValueOnce({ rows: [] } as never) // No existe depósito anterior
      .mockResolvedValueOnce({ rows: [] } as never) // Crear balance
      .mockResolvedValueOnce({
        rows: [{ id: "transaction-id" }],
      } as never) // Crear transacción
      .mockResolvedValueOnce({
        rows: [{ amount: "100.00" }],
      } as never) // Actualizar saldo
      .mockRejectedValueOnce(
        new Error("Ledger insertion failed")
      ) // Falla el registro en el ledger
      .mockResolvedValueOnce({ rows: [] } as never); // ROLLBACK

    await expect(
      createDeposit(validDeposit)
    ).rejects.toThrow("Ledger insertion failed");

    // Confirmamos que se revirtió la transacción completa.
    expect(client.query).toHaveBeenLastCalledWith("ROLLBACK");

    // La conexión debe liberarse incluso cuando ocurre un error.
    expect(client.release).toHaveBeenCalledOnce();
  });
});