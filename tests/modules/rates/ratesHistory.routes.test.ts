import {
    describe,
    it,
    expect,
    vi,
    beforeEach,
    afterEach
} from "vitest"
import express from "express"
import request from "supertest"
import jwt from "jsonwebtoken"
import ratesRoutes from "../../../src/modules/rates/routes/rates.routes.js"
import {
    getFxHistory
} from "../../../src/modules/rates/services/fxHistory.service.js"
import {
    FxHistoryError
} from "../../../src/modules/rates/errors/FxHistoryError.js"
import type {
    FxHistoryResponse
} from "../../../src/modules/rates/types/fx.types.js"

vi.mock("../../../src/modules/rates/services/fxHistory.service.js", () => ({
    getFxHistory: vi.fn()
}))

const historyMock = vi.mocked(getFxHistory)

const testSecret = "history-test-secret"
let token: string

const validQuery = {
    from: "USD",
    to: "EUR",
    startDate: "2026-11-23",
    endDate: "2026-11-26"
}

const history: FxHistoryResponse = {
    ...validQuery,
    provider: "frankfurter",
    points: [
        { date: "2026-11-23", rate: 0.92 },
        { date: "2026-11-24", rate: 0.90 },
        { date: "2026-11-25", rate: 0.95 },
        { date: "2026-11-26", rate: 0.93 }
    ],
    summary: {
        initialRate: 0.92,
        finalRate: 0.93,
        minRate: 0.90,
        maxRate: 0.95,
        variationPercentage: 1.09
    }
}

const app = express()
app.use("/api/rates", ratesRoutes)

describe("Endpoint de historial de tasas", () => {
    beforeEach(() => {
        vi.stubEnv("JWT_SECRET", testSecret)

        vi.useFakeTimers({ toFake: ["Date"] })
        vi.setSystemTime(new Date("2026-12-05T12:00:00.000Z"))

        token = jwt.sign(
            { sub: "550e8400-e29b-41d4-a716-446655440000" },
            testSecret,
            { expiresIn: "1h" }
        )
    })

    afterEach(() => {
        vi.resetAllMocks()
        vi.unstubAllEnvs()
        vi.useRealTimers()
    })

    it("Debe devolver los puntos y el resumen para una consulta autenticada", async () => {
        historyMock.mockResolvedValue(history)

        const response = await request(app)
            .get("/api/rates/history")
            .set("Authorization", `Bearer ${token}`)
            .query(validQuery)

        expect(response.status).toBe(200)
        expect(response.body).toEqual(history)

        expect(historyMock).toHaveBeenCalledExactlyOnceWith(validQuery)
    })

    it("Debe rechazar fechas fuera del último año sin consultar el servicio", async () => {
        const response = await request(app)
            .get("/api/rates/history")
            .set("Authorization", `Bearer ${token}`)
            .query({
                ...validQuery,
                startDate: "2025-12-04"
            })

        expect(response.status).toBe(400)

        expect(response.body).toEqual({
            message: expect.any(String),
            code: "VALIDATION_ERROR"
        })

        expect(historyMock).not.toHaveBeenCalled()
    })

    it("Debe responder con un error controlado cuando el historial no está disponible", async () => {
        historyMock.mockRejectedValue(new FxHistoryError())

        const response = await request(app)
            .get("/api/rates/history")
            .set("Authorization", `Bearer ${token}`)
            .query(validQuery)

        expect(response.status).toBe(503)

        expect(response.body).toEqual({
            message: expect.any(String),
            code: "FX_HISTORY_UNAVAILABLE"
        })
    })

    it("Debe rechazar solicitudes sin token antes de consultar el servicio", async () => {
        const response = await request(app)
            .get("/api/rates/history")
            .query(validQuery)

        expect(response.status).toBe(401)
        expect(historyMock).not.toHaveBeenCalled()
    })
})