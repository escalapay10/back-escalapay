
import { describe, it, expect, vi, beforeEach } from "vitest";
import type { Request, Response, NextFunction } from "express";

const { mockCreateBuy, mockNotifyUserOperation } = vi.hoisted(() => ({
  mockCreateBuy: vi.fn(),
  mockNotifyUserOperation: vi.fn(),
}));

vi.mock("../../../src/modules/wallet/services/buy.service.js", () => ({
  createBuy: mockCreateBuy,
}));

vi.mock(
  "../../../src/modules/email/services/operation-notification.service.js",
  () => ({
    notifyUserOperation: mockNotifyUserOperation,
  })
);

import { buy } from "../../../src/modules/wallet/controllers/buy.controller.js";

describe("Buy Controller", () => {
  let req: Request;
  let res: Response;
  let next: NextFunction;

  const buyResult = {
    transactionId: "transaction-123",
    type: "BUY",
    sourceCurrency: "USD",
    sourceAmount: "100.00",
    targetCurrency: "EUR",
    targetAmount: "91.00",
    feeAmount: "1.00",
    exchangeRate: "0.919191",
    status: "COMPLETED",
    createdAt: new Date("2026-12-09T12:00:00Z"),
    replayed: false,
  };

  const validBody = {
    quoteId: "11111111-2222-4333-8444-555555555555",
    type: "BUY",
    idempotencyKey: "060c31b2-1409-4871-a187-d48482a1fe0c",
  };

  beforeEach(() => {
    vi.clearAllMocks();

    req = {
      userId: "user-123",
      body: {},
    } as Request & { userId: string };

    res = {
      status: vi.fn().mockReturnThis(),
      json: vi.fn().mockReturnThis(),
    } as unknown as Response;

    next = vi.fn();

    mockNotifyUserOperation.mockResolvedValue(true);
  });

  it("responde 201 con la compra registrada y solicita el envío del correo", async () => {
    req.body = { ...validBody };
    mockCreateBuy.mockResolvedValue(buyResult);

    await buy(req, res, next);

    expect(mockCreateBuy).toHaveBeenCalledWith({
      userId: "user-123",
      ...validBody,
    });

    expect(mockNotifyUserOperation).toHaveBeenCalledWith("user-123", {
      type: "BUY",
      transactionId: "transaction-123",
      quoteId: validBody.quoteId,
      sourceCurrency: "USD",
      sourceAmount: "100.00",
      targetCurrency: "EUR",
      targetAmount: "91.00",
      feeAmount: "1.00",
      exchangeRate: Number("0.919191"),
      completedAt: buyResult.createdAt,
    });

    expect(res.status).toHaveBeenCalledWith(201);

    const { replayed: _replayed, ...payload } = buyResult;
    expect(res.json).toHaveBeenCalledWith(payload);
  });

  it("responde 200 y no vuelve a enviar el correo cuando la compra es repetida", async () => {
    req.body = { ...validBody };

    mockCreateBuy.mockResolvedValue({
      ...buyResult,
      replayed: true,
    });

    await buy(req, res, next);

    expect(res.status).toHaveBeenCalledWith(200);

    expect(mockNotifyUserOperation).not.toHaveBeenCalled();

    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({
        transactionId: "transaction-123",
        type: "BUY",
      })
    );
  });

  it("mantiene la compra exitosa aunque falle el envío del correo", async () => {
    req.body = { ...validBody };

    mockCreateBuy.mockResolvedValue(buyResult);
    mockNotifyUserOperation.mockResolvedValue(false);

    await buy(req, res, next);

    expect(mockNotifyUserOperation).toHaveBeenCalled();
    expect(res.status).toHaveBeenCalledWith(201);
    expect(next).not.toHaveBeenCalled();
  });

  it.each([
    ["quoteId inválido", { ...validBody, quoteId: "no-uuid" }],
    ["type distinto de BUY", { ...validBody, type: "SELL" }],
    ["idempotencyKey inválida", { ...validBody, idempotencyKey: "no-uuid" }],
    ["cuerpo vacío", {}],
  ])("rechaza %s antes de llamar al servicio", async (_label, body) => {
    req.body = body;

    await buy(req, res, next);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({
        status: "error",
        code: "VALIDATION_ERROR",
      })
    );

    expect(mockCreateBuy).not.toHaveBeenCalled();
    expect(mockNotifyUserOperation).not.toHaveBeenCalled();
  });

  it("envía los errores del servicio de compras al middleware", async () => {
    req.body = { ...validBody };

    const error = new Error("Quote not found");
    mockCreateBuy.mockRejectedValue(error);

    await buy(req, res, next);

    expect(next).toHaveBeenCalledWith(error);
    expect(res.status).not.toHaveBeenCalled();
    expect(mockNotifyUserOperation).not.toHaveBeenCalled();
  });
});