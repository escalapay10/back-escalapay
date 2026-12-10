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

import { createBuy } from "../../../src/modules/wallet/services/buy.service.js";

// Simulamos el cliente que ejecuta las consultas SQL
// y libera la conexión al finalizar.
const createMockClient = () => ({
  query: vi.fn(),
  release: vi.fn(),
});

// Identificadores válidos que reutilizaremos en las pruebas.
const quoteId = "11111111-2222-4333-8444-555555555555";
const idempotencyKey = "060c31b2-1409-4871-a187-d48482a1fe0c";

// Datos válidos para realizar una compra.
const validBuy = {
  userId: "user-id",
  quoteId,
  idempotencyKey,
};

// Cotización válida y vigente creada por Backend 2.
const createQuote = (overrides: Record<string, unknown> = {}) => ({
  id: quoteId,
  user_id: "user-id",
  source_currency: "USD",
  target_currency: "EUR",
  source_amount: "100.00",
  fee_amount: "1.00",
  amount_to_convert: "99.00",
  exchange_rate: "0.919191",
  target_amount: "91.00",
  expires_at: new Date(Date.now() + 60_000),
  used_at: null,
  ...overrides,
});

// Fila devuelta al registrar la compra.
const createdTransaction = {
  id: "transaction-id",
  type: "BUY",
  status: "COMPLETED",
  source_currency: "USD",
  target_currency: "EUR",
  source_amount: "100.00",
  target_amount: "91.00",
  fee_amount: "1.00",
  created_at: new Date("2026-12-09T12:00:00Z"),
};

// Devuelve las consultas SQL que contienen un texto determinado.
const callsContaining = (client: { query: ReturnType<typeof vi.fn> }, text: string) =>
  client.query.mock.calls.filter(([sql]) => String(sql).includes(text));

// Comprueba si se ejecutó un ROLLBACK.
const rollbackCalled = (client: { query: ReturnType<typeof vi.fn> }) =>
  callsContaining(client, "ROLLBACK").length > 0;

