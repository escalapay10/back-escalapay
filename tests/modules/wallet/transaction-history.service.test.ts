
import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("../../../src/config/database.js", () => ({
  pool: {
    query: vi.fn(),
  },
}));

import { pool } from "../../../src/config/database.js";
import { getTransactionHistory } from "../../../src/modules/wallet/services/transaction-history.service.js";

describe("Transaction History Service", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  const filters = {
    userId: "user-123",
    page: 1,
    limit: 20,
  };

  it("devuelve el historial de transacciones correctamente", async () => {
    vi.mocked(pool.query)
      .mockResolvedValueOnce({
        rows: [{ total: "1" }],
      } as never)
      .mockResolvedValueOnce({
        rows: [
          {
            id: "transaction-123",
            type: "BUY",
            status: "COMPLETED",
            created_at: new Date("2026-12-09T12:00:00Z"),
            source_currency: "USD",
            source_amount: "100.00",
            target_currency: "EUR",
            target_amount: "91.00",
            fee_amount: "1.00",
            exchange_rate: "0.919191",
            provider: "frankfurter",
          },
        ],
      } as never);

    const result = await getTransactionHistory(filters);

    expect(result.total).toBe(1);
    expect(result.page).toBe(1);
    expect(result.limit).toBe(20);
    expect(result.totalPages).toBe(1);
    expect(result.items).toHaveLength(1);

    expect(result.items[0]).toEqual(
      expect.objectContaining({
        id: "transaction-123",
        type: "BUY",
        status: "COMPLETED",
        sourceCurrency: "USD",
        targetCurrency: "EUR",
        sourceAmount: "100.00",
        targetAmount: "91.00",
        feeAmount: "1.00",
        exchangeRate: 0.919191,
        provider: "frankfurter",
      })
    );

    expect(pool.query).toHaveBeenCalledTimes(2);
  });

  it("devuelve una lista vacía cuando no existen movimientos", async () => {
    vi.mocked(pool.query)
      .mockResolvedValueOnce({
        rows: [{ total: "0" }],
      } as never)
      .mockResolvedValueOnce({
        rows: [],
      } as never);

    const result = await getTransactionHistory(filters);

    expect(result.items).toEqual([]);
    expect(result.total).toBe(0);
    expect(result.totalPages).toBe(0);
  });

  it("aplica los filtros de tipo, moneda y fechas", async () => {
    vi.mocked(pool.query)
      .mockResolvedValueOnce({
        rows: [{ total: "1" }],
      } as never)
      .mockResolvedValueOnce({
        rows: [],
      } as never);

    await getTransactionHistory({
      ...filters,
      type: "BUY",
      currency: "USD",
      from: "2026-12-01",
      to: "2026-12-09",
    });

    expect(pool.query).toHaveBeenNthCalledWith(
      1,
      expect.stringContaining("t.type = $2"),
      [
        "user-123",
        "BUY",
        "USD",
        "2026-12-01",
        "2026-12-09",
      ]
    );
  });

  it("interpreta las fechas de búsqueda en UTC e incluye el día final completo", async () => {
    vi.mocked(pool.query)
      .mockResolvedValueOnce({
        rows: [{ total: "0" }],
      } as never)
      .mockResolvedValueOnce({
        rows: [],
      } as never);

    await getTransactionHistory({
      ...filters,
      from: "2026-12-01",
      to: "2026-12-09",
    });

    const query = String(
  vi.mocked(pool.query).mock.calls[0]?.[0] ?? ""
);

    expect(query).toContain("AT TIME ZONE 'UTC'");
    expect(query).toContain("($5::date + 1)");
  });

  it("calcula correctamente la paginación", async () => {
    vi.mocked(pool.query)
      .mockResolvedValueOnce({
        rows: [{ total: "45" }],
      } as never)
      .mockResolvedValueOnce({
        rows: [],
      } as never);

    const result = await getTransactionHistory({
      userId: "user-123",
      page: 2,
      limit: 20,
    });

    expect(result.page).toBe(2);
    expect(result.limit).toBe(20);
    expect(result.total).toBe(45);
    expect(result.totalPages).toBe(3);

    expect(pool.query).toHaveBeenNthCalledWith(
      2,
      expect.stringContaining("LIMIT $6 OFFSET $7"),
      ["user-123", null, null, null, null, 20, 20]
    );
  });

  it("filtra siempre por el usuario autenticado", async () => {
    vi.mocked(pool.query)
      .mockResolvedValueOnce({
        rows: [{ total: "0" }],
      } as never)
      .mockResolvedValueOnce({
        rows: [],
      } as never);

    await getTransactionHistory({
      ...filters,
      userId: "another-user",
    });

    expect(pool.query).toHaveBeenNthCalledWith(
      1,
      expect.stringContaining("w.user_id = $1"),
      ["another-user", null, null, null, null]
    );
  });

  it("propaga los errores de base de datos", async () => {
    const error = new Error("Database connection error");

    vi.mocked(pool.query).mockRejectedValueOnce(error);

    await expect(
      getTransactionHistory(filters)
    ).rejects.toThrow("Database connection error");
  });
});