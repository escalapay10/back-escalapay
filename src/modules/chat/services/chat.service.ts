import { setTimeout as delay } from "node:timers/promises"
import { HttpClientError } from "../../../errors/HttpClientError.js"
import { AppError } from "../../../middleware/errorHandler.js"
import { logger } from "../../../utils/logger.js"
import { getGeminiReply } from "../client/geminiClient.js"
import { getOpenRouterReply } from "../client/openRouterClient.js"
import { getChatConfig } from "../config/chat.config.js"
import { isProviderError } from "../errors/ChatProviderError.js"
import { chatRequestSchema } from "../schemas/chat.schema.js"
import type {
    ChatClientOptions,
    ChatResponse
} from "../types/chat.types.js"
import { findFaqReply } from "./faq.service.js"

const RETRYABLE_HTTP_STATUSES = [408, 500, 502, 503, 504]

function canRetryGemini(error: unknown): boolean {
    if (!(error instanceof HttpClientError)) {
        return false
    }

    if (error.code === "NETWORK_ERROR" || error.code === "TIMEOUT") {
        return true
    }

    return (
        error.code === "HTTP_ERROR" &&
        RETRYABLE_HTTP_STATUSES.includes(error.status ?? 0)
    )
}

export async function getChatReply(
    input: unknown
): Promise<ChatResponse> {
    const { message } = chatRequestSchema.parse(input)

    const faqReply = findFaqReply(message)

    if (faqReply !== undefined) {
        return {
            reply: faqReply,
            provider: "faq"
        }
    }

    const config = getChatConfig()

    const controller = new AbortController()
    const deadline = Date.now() + config.totalTimeoutMs

    const totalTimeout = setTimeout(() => {
        controller.abort()
    }, config.totalTimeoutMs)

    const getRequestOptions = (): ChatClientOptions | undefined => {
        const remainingTime = deadline - Date.now()

        if (controller.signal.aborted || remainingTime <= 0) {
            return undefined
        }

        return {
            timeoutMs: Math.min(
                config.providerTimeoutMs,
                remainingTime
            ),
            signal: controller.signal
        }
    }

    try {
        for (
            let attempt = 0;
            attempt <= config.geminiMaxRetries;
            attempt++
        ) {
            const options = getRequestOptions()

            if (!options) {
                break
            }

            try {
                const reply = await getGeminiReply(message, options)

                if (
                    controller.signal.aborted ||
                    Date.now() >= deadline
                ) {
                    break
                }

                return {
                    reply,
                    provider: "gemini"
                }
            } catch (error) {
                if (!isProviderError(error)) {
                    throw error
                }

                logger.warn("Falló un intento de Gemini", {
                    provider: "gemini",
                    attempt: attempt + 1,
                    errorType: error.name,
                    httpStatus: error instanceof HttpClientError
                        ? error.status
                        : undefined
                })

                const retriesExhausted =
                    attempt >= config.geminiMaxRetries

                if (
                    retriesExhausted ||
                    !canRetryGemini(error) ||
                    controller.signal.aborted
                ) {
                    break
                }

                if (
                    Date.now() + config.geminiRetryDelayMs >=
                    deadline
                ) {
                    break
                }

                try {
                    await delay(
                        config.geminiRetryDelayMs,
                        undefined,
                        { signal: controller.signal }
                    )
                } catch (delayError) {
                    if (
                        controller.signal.aborted &&
                        delayError instanceof Error &&
                        delayError.name === "AbortError"
                    ) {
                        break
                    }

                    throw delayError
                }
            }
        }

        const options = getRequestOptions()

        if (options) {
            try {
                const reply = await getOpenRouterReply(
                    message,
                    options
                )

                if (
                    !controller.signal.aborted &&
                    Date.now() < deadline
                ) {
                    return {
                        reply,
                        provider: "openrouter"
                    }
                }
            } catch (error) {
                if (!isProviderError(error)) {
                    throw error
                }

                logger.warn("Falló el proveedor de respaldo del chat", {
                    provider: "openrouter",
                    errorType: error.name,
                    httpStatus: error instanceof HttpClientError
                        ? error.status
                        : undefined
                })
            }
        }
    } finally {
        clearTimeout(totalTimeout)
    }

    throw new AppError(
        503,
        "El asistente no está disponible en este momento",
        "CHAT_UNAVAILABLE"
    )
}