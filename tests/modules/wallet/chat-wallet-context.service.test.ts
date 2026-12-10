
import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("../../../src/config/database.js", () => ({
  pool: {
    query: vi.fn(),
  },
}));

import { pool } from "../../../src/config/database.js";
import { getChatWalletContext } from "../../../src/modules/wallet/services/chat-wallet-context.service.js";

describe("Chat Wallet Context Service", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("consulta los balances existentes del usuario", async () => {
    vi.mocked(pool.query)
      .mockResolvedValueOnce({
        rows: [{ id: "wallet-123" }],
      } as never)
      .mockResolvedValueOnce({
        rows: [
          {
            code: "ARS",
            name: "Argentine Peso",
            symbol: "$",
            amount: "0.00",
          },
          {
            code: "EUR",
            name: "Euro",
            symbol: "€",
            amount: "50.00",
          },
          {
            code: "USD",
            name: "US Dollar",
            symbol: "$",
            amount: "100.00",
          },
        ],
      } as never);

    const result = await getChatWalletContext("user-123");

    expect(result).toEqual({
      balances: [
        {
          code: "ARS",
          name: "Argentine Peso",
          symbol: "$",
          amount: "0.00",
        },
        {
          code: "EUR",
          name: "Euro",
          symbol: "€",
          amount: "50.00",
        },
        {
          code: "USD",
          name: "US Dollar",
          symbol: "$",
          amount: "100.00",
        },
      ],
    });

    expect(pool.query).toHaveBeenCalledTimes(2);

    expect(pool.query).toHaveBeenNthCalledWith(
      1,
      expect.stringContaining("WHERE user_id = $1"),
      ["user-123"]
    );

    expect(pool.query).toHaveBeenNthCalledWith(
      2,
      expect.stringContaining("WHERE b.wallet_id = $1"),
      ["wallet-123"]
    );
  });

  it("devuelve null cuando el usuario no tiene billetera", async () => {
    vi.mocked(pool.query).mockResolvedValueOnce({
      rows: [],
    } as never);

    const result = await getChatWalletContext("user-123");

    expect(result).toBeNull();
    expect(pool.query).toHaveBeenCalledTimes(1);
  });

  it("no ejecuta operaciones de escritura en la base de datos", async () => {
    vi.mocked(pool.query)
      .mockResolvedValueOnce({
        rows: [{ id: "wallet-123" }],
      } as never)
      .mockResolvedValueOnce({
        rows: [],
      } as never);

    await getChatWalletContext("user-123");

    const executedQueries = vi.mocked(pool.query).mock.calls.map(
      ([query]) => String(query).trim().toUpperCase()
    );

    expect(executedQueries.every((query) =>
      query.startsWith("SELECT")
    )).toBe(true);
  });

  it("propaga los errores de base de datos", async () => {
    const error = new Error("Database connection error");

    vi.mocked(pool.query).mockRejectedValueOnce(error);

    await expect(
      getChatWalletContext("user-123")
    ).rejects.toThrow("Database connection error");
  });
});