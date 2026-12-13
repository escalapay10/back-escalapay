import { httpPost } from "../../../utils/httpClient.js"
import { getChatConfig } from "../config/chat.config.js"
import { ChatProviderError } from "../errors/ChatProviderError.js"
import { buildChatSystemPrompt } from "../prompts/chatSystemPrompt.js"
import { geminiResponseSchema } from "../schemas/chat.schema.js"
import type { ChatClientOptions } from "../types/chat.types.js"

export async function getGeminiReply(
    message: string,
    options: ChatClientOptions = {}
): Promise<string> {
    const config = getChatConfig()
    const provider = config.gemini

    if (!provider) {
        throw new ChatProviderError(
            "Gemini no está configurado correctamente",
            "gemini"
        )
    }

    const url =
        "https://generativelanguage.googleapis.com/v1beta/models/" +
        encodeURIComponent(provider.model) +
        ":generateContent"

    const response = await httpPost(
        url,
        {
            systemInstruction: {
                parts: [
                    {
                        text: buildChatSystemPrompt(options.context)
                    }
                ]
            },
            contents: [
                {
                    role: "user",
                    parts: [
                        {
                            text: message
                        }
                    ]
                }
            ],
            generationConfig: {
                maxOutputTokens: 256
            }
        },
        {
            timeoutMs: options.timeoutMs ?? config.providerTimeoutMs,
            headers: {
                "x-goog-api-key": provider.apiKey
            },
            ...(options.signal ? { signal: options.signal } : {})
        }
    )

    const validation = geminiResponseSchema.safeParse(response)

    if (!validation.success) {
        throw new ChatProviderError(
            "Gemini devolvió una respuesta inválida o incompleta",
            "gemini"
        )
    }

    const candidate = validation.data.candidates[0]

    if (!candidate) {
        throw new ChatProviderError(
            "Gemini no devolvió una respuesta",
            "gemini"
        )
    }

    const reply = candidate.content.parts
        .filter((part) => part.thought !== true)
        .map((part) => part.text ?? "")
        .join("")
        .trim()

    if (!reply) {
        throw new ChatProviderError(
            "Gemini no devolvió texto utilizable",
            "gemini"
        )
    }

    return reply
}