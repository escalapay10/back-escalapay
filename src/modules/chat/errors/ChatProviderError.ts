import type { ChatProvider } from "../types/chat.types.js"
import { HttpClientError } from "../../../errors/HttpClientError.js"

export class ChatProviderError extends Error {
    constructor(
        message: string,
        public readonly provider: Exclude<ChatProvider, "faq">
    ) {
        super(message)
        this.name = "ChatProviderError"
    }
}

export function isProviderError(
    error: unknown
): error is HttpClientError | ChatProviderError {
    return (
        error instanceof HttpClientError ||
        error instanceof ChatProviderError
    )
}