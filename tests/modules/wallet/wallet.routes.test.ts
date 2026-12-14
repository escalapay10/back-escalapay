import {
  describe,
  it,
  expect,
  vi,
  beforeEach,
  afterEach,
} from "vitest";
import express from "express";
import request from "supertest";
import jwt from "jsonwebtoken";

import walletRoutes from "../../../src/modules/wallet/routes/wallet.routes.js";
import { getBalancesByUserId } from "../../../src/modules/wallet/services/wallet.service.js";
import { createDeposit } from "../../../src/modules/wallet/services/deposit.service.js";
import { createWithdrawal } from "../../../src/modules/wallet/services/withdrawal.service.js";
import { notifyUserOperation } from "../../../src/modules/email/services/operation-notification.service.js";

vi.mock("../../../src/modules/wallet/services/wallet.service.js", () => ({
  getBalancesByUserId: vi.fn(),
}));

vi.mock("../../../src/modules/wallet/services/deposit.service.js", () => ({
  createDeposit: vi.fn(),
}));

vi.mock("../../../src/modules/wallet/services/withdrawal.service.js", () => ({
  createWithdrawal: vi.fn(),
}));

vi.mock("../../../src/modules/email/services/operation-notification.service.js", () => ({
  notifyUserOperation: vi.fn(),
}));

const testSecret = "wallet-routes-test-secret";
const userId = "550e8400-e29b-41d4-a716-446655440000";

const token = jwt.sign({ sub: userId }, testSecret, {
  expiresIn: "1h",
});

const app = express();
app.use(express.json());
app.use("/api", walletRoutes);

const getBalancesMock = vi.mocked(getBalancesByUserId);
const createDepositMock = vi.mocked(createDeposit);
const createWithdrawalMock = vi.mocked(createWithdrawal);
const notifyMock = vi.mocked(notifyUserOperation);

describe("Rutas de Wallet", () => {
  beforeEach(() => {
    vi.stubEnv("JWT_SECRET", testSecret);
    vi.clearAllMocks();
    notifyMock.mockResolvedValue(true);
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("consulta los balances del usuario autenticado", async () => {
    const walletData = {
      walletId: "wallet-test-id",
      balances: [],
    };

    getBalancesMock.mockResolvedValue(walletData);

    const response = await request(app)
      .get("/api/wallet/balances")
      .set("Authorization", `Bearer ${token}`);

    expect(response.status).toBe(200);
    expect(response.body).toEqual(walletData);
    expect(getBalancesMock).toHaveBeenCalledWith(userId);
  });

  it("rechaza consultar balances sin autenticación", async () => {
    const response = await request(app).get("/api/wallet/balances");

    expect(response.status).toBe(401);
    expect(getBalancesMock).not.toHaveBeenCalled();
  });

  it("registra un depósito para el usuario autenticado", async () => {
        const depositRequest = {
      currency: "USD",
      amount: "1000.00",
      idempotencyKey: "550e8400-e29b-41d4-a716-446655440001",
    };

    const depositResult = {
      transaction: {
        id: "transaction-deposit-test",
        type: "DEPOSIT",
        target_currency: "USD",
        target_amount: "1000.00",
      },
      balance: "100.00",
      replayed: false,
    };

    createDepositMock.mockResolvedValue(depositResult);

    const response = await request(app)
      .post("/api/deposits")
      .set("Authorization", `Bearer ${token}`)
      .send(depositRequest);

    expect(response.status).toBe(201);
    expect(response.body).toEqual(depositResult);

    expect(createDepositMock).toHaveBeenCalledWith({
      userId,
      ...depositRequest,
    });

    expect(notifyMock).toHaveBeenCalledOnce();
  });

  it("rechaza depósitos sin autenticación", async () => {
    const response = await request(app)
      .post("/api/deposits")
      .send({
        currency: "USD",
        amount: "100.00",
        idempotencyKey: "550e8400-e29b-41d4-a716-446655440001",
      });

    expect(response.status).toBe(401);
    expect(createDepositMock).not.toHaveBeenCalled();
  });

  it("registra un retiro para el usuario autenticado", async () => {
    const withdrawalRequest = {
      currency: "USD",
      amount: "10.00",
      idempotencyKey: "550e8400-e29b-41d4-a716-446655440002",
    };

    const withdrawalResult = {
      transactionId: "transaction-withdrawal-test",
      type: "WITHDRAWAL",
      currency: "USD",
      amount: "10.00",
      feeAmount: "0.00",
      totalDebited: "10.00",
      status: "COMPLETED",
      createdAt: new Date("2026-12-11T10:00:00.000Z"),
      replayed: false,
    };

    createWithdrawalMock.mockResolvedValue(withdrawalResult);

    const response = await request(app)
      .post("/api/withdrawals")
      .set("Authorization", `Bearer ${token}`)
      .send(withdrawalRequest);

    expect(response.status).toBe(201);
    expect(response.body).not.toHaveProperty("replayed");
    expect(response.body.transactionId).toBe(
      withdrawalResult.transactionId
    );

    expect(createWithdrawalMock).toHaveBeenCalledWith({
      userId,
      ...withdrawalRequest,
    });

    expect(notifyMock).toHaveBeenCalledOnce();
  });

  it("rechaza retiros sin autenticación", async () => {
    const response = await request(app)
      .post("/api/withdrawals")
      .send({
        currency: "USD",
        amount: "10.00",
        idempotencyKey: "550e8400-e29b-41d4-a716-446655440002",
      });

    expect(response.status).toBe(401);
    expect(createWithdrawalMock).not.toHaveBeenCalled();
  });
});