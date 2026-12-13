
import { describe, it, expect, vi, afterEach } from "vitest";
import { getChatReply } from "../../../src/modules/chat/services/chat.service.js";
import { getGeminiReply } from "../../../src/modules/chat/client/geminiClient.js";
import { getOpenRouterReply } from "../../../src/modules/chat/client/openRouterClient.js";
import { findFaqReply } from "../../../src/modules/chat/services/faq.service.js";
import { getChatWalletContext } from "../../../src/modules/wallet/services/chat-wallet-context.service.js";
import { getChatTransactionContext } from "../../../src/modules/wallet/services/chat-transaction-context.service.js";
import { ChatProviderError } from "../../../src/modules/chat/errors/ChatProviderError.js";
import { HttpClientError } from "../../../src/errors/HttpClientError.js";

vi.mock("../../../src/modules/chat/client/geminiClient.js", () => ({
    getGeminiReply: vi.fn()
}));

vi.mock("../../../src/modules/chat/client/openRouterClient.js", () => ({
    getOpenRouterReply: vi.fn()
}));

vi.mock("../../../src/modules/chat/services/faq.service.js", () => ({
    findFaqReply: vi.fn()
}));

vi.mock("../../../src/modules/wallet/services/chat-wallet-context.service.js", () => ({
    getChatWalletContext: vi.fn()
}));

vi.mock("../../../src/modules/wallet/services/chat-transaction-context.service.js", () => ({
    getChatTransactionContext: vi.fn()
}));

vi.mock("../../../src/utils/logger.js", () => ({
    logger: {
        warn: vi.fn(),
        error: vi.fn()
    }
}));

const geminiMock = vi.mocked(getGeminiReply);
const openRouterMock = vi.mocked(getOpenRouterReply);
const faqMock = vi.mocked(findFaqReply);
const walletContextMock = vi.mocked(getChatWalletContext);
const transactionContextMock = vi.mocked(getChatTransactionContext);

const userId = "550e8400-e29b-41d4-a716-446655440000";

const input = {
    message: "¿Por qué mi compra no aparece en Movimientos?"
};

const walletContext = {
    balances: [
        {
            code: "USD",
            name: "Dólar estadounidense",
            symbol: "$",
            amount: "1000.00"
        }
    ]
};

const transactionContext = [
    {
        type: "buy",
        status: "completed",
        createdAt: "2026-12-12T10:00:00.000Z",
        sourceCurrency: "USD",
        sourceAmount: "100",
        targetCurrency: "EUR",
        targetAmount: "85",
        feeAmount: "1",
        exchangeRate: 0.86
    }
];

