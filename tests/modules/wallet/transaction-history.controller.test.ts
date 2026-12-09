
import { describe, it, expect, vi, beforeEach } from "vitest";
import type { Request, Response, NextFunction } from "express";

const { mockGetTransactionHistory } = vi.hoisted(() => ({
  mockGetTransactionHistory: vi.fn(),
}));

vi.mock(
  "../../../src/modules/wallet/services/transaction-history.service.js",
  () => ({
    getTransactionHistory: mockGetTransactionHistory,
  })
);

import { getTransactionHistoryController } from "../../../src/modules/wallet/controllers/transaction-history.controller.js";

describe("Transaction History Controller", () => {
  let req: Request;
  let res: Response;
  let next: NextFunction;

  beforeEach(() => {
    vi.clearAllMocks();

    req = {
      userId: "user-123",
      query: {},
    } as Request & { userId: string };

    res = {
      status: vi.fn().mockReturnThis(),
      json: vi.fn().mockReturnThis(),
    } as unknown as Response;

    next = vi.fn();
  });

  it("devuelve el historial correctamente", async () => {
    const history = {
      items: [
        {
          id: "transaction-123",
          type: "BUY",
          status: "COMPLETED",
          sourceCurrency: "USD",
          targetCurrency: "EUR",
        },
      ],
      page: 1,
      limit: 20,
      total: 1,
      totalPages: 1,
    };

    mockGetTransactionHistory.mockResolvedValue(history);

    await getTransactionHistoryController(req, res, next);

    expect(mockGetTransactionHistory).toHaveBeenCalledWith({
      userId: "user-123",
      page: 1,
      limit: 20,
    });

    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith(history);
  });

  it("rechaza filtros inválidos con HTTP 400", async () => {
    req.query = {
      type: "SELL",
    };

    await getTransactionHistoryController(req, res, next);

    expect(res.status).toHaveBeenCalledWith(400);

    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({
        status: "error",
        code: "VALIDATION_ERROR",
      })
    );

    expect(mockGetTransactionHistory).not.toHaveBeenCalled();
  });

  it("obtiene el usuario desde el token y no desde los filtros", async () => {
    req.query = {
      userId: "another-user",
    };

    mockGetTransactionHistory.mockResolvedValue({
      items: [],
      page: 1,
      limit: 20,
      total: 0,
      totalPages: 0,
    });

    await getTransactionHistoryController(req, res, next);

    expect(mockGetTransactionHistory).toHaveBeenCalledWith({
      userId: "user-123",
      page: 1,
      limit: 20,
    });
  });

  it("envía los errores al middleware global", async () => {
    const error = new Error("History service error");

    mockGetTransactionHistory.mockRejectedValue(error);

    await getTransactionHistoryController(req, res, next);

    expect(next).toHaveBeenCalledWith(error);
  });
});