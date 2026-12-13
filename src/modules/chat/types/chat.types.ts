import type { z } from "zod";
import type { chatRequestSchema } from "../schemas/chat.schema.js";
import type { getChatWalletContext } from "../../wallet/services/chat-wallet-context.service.js";
import type { getChatTransactionContext } from "../../wallet/services/chat-transaction-context.service.js";

export type ChatRequest = z.infer<typeof chatRequestSchema>;

export type ChatProvider = "gemini" | "openrouter" | "faq";

export interface ChatResponse {
    reply: string;
    provider: ChatProvider;
}

export type ChatRateLimitResult = { allowed: boolean };

export interface ChatFaq {
    question: string;
    aliases: string[];
    reply: string;
}

export interface ChatPersonalContext {
    wallet: Awaited<ReturnType<typeof getChatWalletContext>>;
    transactions: Awaited<ReturnType<typeof getChatTransactionContext>>;
}

export interface ChatClientOptions {
    timeoutMs?: number;
    signal?: AbortSignal;
    context?: ChatPersonalContext;
}