import { describe, it, expect, vi, beforeEach } from "vitest";
import type { Request, Response, NextFunction } from "express";

// Creamos un mock para el servicio de compras.
const { mockCreateBuy } = vi.hoisted(() => ({
  mockCreateBuy: vi.fn(),
}));

// Simulamos el servicio de compras.
vi.mock("../../../src/modules/wallet/services/buy.service.js", () => ({
  createBuy: mockCreateBuy,
}));

import { buy } from "../../../src/modules/wallet/controllers/buy.controller.js";

describe("Buy Controller", () => {
  let req: Request;
  let res: Response;
  let next: NextFunction;

  // Respuesta ilustrativa de una compra nueva.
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

    // Simulamos una solicitud autenticada.
    req = {
      userId: "user-123",
      body: {},
    } as Request & { userId: string };

    // Simulamos la respuesta de Express.
    res = {
      status: vi.fn().mockReturnThis(),
      json: vi.fn().mockReturnThis(),
    } as unknown as Response;

    next = vi.fn();
  });

  // 1. Una compra nueva responde HTTP 201.
  it("responde 201 con la compra registrada", async () => {
    req.body = { ...validBody };

    mockCreateBuy.mockResolvedValue(buyResult);

    await buy(req, res, next);

    // El usuario se obtiene exclusivamente del token.
    expect(mockCreateBuy).toHaveBeenCalledWith({
      userId: "user-123",
      ...validBody,
    });

    expect(res.status).toHaveBeenCalledWith(201);

    // El indicador de repetición no forma parte de la respuesta.
    const { replayed: _replayed, ...payload } = buyResult;
    expect(res.json).toHaveBeenCalledWith(payload);
  });

  // 2. Una compra repetida responde HTTP 200 con la original.
  it("responde 200 cuando la compra es una repetición", async () => {
    req.body = { ...validBody };

    mockCreateBuy.mockResolvedValue({ ...buyResult, replayed: true });

    await buy(req, res, next);

    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({
        transactionId: "transaction-123",
        type: "BUY",
      })
    );
  });

  // 3. Rechaza datos inválidos sin llamar al servicio.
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

    // El servicio nunca debe recibir datos inválidos.
    expect(mockCreateBuy).not.toHaveBeenCalled();
  });

  // 4. Envía los errores del servicio al manejador global.
  it("envía los errores al middleware", async () => {
    req.body = { ...validBody };

    const error = new Error("Quote not found");
    mockCreateBuy.mockRejectedValue(error);

    await buy(req, res, next);

    expect(next).toHaveBeenCalledWith(error);
    expect(res.status).not.toHaveBeenCalled();
  });
});
