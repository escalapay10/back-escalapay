
import { describe, it, expect, vi, beforeEach } from "vitest";
import type { Request, Response, NextFunction } from "express";

// Creamos mocks para los servicios del módulo Wallet.
const { mockGetBalancesByUserId, mockCreateDeposit } = vi.hoisted(() => ({
  mockGetBalancesByUserId: vi.fn(),
  mockCreateDeposit: vi.fn(),
}));

// Simulamos el servicio de consulta de saldos.
vi.mock("../../../src/modules/wallet/services/wallet.service.js", () => ({
  getBalancesByUserId: mockGetBalancesByUserId,
}));

// Simulamos el servicio de depósitos.
vi.mock("../../../src/modules/wallet/services/deposit.service.js", () => ({
  createDeposit: mockCreateDeposit,
}));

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

  // PRUEBAS EXISTENTES: CONSULTA DE SALDOS.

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

  it("Debe enviar los errores al middleware", async () => {
    const error = new Error("Error de base de datos");

    mockGetBalancesByUserId.mockRejectedValue(error);

    await getBalances(req, res, next);

    expect(next).toHaveBeenCalledWith(error);
  });

  // NUEVAS PRUEBAS: REGISTRO DE DEPÓSITOS.

  it("Debe registrar un depósito correctamente", async () => {
    // Datos válidos enviados por el frontend.
    req.body = {
      currency: "USD",
      amount: "100.00",
      idempotencyKey: "060c31b2-1409-4871-a187-d48482a1fe0c",
    };

    const depositResult = {
      transaction: {
        id: "transaction-123",
        type: "DEPOSIT",
        status: "COMPLETED",
        target_currency: "USD",
        target_amount: "100.00",
      },
      balance: "100.00",
      replayed: false,
    };

    mockCreateDeposit.mockResolvedValue(depositResult);

    await deposit(req, res, next);

    // Comprueba que el controlador envíe los datos validados al servicio.
    expect(mockCreateDeposit).toHaveBeenCalledWith({
      userId: "user-123",
      currency: "USD",
      amount: "100.00",
      idempotencyKey: "060c31b2-1409-4871-a187-d48482a1fe0c",
    });

    // Un depósito nuevo debe responder HTTP 201.
    expect(res.status).toHaveBeenCalledWith(201);
    expect(res.json).toHaveBeenCalledWith(depositResult);
  });

  it("Debe responder 200 cuando el depósito es una repetición", async () => {
    req.body = {
      currency: "USD",
      amount: "100.00",
      idempotencyKey: "060c31b2-1409-4871-a187-d48482a1fe0c",
    };

    const depositResult = {
      transaction: { id: "transaction-123" },
      replayed: true,
    };

    mockCreateDeposit.mockResolvedValue(depositResult);

    await deposit(req, res, next);

    // Una solicitud repetida devuelve la transacción anterior.
    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith(depositResult);
  });

  it("Debe rechazar los datos inválidos antes de llamar al servicio", async () => {
    req.body = {
      currency: "COP",
      amount: "100.00",
      idempotencyKey: "invalid-key",
    };

    await deposit(req, res, next);

    // Los datos incorrectos deben generar HTTP 400.
    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({
        status: "error",
        code: "VALIDATION_ERROR",
      })
    );

    // El servicio nunca debe recibir datos inválidos.
    expect(mockCreateDeposit).not.toHaveBeenCalled();
  });

  it("Debe enviar los errores del servicio al middleware", async () => {
    req.body = {
      currency: "USD",
      amount: "100.00",
      idempotencyKey: "060c31b2-1409-4871-a187-d48482a1fe0c",
    };

    const error = new Error("Error al procesar el depósito");

    mockCreateDeposit.mockRejectedValue(error);

    await deposit(req, res, next);

    expect(next).toHaveBeenCalledWith(error);
  });
});