import { describe, it, expect, vi, beforeEach, afterEach } from "vitest"
import { ZodError } from "zod"
import { prepareQuote, createQuote } from "../../../src/modules/quotes/services/quote.service.js"
import { getFxRates } from "../../../src/modules/rates/services/fx.service.js"
import { FxServiceError } from "../../../src/modules/rates/errors/FxServiceError.js"
import { QuoteAmountError } from "../../../src/modules/quotes/errors/QuoteAmountError.js"
import { saveQuote } from "../../../src/modules/quotes/repositories/quote.repository.js"

vi.mock("../../../src/modules/rates/services/fx.service.js", () => ({
    getFxRates: vi.fn()
}))

vi.mock(
    "../../../src/modules/quotes/repositories/quote.repository.js",
    () => ({
        saveQuote: vi.fn()
    })
)

const getFxRatesMock = vi.mocked(getFxRates)
const saveQuoteMock = vi.mocked(saveQuote)

describe("Servicio de cotizaciones", () => {
    beforeEach(() => {
        vi.stubEnv("QUOTE_FEE_PERCENTAGE", "1")
        vi.stubEnv("QUOTE_TTL_SECONDS", "60")

        vi.stubEnv("QUOTE_MIN_USD", "5.00")
        vi.stubEnv("QUOTE_MIN_EUR", "5.00")
        vi.stubEnv("QUOTE_MIN_ARS", "10000.00")

        vi.useFakeTimers()
        vi.setSystemTime(new Date("2026-11-26T16:30:00.000Z"))
    })

    afterEach(() => {
        vi.resetAllMocks()
        vi.unstubAllEnvs()
        vi.useRealTimers()
    })

    it("Debe preparar los importes y establecer una vigencia de sesenta segundos", async () => {
        getFxRatesMock.mockResolvedValue([
            {
                base: "USD",
                quote: "EUR",
                rate: 0.92,
                date: "2026-11-25",
                provider: "frankfurter"
            }
        ])

        const result = await prepareQuote({
            sourceCurrency: "USD",
            targetCurrency: "EUR",
            amount: "100.00",
            mode: "SEND"
        })

        expect(getFxRatesMock).toHaveBeenCalledWith("USD", ["EUR"])

        expect(result).toEqual({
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
        })
    })

    it("Debe rechazar una solicitud inválida sin consultar las tasas", async () => {
        await expect(
            prepareQuote({
                sourceCurrency: "USD",
                targetCurrency: "USD",
                amount: "100.00",
                mode: "SEND"
            })
        ).rejects.toBeInstanceOf(ZodError)

        expect(getFxRatesMock).not.toHaveBeenCalled()
    })

    it("Debe propagar el error si no se pueden obtener las tasas", async () => {
        const error = new FxServiceError()

        getFxRatesMock.mockRejectedValue(error)

        await expect(
            prepareQuote({
                sourceCurrency: "USD",
                targetCurrency: "EUR",
                amount: "100.00",
                mode: "SEND"
            })
        ).rejects.toBe(error)
    })

    it("Debe rechazar una conversión cuyo importe recibido se redondea a cero", async () => {
        getFxRatesMock.mockResolvedValue([
            {
                base: "ARS",
                quote: "USD",
                rate: 0.0000001,
                date: "2026-11-25",
                provider: "frankfurter"
            }
        ])

        await expect(
            prepareQuote({
                sourceCurrency: "ARS",
                targetCurrency: "USD",
                amount: "10000.00",
                mode: "SEND"
            })
        ).rejects.toBeInstanceOf(QuoteAmountError)
    })

    it.each([
        ["USD", "EUR", "4.99"],
        ["EUR", "USD", "4.99"],
        ["ARS", "USD", "9999.99"]
    ])(
        "Debe rechazar un importe inferior al mínimo de %s sin consultar tasas",
        async (sourceCurrency, targetCurrency, amount) => {
            await expect(
                prepareQuote({
                    sourceCurrency,
                    targetCurrency,
                    amount,
                    mode: "SEND"
                })
            ).rejects.toMatchObject({
                code: "QUOTE_AMOUNT_BELOW_MINIMUM",
                currency: sourceCurrency
            })

            expect(getFxRatesMock).not.toHaveBeenCalled()
        }
    )

    it("Debe aceptar un importe exactamente igual al mínimo", async () => {
        getFxRatesMock.mockResolvedValue([
            {
                base: "USD",
                quote: "EUR",
                rate: 0.92,
                date: "2026-11-25",
                provider: "frankfurter"
            }
        ])

        const result = await prepareQuote({
            sourceCurrency: "USD",
            targetCurrency: "EUR",
            amount: "5.00",
            mode: "SEND"
        })

        expect(result.sourceAmount).toBe("5.00")
        expect(result.feeAmount).toBe("0.05")
        expect(result.amountToConvert).toBe("4.95")
        expect(result.targetAmount).toBe("4.55")
    })

    it("Debe guardar la cotización con su usuario y devolver el identificador", async () => {
        const userId = "550e8400-e29b-41d4-a716-446655440000"
        const quoteId = "550e8400-e29b-41d4-a716-446655440001"

        getFxRatesMock.mockResolvedValue([
            {
                base: "USD",
                quote: "EUR",
                rate: 0.92,
                date: "2026-11-25",
                provider: "frankfurter"
            }
        ])

        saveQuoteMock.mockResolvedValue(quoteId)

        const result = await createQuote(userId, {
            sourceCurrency: "USD",
            targetCurrency: "EUR",
            amount: "100.00",
            mode: "SEND"
        })

        expect(saveQuoteMock).toHaveBeenCalledExactlyOnceWith(
            userId,
            expect.objectContaining({
                sourceCurrency: "USD",
                targetCurrency: "EUR",
                sourceAmount: "100.00",
                feeAmount: "1.00",
                targetAmount: "91.08",
                createdAt: "2026-11-26T16:30:00.000Z",
                expiresAt: "2026-11-26T16:31:00.000Z"
            })
        )

        expect(result.quoteId).toBe(quoteId)
        expect(result.sourceAmount).toBe("100.00")
        expect(result.targetAmount).toBe("91.08")
    })

    it("Debe propagar el error si falla el guardado de la cotización", async () => {
        getFxRatesMock.mockResolvedValue([
            {
                base: "USD",
                quote: "EUR",
                rate: 0.92,
                date: "2026-11-25",
                provider: "frankfurter"
            }
        ])

        const error = new Error("No se pudo guardar la cotización")

        saveQuoteMock.mockRejectedValue(error)

        await expect(
            createQuote("550e8400-e29b-41d4-a716-446655440000", {
                sourceCurrency: "USD",
                targetCurrency: "EUR",
                amount: "100.00",
                mode: "SEND"
            })
        ).rejects.toBe(error)
    })

    it("No debe guardar ni consultar tasas si el pedido es inválido", async () => {
        await expect(
            createQuote("550e8400-e29b-41d4-a716-446655440000", {
                sourceCurrency: "USD",
                targetCurrency: "USD",
                amount: "100.00",
                mode: "SEND"
            })
        ).rejects.toBeInstanceOf(ZodError)

        expect(getFxRatesMock).not.toHaveBeenCalled()
        expect(saveQuoteMock).not.toHaveBeenCalled()
    })
})
