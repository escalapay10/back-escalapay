
import { describe, it, expect, vi, beforeEach } from "vitest";
import type { Request, Response, NextFunction } from "express";

const { mockCreateWithdrawal, mockNotifyUserOperation } = vi.hoisted(() => ({
  mockCreateWithdrawal: vi.fn(),
  mockNotifyUserOperation: vi.fn(),
}));

vi.mock("../../../src/modules/wallet/services/withdrawal.service.js", () => ({
  createWithdrawal: mockCreateWithdrawal,
}));

vi.mock(
  "../../../src/modules/email/services/operation-notification.service.js",
  () => ({
    notifyUserOperation: mockNotifyUserOperation,
  })
);

import { withdrawal } from "../../../src/modules/wallet/controllers/withdrawal.controller.js";

describe("Withdrawal Controller", () => {
  let req: Request;
  let res: Response;
  let next: NextFunction;

  const validBody = {
    currency: "USD",
    amount: "50.00",
    idempotencyKey: "060c31b2-1409-4871-a187-d48482a1fe0c",
  };

  const createdAt = new Date("2026-12-09T12:00:00Z");

  const withdrawalResult = {
    transactionId: "transaction-123",
    type: "WITHDRAWAL",
    currency: "USD",
    amount: "50.00",
    feeAmount: "0.50",
    totalDebited: "50.50",
    status: "COMPLETED",
    createdAt,
    replayed: false,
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

  it("Debe registrar un retiro y solicitar el envío del correo", async () => {
    req.body = { ...validBody };
    mockCreateWithdrawal.mockResolvedValue(withdrawalResult);

    await withdrawal(req, res, next);

    expect(mockCreateWithdrawal).toHaveBeenCalledWith({
      userId: "user-123",
      ...validBody,
    });

    expect(mockNotifyUserOperation).toHaveBeenCalledWith("user-123", {
      type: "WITHDRAWAL",
      transactionId: "transaction-123",
      currency: "USD",
      amount: "50.00",
      completedAt: createdAt,
    });

    expect(res.status).toHaveBeenCalledWith(201);

    const { replayed: _replayed, ...response } = withdrawalResult;
    expect(res.json).toHaveBeenCalledWith(response);
  });

  it("Debe responder 200 y no reenviar el correo cuando el retiro es repetido", async () => {
    req.body = { ...validBody };

    mockCreateWithdrawal.mockResolvedValue({
      ...withdrawalResult,
      replayed: true,
    });

    await withdrawal(req, res, next);

    expect(res.status).toHaveBeenCalledWith(200);
    expect(mockNotifyUserOperation).not.toHaveBeenCalled();

    const { replayed: _replayed, ...response } = {
      ...withdrawalResult,
      replayed: true,
    };

    expect(res.json).toHaveBeenCalledWith(response);
  });

  it("Debe mantener el retiro exitoso aunque falle el envío del correo", async () => {
    req.body = { ...validBody };

    mockCreateWithdrawal.mockResolvedValue(withdrawalResult);
    mockNotifyUserOperation.mockResolvedValue(false);

    await withdrawal(req, res, next);

    expect(mockNotifyUserOperation).toHaveBeenCalled();
    expect(res.status).toHaveBeenCalledWith(201);
    expect(next).not.toHaveBeenCalled();
  });

  it.each([
    ["moneda inválida", { ...validBody, currency: "COP" }],
    ["importe inválido", { ...validBody, amount: "-50.00" }],
    ["clave de idempotencia inválida", { ...validBody, idempotencyKey: "invalid-key" }],
    ["cuerpo vacío", {}],
  ])("Debe rechazar %s antes de llamar al servicio", async (_label, body) => {
    req.body = body;

    await withdrawal(req, res, next);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(mockCreateWithdrawal).not.toHaveBeenCalled();
    expect(mockNotifyUserOperation).not.toHaveBeenCalled();
  });

  it("Debe enviar los errores del servicio al middleware", async () => {
    req.body = { ...validBody };

    const error = new Error("Error al procesar el retiro");
    mockCreateWithdrawal.mockRejectedValue(error);

    await withdrawal(req, res, next);

    expect(next).toHaveBeenCalledWith(error);
    expect(mockNotifyUserOperation).not.toHaveBeenCalled();
  });
});