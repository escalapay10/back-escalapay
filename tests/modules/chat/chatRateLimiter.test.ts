import { describe, it, expect, vi, beforeEach, afterEach } from "vitest"
import { chatRateLimiter } from "../../../src/modules/chat/utils/chatRateLimiter.js"

describe("Límite de solicitudes del chat", () => {
    beforeEach(() => {
        vi.useFakeTimers()
        vi.setSystemTime(new Date("2026-12-05T12:00:00.000Z"))
    })

    afterEach(() => {
        chatRateLimiter.clear()
        vi.useRealTimers()
    })

    it("Debe permitir cinco solicitudes y rechazar la sexta", () => {
        for (let request = 0; request < 5; request++) {
            expect(
                chatRateLimiter.consume("usuario-a")
            ).toEqual({ allowed: true })
        }

        expect(
            chatRateLimiter.consume("usuario-a")
        ).toEqual({ allowed: false })
    })

    it("Debe mantener un contador independiente para cada usuario", () => {
        for (let request = 0; request < 5; request++) {
            chatRateLimiter.consume("usuario-a")
        }

        expect(
            chatRateLimiter.consume("usuario-b")
        ).toEqual({ allowed: true })

        expect(
            chatRateLimiter.consume("usuario-a")
        ).toEqual({ allowed: false })
    })

    it("Debe liberar únicamente las solicitudes que cumplieron sesenta segundos", () => {
        chatRateLimiter.consume("usuario-a")

        vi.advanceTimersByTime(30000)

        for (let request = 0; request < 4; request++) {
            chatRateLimiter.consume("usuario-a")
        }

        vi.advanceTimersByTime(30000)

        expect(
            chatRateLimiter.consume("usuario-a")
        ).toEqual({ allowed: true })

        expect(
            chatRateLimiter.consume("usuario-a")
        ).toEqual({ allowed: false })
    })
})