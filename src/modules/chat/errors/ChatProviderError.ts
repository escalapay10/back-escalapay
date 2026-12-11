import type { ChatProvider } from "../types/chat.types.js"

export class ChatProviderError extends Error {
    constructor(
        message: string,
        public readonly provider: Exclude<ChatProvider, "faq">
    ) {
        super(message)
        this.name = "ChatProviderError"
    }
}