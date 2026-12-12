import type { ChatRateLimitResult } from "../types/chat.types.js"

const MAX_REQUESTS = 5
const WINDOW_MS = 60000

const requests = new Map<string, number[]>()

export const chatRateLimiter = {
    consume(userId: string): ChatRateLimitResult {
        const now = Date.now()
        const cutoff = now - WINDOW_MS

        for (const [id, timestamps] of requests) {
            const hasRecentRequests = timestamps.some(
                (timestamp) => timestamp > cutoff
            )

            if (!hasRecentRequests) {
                requests.delete(id)
            }
        }

        const recentRequests = (requests.get(userId) ?? [])
            .filter((timestamp) => timestamp > cutoff)

        if (recentRequests.length >= MAX_REQUESTS) {
            requests.set(userId, recentRequests)

            return { allowed: false }
        }

        recentRequests.push(now)
        requests.set(userId, recentRequests)

        return { allowed: true }
    },

    clear(): void {
        requests.clear()
    }
}