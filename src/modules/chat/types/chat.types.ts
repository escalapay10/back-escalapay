import type { z } from "zod"
import type { chatRequestSchema } from "../schemas/chat.schema.js"

export type ChatRequest = z.infer<typeof chatRequestSchema>

export type ChatProvider = "gemini" | "openrouter" | "faq"

export interface ChatResponse {
    reply: string
    provider: ChatProvider
}

export type ChatRateLimitResult = { allowed: boolean }

export interface ChatFaq {
    question: string
    aliases: string[]
    reply: string
}

export interface ChatClientOptions {
    timeoutMs?: number
    signal?: AbortSignal
}