describe("Buy service", () => {
  // Limpiamos los mocks antes de cada prueba.
  beforeEach(() => {
    vi.clearAllMocks();
  });

  // 1. Rechaza una cotización que no sea UUID.
  it("rejects an invalid quote id", async () => {
    await expect(
      createBuy({ ...validBuy, quoteId: "not-a-uuid" })
    ).rejects.toMatchObject({
      statusCode: 400,
      code: "INVALID_QUOTE_ID",
    });

    expect(mockConnect).not.toHaveBeenCalled();
  });

  // 2. Rechaza una clave de idempotencia que no sea UUID.
  it("rejects an invalid idempotency key", async () => {
    await expect(
      createBuy({ ...validBuy, idempotencyKey: "invalid-key" })
    ).rejects.toMatchObject({
      statusCode: 400,
      code: "INVALID_IDEMPOTENCY_KEY",
    });

    expect(mockConnect).not.toHaveBeenCalled();
  });

  // 3. Rechaza una cotización inexistente.
  it("rejects a quote that does not exist", async () => {
    const client = createMockClient();
    mockConnect.mockResolvedValue(client as never);

    client.query
      .mockResolvedValueOnce({ rows: [] } as never) // BEGIN
      .mockResolvedValueOnce({ rows: [] } as never); // Cotización inexistente

    await expect(createBuy(validBuy)).rejects.toMatchObject({
      statusCode: 404,
      code: "QUOTE_NOT_FOUND",
    });

    expect(rollbackCalled(client)).toBe(true);
    expect(client.release).toHaveBeenCalledWith(false);
  });

  // 4. Rechaza una cotización que pertenezca a otro usuario.
  it("rejects a quote owned by another user", async () => {
    const client = createMockClient();
    mockConnect.mockResolvedValue(client as never);

    client.query
      .mockResolvedValueOnce({ rows: [] } as never) // BEGIN
      .mockResolvedValueOnce({
        rows: [createQuote({ user_id: "another-user" })],
      } as never); // Cotización ajena

    await expect(createBuy(validBuy)).rejects.toMatchObject({
      statusCode: 404,
      code: "QUOTE_NOT_FOUND",
    });

    // Nunca se llega a bloquear la billetera del usuario.
    expect(callsContaining(client, "FROM wallets")).toHaveLength(0);
    expect(rollbackCalled(client)).toBe(true);
  });

  // 5. Rechaza una cotización vencida.
  it("rejects an expired quote", async () => {
    const client = createMockClient();
    mockConnect.mockResolvedValue(client as never);

    client.query
      .mockResolvedValueOnce({ rows: [] } as never) // BEGIN
      .mockResolvedValueOnce({
        rows: [createQuote({ expires_at: new Date(Date.now() - 1_000) })],
      } as never) // Cotización vencida
      .mockResolvedValueOnce({
        rows: [{ id: "wallet-id" }],
      } as never) // Billetera
      .mockResolvedValueOnce({ rows: [] } as never); // Sin operación previa

    await expect(createBuy(validBuy)).rejects.toMatchObject({
      statusCode: 409,
      code: "QUOTE_EXPIRED",
    });

    expect(rollbackCalled(client)).toBe(true);
    expect(callsContaining(client, "UPDATE balances")).toHaveLength(0);
  });

  // 6. Rechaza una cotización ya utilizada.
  it("rejects a quote that was already used", async () => {
    const client = createMockClient();
    mockConnect.mockResolvedValue(client as never);

    client.query
      .mockResolvedValueOnce({ rows: [] } as never) // BEGIN
      .mockResolvedValueOnce({
        rows: [createQuote({ used_at: new Date("2026-12-09T11:00:00Z") })],
      } as never) // Cotización utilizada
      .mockResolvedValueOnce({
        rows: [{ id: "wallet-id" }],
      } as never) // Billetera
      .mockResolvedValueOnce({ rows: [] } as never); // Sin operación previa

    await expect(createBuy(validBuy)).rejects.toMatchObject({
      statusCode: 409,
      code: "QUOTE_ALREADY_USED",
    });

    expect(rollbackCalled(client)).toBe(true);
    expect(callsContaining(client, "INSERT INTO transactions")).toHaveLength(0);
  });

  // 7. Rechaza la compra si no hay saldo suficiente.
  it("rejects a purchase with insufficient funds", async () => {
    const client = createMockClient();
    mockConnect.mockResolvedValue(client as never);

    client.query
      .mockResolvedValueOnce({ rows: [] } as never) // BEGIN
      .mockResolvedValueOnce({ rows: [createQuote()] } as never) // Cotización
      .mockResolvedValueOnce({
        rows: [{ id: "wallet-id" }],
      } as never) // Billetera
      .mockResolvedValueOnce({ rows: [] } as never) // Sin operación previa
      .mockResolvedValueOnce({ rows: [] } as never) // Balance origen
      .mockResolvedValueOnce({ rows: [] } as never) // Balance destino
      .mockResolvedValueOnce({ rows: [] } as never); // Sin saldo suficiente

    await expect(createBuy(validBuy)).rejects.toMatchObject({
      statusCode: 409,
      code: "INSUFFICIENT_FUNDS",
    });

    expect(rollbackCalled(client)).toBe(true);
    expect(callsContaining(client, "INSERT INTO transactions")).toHaveLength(0);
    expect(client.release).toHaveBeenCalledWith(false);
  });

  // 8. Ejecuta la compra: descuenta origen, acredita destino,
  //    registra la transacción, los dos movimientos contables
  //    y marca la cotización como utilizada.
  it("creates a buy transaction with ledger entries", async () => {
    const client = createMockClient();
    mockConnect.mockResolvedValue(client as never);

    client.query
      .mockResolvedValueOnce({ rows: [] } as never) // BEGIN
      .mockResolvedValueOnce({ rows: [createQuote()] } as never) // Cotización
      .mockResolvedValueOnce({
        rows: [{ id: "wallet-id" }],
      } as never) // Billetera
      .mockResolvedValueOnce({ rows: [] } as never) // Sin operación previa
      .mockResolvedValueOnce({ rows: [] } as never) // Balance origen
      .mockResolvedValueOnce({ rows: [] } as never) // Balance destino
      .mockResolvedValueOnce({
        rows: [{ amount: "900.00" }],
      } as never) // Descontar origen
      .mockResolvedValueOnce({
        rows: [{ amount: "91.00" }],
      } as never) // Acreditar destino
      .mockResolvedValueOnce({
        rows: [createdTransaction],
      } as never) // Crear transacción
      .mockResolvedValueOnce({ rows: [] } as never) // Ledger DEBIT
      .mockResolvedValueOnce({ rows: [] } as never) // Ledger CREDIT
      .mockResolvedValueOnce({
        rows: [{ id: quoteId }],
      } as never) // Marcar cotización usada
      .mockResolvedValueOnce({ rows: [] } as never); // COMMIT

    const result = await createBuy(validBuy);

    // La respuesta refleja los datos reales de la cotización.
    expect(result).toMatchObject({
      transactionId: "transaction-id",
      type: "BUY",
      sourceCurrency: "USD",
      sourceAmount: "100.00",
      targetCurrency: "EUR",
      targetAmount: "91.00",
      feeAmount: "1.00",
      exchangeRate: "0.919191",
      status: "COMPLETED",
      replayed: false,
    });

    // Descuento exacto de la moneda de origen.
    const debits = callsContaining(client, "b.amount - $3");
    expect(debits).toHaveLength(1);
    expect(debits[0]?.[1]).toEqual(["wallet-id", "USD", "100.00"]);

    // Acreditación exacta de la moneda de destino.
    const credits = callsContaining(client, "b.amount + $3");
    expect(credits).toHaveLength(1);
    expect(credits[0]?.[1]).toEqual(["wallet-id", "EUR", "91.00"]);

    // Dos movimientos contables: DEBIT negativo y CREDIT positivo.
    const ledger = callsContaining(client, "INSERT INTO ledger_entries");
    expect(ledger).toHaveLength(2);
    expect(ledger[0]?.[1]).toEqual([
      "transaction-id",
      "wallet-id",
      "USD",
      "-100.00",
    ]);
    expect(ledger[1]?.[1]).toEqual([
      "transaction-id",
      "wallet-id",
      "EUR",
      "91.00",
    ]);

    // La cotización queda marcada como utilizada.
    const usedUpdate = callsContaining(client, "SET used_at = NOW()");
    expect(usedUpdate).toHaveLength(1);
    expect(usedUpdate[0]?.[1]).toEqual([quoteId]);

    // Todo se confirma en una única transacción.
    expect(callsContaining(client, "COMMIT")).toHaveLength(1);
    expect(rollbackCalled(client)).toBe(false);
    expect(client.release).toHaveBeenCalledWith(false);
  });

  // 9. Devuelve la compra original cuando se repite la misma clave.
  it("replays the original purchase for a repeated idempotency key", async () => {
    const client = createMockClient();
    mockConnect.mockResolvedValue(client as never);

    client.query
      .mockResolvedValueOnce({ rows: [] } as never) // BEGIN
      .mockResolvedValueOnce({
        rows: [createQuote({ used_at: new Date("2026-12-09T11:00:00Z") })],
      } as never) // Cotización (ya usada por la compra original)
      .mockResolvedValueOnce({
        rows: [{ id: "wallet-id" }],
      } as never) // Billetera
      .mockResolvedValueOnce({
        rows: [
          {
            ...createdTransaction,
            quote_id: quoteId,
            exchange_rate: "0.919191",
          },
        ],
      } as never) // Compra original
      .mockResolvedValueOnce({ rows: [] } as never); // COMMIT

    const result = await createBuy(validBuy);

    // Devuelve la operación original sin repetir el débito.
    expect(result).toMatchObject({
      transactionId: "transaction-id",
      sourceAmount: "100.00",
      targetAmount: "91.00",
      exchangeRate: "0.919191",
      replayed: true,
    });

    expect(callsContaining(client, "INSERT INTO transactions")).toHaveLength(0);
    expect(callsContaining(client, "UPDATE balances")).toHaveLength(0);
    expect(callsContaining(client, "COMMIT")).toHaveLength(1);
    expect(rollbackCalled(client)).toBe(false);
  });

  // 10. Rechaza la clave reutilizada con datos distintos.
  it("rejects an idempotency key used with different data", async () => {
    const client = createMockClient();
    mockConnect.mockResolvedValue(client as never);

    client.query
      .mockResolvedValueOnce({ rows: [] } as never) // BEGIN
      .mockResolvedValueOnce({ rows: [createQuote()] } as never) // Cotización
      .mockResolvedValueOnce({
        rows: [{ id: "wallet-id" }],
      } as never) // Billetera
      .mockResolvedValueOnce({
        rows: [
          {
            ...createdTransaction,
            id: "other-transaction",
            type: "DEPOSIT",
            quote_id: null,
            exchange_rate: null,
          },
        ],
      } as never); // Otra operación con la misma clave

    await expect(createBuy(validBuy)).rejects.toMatchObject({
      statusCode: 409,
      code: "IDEMPOTENCY_CONFLICT",
    });

    expect(rollbackCalled(client)).toBe(true);
    expect(callsContaining(client, "INSERT INTO transactions")).toHaveLength(0);
  });

  // 11. Revierte todos los cambios si falla el registro de la compra.
  it("rolls back the transaction when a query fails", async () => {
    const client = createMockClient();
    mockConnect.mockResolvedValue(client as never);

    client.query
      .mockResolvedValueOnce({ rows: [] } as never) // BEGIN
      .mockResolvedValueOnce({ rows: [createQuote()] } as never) // Cotización
      .mockResolvedValueOnce({
        rows: [{ id: "wallet-id" }],
      } as never) // Billetera
      .mockResolvedValueOnce({ rows: [] } as never) // Sin operación previa
      .mockResolvedValueOnce({ rows: [] } as never) // Balance origen
      .mockResolvedValueOnce({ rows: [] } as never) // Balance destino
      .mockResolvedValueOnce({
        rows: [{ amount: "900.00" }],
      } as never) // Descontar origen
      .mockResolvedValueOnce({
        rows: [{ amount: "91.00" }],
      } as never) // Acreditar destino
      .mockRejectedValueOnce(new Error("database unavailable") as never);

    await expect(createBuy(validBuy)).rejects.toThrow("database unavailable");

    expect(rollbackCalled(client)).toBe(true);
    expect(client.release).toHaveBeenCalledWith(false);
  });

  // 12. Una compra concurrente no puede usar la misma cotización:
  //      si otra transacción la marcó como usada, se revierte.
  it("rolls back when the quote is used concurrently", async () => {
    const client = createMockClient();
    mockConnect.mockResolvedValue(client as never);

    client.query
      .mockResolvedValueOnce({ rows: [] } as never) // BEGIN
      .mockResolvedValueOnce({ rows: [createQuote()] } as never) // Cotización
      .mockResolvedValueOnce({
        rows: [{ id: "wallet-id" }],
      } as never) // Billetera
      .mockResolvedValueOnce({ rows: [] } as never) // Sin operación previa
      .mockResolvedValueOnce({ rows: [] } as never) // Balance origen
      .mockResolvedValueOnce({ rows: [] } as never) // Balance destino
      .mockResolvedValueOnce({
        rows: [{ amount: "900.00" }],
      } as never) // Descontar origen
      .mockResolvedValueOnce({
        rows: [{ amount: "91.00" }],
      } as never) // Acreditar destino
      .mockResolvedValueOnce({
        rows: [createdTransaction],
      } as never) // Crear transacción
      .mockResolvedValueOnce({ rows: [] } as never) // Ledger DEBIT
      .mockResolvedValueOnce({ rows: [] } as never) // Ledger CREDIT
      .mockResolvedValueOnce({ rows: [] } as never); // used_at ya no es NULL

    await expect(createBuy(validBuy)).rejects.toMatchObject({
      statusCode: 409,
      code: "QUOTE_ALREADY_USED",
    });

    // La inserción concurrente se descarta con el ROLLBACK.
    expect(callsContaining(client, "INSERT INTO transactions")).toHaveLength(1);
    expect(rollbackCalled(client)).toBe(true);
    expect(callsContaining(client, "COMMIT")).toHaveLength(0);
  });

  // 13. El índice único de idempotencia protege ante una
  //      carrera entre dos compras con la misma clave.
  it("rolls back when the idempotency index rejects a duplicate", async () => {
    const client = createMockClient();
    mockConnect.mockResolvedValue(client as never);

    client.query
      .mockResolvedValueOnce({ rows: [] } as never) // BEGIN
      .mockResolvedValueOnce({ rows: [createQuote()] } as never) // Cotización
      .mockResolvedValueOnce({
        rows: [{ id: "wallet-id" }],
      } as never) // Billetera
      .mockResolvedValueOnce({ rows: [] } as never) // Sin operación previa
      .mockResolvedValueOnce({ rows: [] } as never) // Balance origen
      .mockResolvedValueOnce({ rows: [] } as never) // Balance destino
      .mockResolvedValueOnce({
        rows: [{ amount: "900.00" }],
      } as never) // Descontar origen
      .mockResolvedValueOnce({
        rows: [{ amount: "91.00" }],
      } as never) // Acreditar destino
      .mockRejectedValueOnce({ code: "23505" } as never); // Índice único

    await expect(createBuy(validBuy)).rejects.toMatchObject({ code: "23505" });

    expect(rollbackCalled(client)).toBe(true);
    expect(client.release).toHaveBeenCalledWith(false);
  });
});
