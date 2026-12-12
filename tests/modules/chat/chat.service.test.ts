import { describe, it, expect, vi, afterEach } from "vitest"
import {
    getChatReply
} from "../../../src/modules/chat/services/chat.service.js"
import {
    getGeminiReply
} from "../../../src/modules/chat/client/geminiClient.js"
import {
    getOpenRouterReply
} from "../../../src/modules/chat/client/openRouterClient.js"
import {
    findFaqReply
} from "../../../src/modules/chat/services/faq.service.js"
import {
    ChatProviderError
} from "../../../src/modules/chat/errors/ChatProviderError.js"
import {
    HttpClientError
} from "../../../src/errors/HttpClientError.js"

vi.mock("../../../src/modules/chat/client/geminiClient.js", () => ({
    getGeminiReply: vi.fn()
}))

vi.mock("../../../src/modules/chat/client/openRouterClient.js", () => ({
    getOpenRouterReply: vi.fn()
}))

vi.mock("../../../src/modules/chat/services/faq.service.js", () => ({
    findFaqReply: vi.fn()
}))

vi.mock("../../../src/utils/logger.js", () => ({
    logger: {
        warn: vi.fn()
    }
}))

const geminiMock = vi.mocked(getGeminiReply)
const openRouterMock = vi.mocked(getOpenRouterReply)
const faqMock = vi.mocked(findFaqReply)

const input = {
    message: "¿Por qué mi compra no aparece en Movimientos?"
}

describe("Servicio del chatbot", () => {
    afterEach(() => {
        vi.resetAllMocks()
        vi.useRealTimers()
    })

    it("Debe responder una FAQ sin consultar proveedores", async () => {
        faqMock.mockReturnValue(
            "Las monedas disponibles son USD, EUR y ARS."
        )

        const result = await getChatReply({
            message: "¿Qué monedas puedo utilizar?"
        })

        expect(result).toEqual({
            reply: "Las monedas disponibles son USD, EUR y ARS.",
            provider: "faq"
        })

        expect(geminiMock).not.toHaveBeenCalled()
        expect(openRouterMock).not.toHaveBeenCalled()
    })

    it("Debe devolver la respuesta de Gemini si no hay FAQ y responde correctamente", async () => {
        geminiMock.mockResolvedValue(
            "Podés revisar el estado en la pantalla Movimientos."
        )

        const result = await getChatReply(input)

        expect(result).toEqual({
            reply: "Podés revisar el estado en la pantalla Movimientos.",
            provider: "gemini"
        })

        expect(geminiMock).toHaveBeenCalledTimes(1)
        expect(openRouterMock).not.toHaveBeenCalled()
    })

    it("Debe reintentar Gemini una vez ante un fallo transitorio", async () => {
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
            )

        const result = await getChatReply(input)

        expect(result).toEqual({
            reply: "Consultá los movimientos registrados.",
            provider: "gemini"
        })

        expect(geminiMock).toHaveBeenCalledTimes(2)
        expect(openRouterMock).not.toHaveBeenCalled()
    })

    it.each([401, 429])(
        "No debe reintentar Gemini ante HTTP %s y debe consultar OpenRouter",
        async (status) => {
            geminiMock.mockRejectedValue(
                new HttpClientError(
                    "Petición rechazada por el proveedor",
                    "HTTP_ERROR",
                    status
                )
            )

            openRouterMock.mockResolvedValue(
                "Revisá la pantalla Movimientos."
            )

            const result = await getChatReply(input)

            expect(result).toEqual({
                reply: "Revisá la pantalla Movimientos.",
                provider: "openrouter"
            })

            expect(geminiMock).toHaveBeenCalledTimes(1)
            expect(openRouterMock).toHaveBeenCalledTimes(1)
        }
    )

    it("Debe devolver CHAT_UNAVAILABLE si no hay FAQ y fallan ambos proveedores", async () => {
        geminiMock.mockRejectedValue(
            new ChatProviderError(
                "Respuesta inválida",
                "gemini"
            )
        )

        openRouterMock.mockRejectedValue(
            new ChatProviderError(
                "Respuesta inválida",
                "openrouter"
            )
        )

        await expect(
            getChatReply(input)
        ).rejects.toMatchObject({
            statusCode: 503,
            code: "CHAT_UNAVAILABLE"
        })

        expect(faqMock).toHaveBeenCalledTimes(1)
        expect(geminiMock).toHaveBeenCalledTimes(1)
        expect(openRouterMock).toHaveBeenCalledTimes(1)
    })

    it("Debe cancelar al agotar el presupuesto global sin iniciar el respaldo", async () => {
        vi.useFakeTimers()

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
                            )
                        },
                        { once: true }
                    )
                })
        )

        const request = getChatReply(input)

        const assertion = expect(request).rejects.toMatchObject({
            statusCode: 503,
            code: "CHAT_UNAVAILABLE"
        })

        await vi.advanceTimersByTimeAsync(15000)
        await assertion

        expect(geminiMock).toHaveBeenCalledTimes(1)
        expect(openRouterMock).not.toHaveBeenCalled()
    })
})