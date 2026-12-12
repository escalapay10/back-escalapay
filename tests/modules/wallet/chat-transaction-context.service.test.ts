
import { describe, it, expect, vi, beforeEach } from "vitest";

const { mockGetTransactionHistory } = vi.hoisted(() => ({
  mockGetTransactionHistory: vi.fn(),
}));

vi.mock(
  "../../../src/modules/wallet/services/transaction-history.service.js",
  () => ({
    getTransactionHistory: mockGetTransactionHistory,
  })
);

import { getChatTransactionContext } from "../../../src/modules/wallet/services/chat-transaction-context.service.js";

describe("Chat Transaction Context Service", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("obtiene los últimos 10 movimientos del usuario", async () => {
    mockGetTransactionHistory.mockResolvedValue({
      items: [
        {
          id: "transaction-123",
          type: "BUY",
          status: "COMPLETED",
          createdAt: new Date("2026-12-10T10:00:00Z"),
          sourceCurrency: "USD",
          sourceAmount: "100.00",
          targetCurrency: "EUR",
          targetAmount: "91.00",
          feeAmount: "1.00",
          exchangeRate: 0.919191,
          provider: "frankfurter",
        },
      ],
      page: 1,
      limit: 10,
      total: 1,
      totalPages: 1,
    });

    const result = await getChatTransactionContext("user-123");

    expect(mockGetTransactionHistory).toHaveBeenCalledWith({
      userId: "user-123",
      page: 1,
      limit: 10,
    });

    expect(result).toEqual([
      {
        type: "BUY",
        status: "COMPLETED",
        createdAt: new Date("2026-12-10T10:00:00Z"),
        sourceCurrency: "USD",
        sourceAmount: "100.00",
        targetCurrency: "EUR",
        targetAmount: "91.00",
        feeAmount: "1.00",
        exchangeRate: 0.919191,
      },
    ]);
  });

  it("devuelve una lista vacía cuando no existen movimientos", async () => {
    mockGetTransactionHistory.mockResolvedValue({
      items: [],
      page: 1,
      limit: 10,
      total: 0,
      totalPages: 0,
    });

    const result = await getChatTransactionContext("user-123");

    expect(result).toEqual([]);
  });

  it("no expone identificadores internos ni proveedores de tasas", async () => {
    mockGetTransactionHistory.mockResolvedValue({
      items: [
        {
          id: "transaction-123",
          type: "DEPOSIT",
          status: "COMPLETED",
          createdAt: new Date("2026-12-10T10:00:00Z"),
          sourceCurrency: null,
          sourceAmount: null,
          targetCurrency: "USD",
          targetAmount: "100.00",
          feeAmount: "0.00",
          exchangeRate: null,
          provider: null,
        },
      ],
      page: 1,
      limit: 10,
      total: 1,
      totalPages: 1,
    });

    const result = await getChatTransactionContext("user-123");

    expect(result[0]).not.toHaveProperty("id");
    expect(result[0]).not.toHaveProperty("provider");
  });

  it("propaga los errores del servicio de historial", async () => {
    mockGetTransactionHistory.mockRejectedValue(
      new Error("Database connection error")
    );

    await expect(
      getChatTransactionContext("user-123")
    ).rejects.toThrow("Database connection error");
  });
});