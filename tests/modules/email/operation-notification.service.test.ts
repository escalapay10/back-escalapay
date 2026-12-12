
import { describe, it, expect, vi, afterEach } from "vitest";
import { pool } from "../../../src/config/database.js";
import { logger } from "../../../src/utils/logger.js";
import { sendOperationConfirmation } from "../../../src/modules/email/services/email.service.js";
import { notifyUserOperation } from "../../../src/modules/email/services/operation-notification.service.js";

vi.mock("../../../src/config/database.js", () => ({
  pool: {
    query: vi.fn(),
  },
}));

vi.mock("../../../src/utils/logger.js", () => ({
  logger: {
    info: vi.fn(),
    warn: vi.fn(),
  },
}));

vi.mock("../../../src/modules/email/services/email.service.js", () => ({
  sendOperationConfirmation: vi.fn(),
}));

const poolQueryMock = vi.mocked(pool.query);
const sendOperationConfirmationMock = vi.mocked(sendOperationConfirmation);

const userId = "user-123";
const transactionId = "transaction-123";
const completedAt = new Date("2026-12-05T16:30:00.000Z");

const user = {
  name: "Matías",
  email: "usuario@example.com",
};

const quote = {
  source_currency: "USD",
  target_currency: "EUR",
  source_amount: "100.00",
  fee_percentage: "1",
  fee_amount: "1.00",
  amount_to_convert: "99.00",
  exchange_rate: "0.92",
  target_amount: "91.08",
  provider: "frankfurter",
};

describe("Notificaciones de operaciones", () => {
  afterEach(() => {
    vi.resetAllMocks();
  });

  it("Debe enviar el correo de BUY con los datos de la cotización guardada", async () => {
    poolQueryMock
      .mockResolvedValueOnce({ rows: [user] } as never)
      .mockResolvedValueOnce({ rows: [quote] } as never);

    sendOperationConfirmationMock.mockResolvedValue(true);

    const result = await notifyUserOperation(userId, {
      type: "BUY",
      transactionId,
      quoteId: "550e8400-e29b-41d4-a716-446655440000",
      sourceCurrency: "USD",
      sourceAmount: "100.00",
      targetCurrency: "EUR",
      targetAmount: "91.08",
      feeAmount: "1.00",
      exchangeRate: 0.92,
      completedAt,
    });

    expect(result).toBe(true);

    expect(poolQueryMock).toHaveBeenCalledTimes(2);

    expect(poolQueryMock).toHaveBeenNthCalledWith(
      1,
      expect.stringContaining("FROM users"),
      [userId]
    );

    expect(poolQueryMock).toHaveBeenNthCalledWith(
      2,
      expect.stringContaining("FROM quotes"),
      ["550e8400-e29b-41d4-a716-446655440000", userId]
    );

    expect(sendOperationConfirmationMock).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({
        type: "BUY",
        to: user.email,
        userName: user.name,
        transactionId,
        completedAt: completedAt.toISOString(),
        sourceCurrency: "USD",
        targetCurrency: "EUR",
        sourceAmount: "100.00",
        feePercentage: 1,
        feeAmount: "1.00",
        amountToConvert: "99.00",
        exchangeRate: 0.92,
        targetAmount: "91.08",
        provider: "frankfurter",
      })
    );
  });

  it.each([
    ["DEPOSIT", "100.00"],
    ["WITHDRAWAL", "50.00"],
  ] as const)(
    "Debe enviar el correo de %s con el importe correcto",
    async (type, amount) => {
      poolQueryMock.mockResolvedValueOnce({
        rows: [user],
      } as never);

      sendOperationConfirmationMock.mockResolvedValue(true);

      const result = await notifyUserOperation(userId, {
        type,
        transactionId,
        currency: "USD",
        amount,
        completedAt,
      });

      expect(result).toBe(true);

      expect(poolQueryMock).toHaveBeenCalledOnce();

      expect(sendOperationConfirmationMock).toHaveBeenCalledExactlyOnceWith(
        expect.objectContaining({
          type,
          to: user.email,
          userName: user.name,
          transactionId,
          completedAt: completedAt.toISOString(),
          currency: "USD",
          amount,
        })
      );
    }
  );

  it("Debe devolver false cuando el usuario no existe", async () => {
    poolQueryMock.mockResolvedValueOnce({
      rows: [],
    } as never);

    const result = await notifyUserOperation(userId, {
      type: "DEPOSIT",
      transactionId,
      currency: "USD",
      amount: "100.00",
      completedAt,
    });

    expect(result).toBe(false);
    expect(sendOperationConfirmationMock).not.toHaveBeenCalled();
    expect(logger.warn).toHaveBeenCalledOnce();
  });

  it("Debe devolver false cuando no encuentra la cotización de BUY", async () => {
    poolQueryMock
      .mockResolvedValueOnce({ rows: [user] } as never)
      .mockResolvedValueOnce({ rows: [] } as never);

    const result = await notifyUserOperation(userId, {
      type: "BUY",
      transactionId,
      quoteId: "550e8400-e29b-41d4-a716-446655440000",
      sourceCurrency: "USD",
      sourceAmount: "100.00",
      targetCurrency: "EUR",
      targetAmount: "91.08",
      feeAmount: "1.00",
      exchangeRate: 0.92,
      completedAt,
    });

    expect(result).toBe(false);
    expect(sendOperationConfirmationMock).not.toHaveBeenCalled();
    expect(logger.warn).toHaveBeenCalledOnce();
  });

  it("Debe devolver false cuando falla la consulta a la base de datos", async () => {
    poolQueryMock.mockRejectedValueOnce(new Error("Database error"));

    const result = await notifyUserOperation(userId, {
      type: "DEPOSIT",
      transactionId,
      currency: "USD",
      amount: "100.00",
      completedAt,
    });

    expect(result).toBe(false);
    expect(sendOperationConfirmationMock).not.toHaveBeenCalled();
    expect(logger.warn).toHaveBeenCalledOnce();
  });

  it("Debe devolver false cuando falla el envío del correo", async () => {
    poolQueryMock.mockResolvedValueOnce({
      rows: [user],
    } as never);

    sendOperationConfirmationMock.mockResolvedValue(false);

    const result = await notifyUserOperation(userId, {
      type: "WITHDRAWAL",
      transactionId,
      currency: "USD",
      amount: "50.00",
      completedAt,
    });

    expect(result).toBe(false);
    expect(sendOperationConfirmationMock).toHaveBeenCalledOnce();
  });
});