describe("Servicio del chatbot", () => {
    afterEach(() => {
        vi.resetAllMocks();
        vi.useRealTimers();
    });

    it("Debe responder una FAQ sin consultar proveedores ni datos personales", async () => {
        faqMock.mockReturnValue(
            "Las monedas disponibles son USD, EUR y ARS."
        );

        const result = await getChatReply(
            { message: "¿Qué monedas puedo utilizar?" },
            userId
        );

        expect(result).toEqual({
            reply: "Las monedas disponibles son USD, EUR y ARS.",
            provider: "faq"
        });

        expect(geminiMock).not.toHaveBeenCalled();
        expect(openRouterMock).not.toHaveBeenCalled();
        expect(walletContextMock).not.toHaveBeenCalled();
        expect(transactionContextMock).not.toHaveBeenCalled();
    });

    it("Debe devolver la respuesta de Gemini si no hay FAQ y responde correctamente", async () => {
        faqMock.mockReturnValue(undefined);

        geminiMock.mockResolvedValue(
            "Podés revisar el estado en la pantalla Movimientos."
        );

        const result = await getChatReply(input, userId);

        expect(result).toEqual({
            reply: "Podés revisar el estado en la pantalla Movimientos.",
            provider: "gemini"
        });

        expect(geminiMock).toHaveBeenCalledTimes(1);
        expect(openRouterMock).not.toHaveBeenCalled();
        expect(walletContextMock).not.toHaveBeenCalled();
    });

    it("Debe consultar el contexto personal y enviarlo a Gemini cuando preguntan por el saldo", async () => {
        faqMock.mockReturnValue(undefined);
        walletContextMock.mockResolvedValue(walletContext);
        transactionContextMock.mockResolvedValue(transactionContext);

        geminiMock.mockResolvedValue(
            "Tu saldo disponible es de 1000 USD."
        );

        const result = await getChatReply(
            { message: "¿Cuánto saldo tengo?" },
            userId
        );

        expect(result.provider).toBe("gemini");

        expect(walletContextMock).toHaveBeenCalledExactlyOnceWith(userId);
        expect(transactionContextMock).toHaveBeenCalledExactlyOnceWith(userId);

        expect(geminiMock).toHaveBeenCalledTimes(1);

        expect(geminiMock.mock.calls[0]?.[1]?.context).toEqual({
            wallet: walletContext,
            transactions: transactionContext
        });
    });

    it("Debe enviar el mismo contexto personal a OpenRouter cuando Gemini falla", async () => {
        faqMock.mockReturnValue(undefined);
        walletContextMock.mockResolvedValue(walletContext);
        transactionContextMock.mockResolvedValue(transactionContext);

        geminiMock.mockRejectedValue(
            new ChatProviderError("Respuesta inválida", "gemini")
        );

        openRouterMock.mockResolvedValue(
            "Tu saldo registrado es de 1000 USD."
        );

        const result = await getChatReply(
            { message: "¿Cuánto saldo tengo?" },
            userId
        );

        expect(result.provider).toBe("openrouter");

        expect(openRouterMock).toHaveBeenCalledTimes(1);

        expect(openRouterMock.mock.calls[0]?.[1]?.context).toEqual({
            wallet: walletContext,
            transactions: transactionContext
        });
    });

    it("Debe reintentar Gemini una vez ante un fallo transitorio", async () => {
        faqMock.mockReturnValue(undefined);

        geminiMock
            .mockRejectedValueOnce(
                new HttpClientError(
                    "Servicio temporalmente no disponible",
                    "HTTP_ERROR",
                    503
                )
            )
            .mockResolvedValueOnce(
                "Consultá los movimientos registrados."
            );

        const result = await getChatReply(input, userId);

        expect(result).toEqual({
            reply: "Consultá los movimientos registrados.",
            provider: "gemini"
        });

        expect(geminiMock).toHaveBeenCalledTimes(2);
        expect(openRouterMock).not.toHaveBeenCalled();
    });

    it.each([401, 429])(
        "No debe reintentar Gemini ante HTTP %s y debe consultar OpenRouter",
        async (status) => {
            faqMock.mockReturnValue(undefined);

            geminiMock.mockRejectedValue(
                new HttpClientError(
                    "Petición rechazada por el proveedor",
                    "HTTP_ERROR",
                    status
                )
            );

            openRouterMock.mockResolvedValue(
                "Revisá la pantalla Movimientos."
            );

            const result = await getChatReply(input, userId);

            expect(result).toEqual({
                reply: "Revisá la pantalla Movimientos.",
                provider: "openrouter"
            });

            expect(geminiMock).toHaveBeenCalledTimes(1);
            expect(openRouterMock).toHaveBeenCalledTimes(1);
        }
    );

    it("Debe devolver CHAT_CONTEXT_UNAVAILABLE si falla la consulta de datos personales", async () => {
        faqMock.mockReturnValue(undefined);

        walletContextMock.mockRejectedValue(
            new Error("Error de base de datos")
        );

        await expect(
            getChatReply(
                { message: "¿Cuánto saldo tengo?" },
                userId
            )
        ).rejects.toMatchObject({
            statusCode: 503,
            code: "CHAT_CONTEXT_UNAVAILABLE"
        });

        expect(geminiMock).not.toHaveBeenCalled();
        expect(openRouterMock).not.toHaveBeenCalled();
    });

    it("Debe devolver CHAT_UNAVAILABLE si fallan ambos proveedores", async () => {
        faqMock.mockReturnValue(undefined);

        geminiMock.mockRejectedValue(
            new ChatProviderError(
                "Respuesta inválida",
                "gemini"
            )
        );

        openRouterMock.mockRejectedValue(
            new ChatProviderError(
                "Respuesta inválida",
                "openrouter"
            )
        );

        await expect(
            getChatReply(input, userId)
        ).rejects.toMatchObject({
            statusCode: 503,
            code: "CHAT_UNAVAILABLE"
        });

        expect(geminiMock).toHaveBeenCalledTimes(1);
        expect(openRouterMock).toHaveBeenCalledTimes(1);
    });

    it("Debe cancelar al agotar el presupuesto global sin iniciar el respaldo", async () => {
        vi.useFakeTimers();
        faqMock.mockReturnValue(undefined);

        geminiMock.mockImplementation(
            (_message, options) =>
                new Promise<string>((_resolve, reject) => {
                    options?.signal?.addEventListener(
                        "abort",
                        () => {
                            reject(
                                new HttpClientError(
                                    "Petición cancelada",
                                    "ABORTED"
                                )
                            );
                        },
                        { once: true }
                    );
                })
        );

        const request = getChatReply(input, userId);

        const assertion = expect(request).rejects.toMatchObject({
            statusCode: 503,
            code: "CHAT_UNAVAILABLE"
        });

        await vi.advanceTimersByTimeAsync(15000);
        await assertion;

        expect(geminiMock).toHaveBeenCalledTimes(1);
        expect(openRouterMock).not.toHaveBeenCalled();
    });
});