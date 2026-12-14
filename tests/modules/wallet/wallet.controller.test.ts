import { describe, it, expect, vi, beforeEach } from "vitest";
import type { Request, Response, NextFunction } from "express";

const {
  mockGetBalancesByUserId,
  mockCreateDeposit,
  mockNotifyUserOperation,
} = vi.hoisted(() => ({
  mockGetBalancesByUserId: vi.fn(),
  mockCreateDeposit: vi.fn(),
  mockNotifyUserOperation: vi.fn(),
}));

vi.mock("../../../src/modules/wallet/services/wallet.service.js", () => ({
  getBalancesByUserId: mockGetBalancesByUserId,
}));

vi.mock("../../../src/modules/wallet/services/deposit.service.js", () => ({
  createDeposit: mockCreateDeposit,
}));

vi.mock(
  "../../../src/modules/email/services/operation-notification.service.js",
  () => ({
    notifyUserOperation: mockNotifyUserOperation,
  })
);

import {
  getBalances,
  deposit,
} from "../../../src/modules/wallet/controllers/wallet.controller.js";

describe("Wallet Controller", () => {
  let req: Request;
  let res: Response;
  let next: NextFunction;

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

  // CONSULTA DE SALDOS

  it("Debe devolver los balances del usuario correctamente", async () => {
    const walletData = {
      walletId: "wallet-123",
      balances: [
        { code: "ARS", name: "Peso argentino", symbol: "$", amount: "0.00" },
        { code: "EUR", name: "Euro", symbol: "€", amount: "0.00" },
        { code: "USD", name: "Dólar estadounidense", symbol: "$", amount: "0.00" },
      ],
    };

    mockGetBalancesByUserId.mockResolvedValue(walletData);

    await getBalances(req, res, next);

    expect(mockGetBalancesByUserId).toHaveBeenCalledWith("user-123");
    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith(walletData);
  });

  it("Debe responder 404 si no existe la wallet", async () => {
    mockGetBalancesByUserId.mockResolvedValue(null);

    await getBalances(req, res, next);

    expect(res.status).toHaveBeenCalledWith(404);
    expect(res.json).toHaveBeenCalledWith({
      message: "Wallet not found",
    });
  });

  it("Debe enviar los errores de consulta al middleware", async () => {
    const error = new Error("Error de base de datos");

    mockGetBalancesByUserId.mockRejectedValue(error);

    await getBalances(req, res, next);

    expect(next).toHaveBeenCalledWith(error);
  });

  // REGISTRO DE DEPÓSITOS

  it("Debe registrar un depósito y solicitar el envío del correo", async () => {
    req.body = {
      currency: "USD",
      amount: "1000.00",
      idempotencyKey: "060c31b2-1409-4871-a187-d48482a1fe0c",
    };

    const createdAt = new Date("2026-12-09T12:00:00Z");

    const depositResult = {
      transaction: {
        id: "transaction-123",
        type: "DEPOSIT",
        status: "COMPLETED",
        target_currency: "USD",
        target_amount: "1000.00",
        created_at: createdAt,
      },
      balance: "1000.00",
      replayed: false,
    };

    mockCreateDeposit.mockResolvedValue(depositResult);

    await deposit(req, res, next);

    expect(mockCreateDeposit).toHaveBeenCalledWith({
      userId: "user-123",
      currency: "USD",
      amount: "1000.00",
      idempotencyKey: "060c31b2-1409-4871-a187-d48482a1fe0c",
    });

    expect(mockNotifyUserOperation).toHaveBeenCalledWith("user-123", {
      type: "DEPOSIT",
      transactionId: "transaction-123",
      currency: "USD",
      amount: "1000.00",
      completedAt: createdAt,
    });

    expect(res.status).toHaveBeenCalledWith(201);
    expect(res.json).toHaveBeenCalledWith(depositResult);
  });

  it("Debe responder 200 y no reenviar el correo si el depósito es repetido", async () => {
    req.body = {
      currency: "USD",
      amount: "1000.00",
      idempotencyKey: "060c31b2-1409-4871-a187-d48482a1fe0c",
    };

    const depositResult = {
      transaction: { id: "transaction-123" },
      replayed: true,
    };

    mockCreateDeposit.mockResolvedValue(depositResult);

    await deposit(req, res, next);

    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith(depositResult);
    expect(mockNotifyUserOperation).not.toHaveBeenCalled();
  });

  it("Debe mantener el depósito exitoso aunque falle el envío del correo", async () => {
    req.body = {
      currency: "USD",
      amount: "1000.00",
      idempotencyKey: "060c31b2-1409-4871-a187-d48482a1fe0c",
    };

    mockCreateDeposit.mockResolvedValue({
      transaction: {
        id: "transaction-123",
        type: "DEPOSIT",
        status: "COMPLETED",
        target_currency: "USD",
        target_amount: "1000.00",
        created_at: new Date("2026-12-09T12:00:00Z"),
      },
      balance: "1000.00",
      replayed: false,
    });

    mockNotifyUserOperation.mockResolvedValue(false);

    await deposit(req, res, next);

    expect(mockNotifyUserOperation).toHaveBeenCalled();
    expect(res.status).toHaveBeenCalledWith(201);
    expect(next).not.toHaveBeenCalled();
  });

  it("Debe rechazar los datos inválidos antes de llamar al servicio", async () => {
    req.body = {
      currency: "COP",
      amount: "1000.00",
      idempotencyKey: "invalid-key",
    };

    await deposit(req, res, next);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({
        status: "error",
        code: "VALIDATION_ERROR",
      })
    );

    expect(mockCreateDeposit).not.toHaveBeenCalled();
    expect(mockNotifyUserOperation).not.toHaveBeenCalled();
  });

  it("Debe enviar los errores del servicio de depósitos al middleware", async () => {
    req.body = {
      currency: "USD",
      amount: "1000.00",
      idempotencyKey: "060c31b2-1409-4871-a187-d48482a1fe0c",
    };

    const error = new Error("Error al procesar el depósito");

    mockCreateDeposit.mockRejectedValue(error);

    await deposit(req, res, next);

    expect(next).toHaveBeenCalledWith(error);
    expect(mockNotifyUserOperation).not.toHaveBeenCalled();
  });
});