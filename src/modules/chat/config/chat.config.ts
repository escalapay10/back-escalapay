import { z } from "zod"

const providerConfigSchema = z.object({
    apiKey: z.string().trim().min(1),
    model: z.string().trim().min(1)
})

const openRouterConfigSchema = providerConfigSchema.extend({
    model: z.string()
        .trim()
        .min(1)
        .endsWith(
            ":free",
            "El modelo de OpenRouter debe ser una variante gratuita"
        )
})

export function getChatConfig() {
    const gemini = providerConfigSchema.safeParse({
        apiKey: process.env.GEMINI_API_KEY,
        model: process.env.GEMINI_MODEL
    })

    const openrouter = openRouterConfigSchema.safeParse({
        apiKey: process.env.OPENROUTER_API_KEY,
        model: process.env.OPENROUTER_MODEL
    })

    return {
        gemini: gemini.success ? gemini.data : null,
        openrouter: openrouter.success ? openrouter.data : null,
        providerTimeoutMs: 4000,
        geminiMaxRetries: 1,
        geminiRetryDelayMs: 1000,
        totalTimeoutMs: 15000
    }
}