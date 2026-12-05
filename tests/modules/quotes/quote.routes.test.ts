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
import quoteRoutes from "../../../src/modules/quotes/routes/quote.routes.js"
import { createQuote } from "../../../src/modules/quotes/services/quote.service.js"
import { FxServiceError } from "../../../src/modules/rates/errors/FxServiceError.js"
import { QuoteAmountError } from "../../../src/modules/quotes/errors/QuoteAmountError.js"
import { QuoteMinimumAmountError } from "../../../src/modules/quotes/errors/QuoteMinimumAmountError.js"
import type { QuoteResponse } from "../../../src/modules/quotes/types/quote.types.js"

vi.mock("../../../src/modules/quotes/services/quote.service.js", () => ({
    createQuote: vi.fn()
}))

const createQuoteMock = vi.mocked(createQuote)

const testSecret = "quotes-test-secret"
const userId = "550e8400-e29b-41d4-a716-446655440000"

const token = jwt.sign(
    { sub: userId },
    testSecret,
    { expiresIn: "1h" }
)

const validRequest = {
    sourceCurrency: "USD",
    targetCurrency: "EUR",
    amount: "100.00",
    mode: "SEND"
}

const savedQuote: QuoteResponse = {
    quoteId: "550e8400-e29b-41d4-a716-446655440001",
    mode: "SEND",
    sourceCurrency: "USD",
    targetCurrency: "EUR",
    sourceAmount: "100.00",
    feePercentage: 1,
    feeAmount: "1.00",
    amountToConvert: "99.00",
    exchangeRate: 0.92,
    targetAmount: "91.08",
    provider: "frankfurter",
    createdAt: "2026-11-26T16:30:00.000Z",
    expiresAt: "2026-11-26T16:31:00.000Z"
}

const app = express()
app.use(express.json())
app.use("/api/quotes", quoteRoutes)

describe("Endpoint de cotizaciones", () => {
    beforeEach(() => {
        vi.stubEnv("JWT_SECRET", testSecret)
    })

    afterEach(() => {
        vi.resetAllMocks()
        vi.unstubAllEnvs()
    })

    it("Debe crear una cotización para el usuario autenticado y devolver su identificador", async () => {
        createQuoteMock.mockResolvedValue(savedQuote)

        const response = await request(app)
            .post("/api/quotes")
            .set("Authorization", `Bearer ${token}`)
            .send(validRequest)

        expect(response.status).toBe(201)
        expect(response.body).toEqual(savedQuote)

        expect(createQuoteMock).toHaveBeenCalledExactlyOnceWith(
            userId,
            validRequest
        )
    })

    it("Debe devolver SAME_CURRENCY si las monedas son iguales", async () => {
        const response = await request(app)
            .post("/api/quotes")
            .set("Authorization", `Bearer ${token}`)
            .send({
                ...validRequest,
                targetCurrency: "USD"
            })

        expect(response.status).toBe(400)
        expect(response.body.code).toBe("SAME_CURRENCY")
        expect(createQuoteMock).not.toHaveBeenCalled()
    })

    it("Debe devolver QUOTE_AMOUNT_OUT_OF_RANGE si el importe es inválido", async () => {
        const response = await request(app)
            .post("/api/quotes")
            .set("Authorization", `Bearer ${token}`)
            .send({
                ...validRequest,
                amount: "0.00"
            })

        expect(response.status).toBe(400)
        expect(response.body.code).toBe("QUOTE_AMOUNT_OUT_OF_RANGE")
        expect(createQuoteMock).not.toHaveBeenCalled()
    })

    it("Debe devolver VALIDATION_ERROR si falta el importe", async () => {
        const response = await request(app)
            .post("/api/quotes")
            .set("Authorization", `Bearer ${token}`)
            .send({
                sourceCurrency: "USD",
                targetCurrency: "EUR",
                mode: "SEND"
            })

        expect(response.status).toBe(400)
        expect(response.body.code).toBe("VALIDATION_ERROR")
        expect(createQuoteMock).not.toHaveBeenCalled()
    })

    it.each([
        {
            error: new QuoteMinimumAmountError("USD", "5.00"),
            status: 400,
            code: "QUOTE_AMOUNT_BELOW_MINIMUM"
        },
        {
            error: new QuoteAmountError(),
            status: 400,
            code: "QUOTE_AMOUNT_OUT_OF_RANGE"
        },
        {
            error: new FxServiceError(),
            status: 503,
            code: "FX_PROVIDERS_UNAVAILABLE"
        }
    ])(
        "Debe responder $status con $code cuando el servicio rechaza la cotización",
        async ({ error, status, code }) => {
            createQuoteMock.mockRejectedValue(error)

            const response = await request(app)
                .post("/api/quotes")
                .set("Authorization", `Bearer ${token}`)
                .send(validRequest)

            expect(response.status).toBe(status)
            expect(response.body).toEqual({
                message: expect.any(String),
                code
            })
        }
    )

    it("Debe rechazar una solicitud sin token antes de crear la cotización", async () => {
        const response = await request(app)
            .post("/api/quotes")
            .send(validRequest)

        expect(response.status).toBe(401)
        expect(createQuoteMock).not.toHaveBeenCalled()
    })
})
