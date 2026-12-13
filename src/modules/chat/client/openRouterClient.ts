import { httpPost } from "../../../utils/httpClient.js"
import { getChatConfig } from "../config/chat.config.js"
import { ChatProviderError } from "../errors/ChatProviderError.js"
import { buildChatSystemPrompt } from "../prompts/chatSystemPrompt.js"
import { openRouterResponseSchema } from "../schemas/chat.schema.js"
import type { ChatClientOptions } from "../types/chat.types.js"

export async function getOpenRouterReply(
    message: string,
    options: ChatClientOptions = {}
): Promise<string> {
    const config = getChatConfig()
    const provider = config.openrouter

    if (!provider) {
        throw new ChatProviderError(
            "OpenRouter no está configurado correctamente",
            "openrouter"
        )
    }

    const response = await httpPost(
        "https://openrouter.ai/api/v1/chat/completions",
        {
            model: provider.model,
            messages: [
                {
                    role: "system",
                    content: buildChatSystemPrompt(options.context)
                },
                {
                    role: "user",
                    content: message
                }
            ],
            max_tokens: 256,
            reasoning: {
                enabled: false
            }
        },
        {
            timeoutMs: options.timeoutMs ?? config.providerTimeoutMs,
            headers: {
                Authorization: `Bearer ${provider.apiKey}`
            },
            ...(options.signal ? { signal: options.signal } : {})
        }
    )

    const validation = openRouterResponseSchema.safeParse(response)

    if (!validation.success) {
        throw new ChatProviderError(
            "OpenRouter devolvió una respuesta inválida o incompleta",
            "openrouter"
        )
    }

    const choice = validation.data.choices[0]

    if (!choice) {
        throw new ChatProviderError(
            "OpenRouter no devolvió una respuesta",
            "openrouter"
        )
    }

    return choice.message.content
}