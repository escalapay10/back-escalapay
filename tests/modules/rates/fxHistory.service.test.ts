import {
    describe,
    it,
    expect,
    vi,
    beforeEach,
    afterEach
} from "vitest"
import { ZodError } from "zod"
import {
    getFxHistory
} from "../../../src/modules/rates/services/fxHistory.service.js"
import {
    getFrankfurterHistory
} from "../../../src/modules/rates/client/frankfurterClient.js"
import {
    HttpClientError
} from "../../../src/errors/HttpClientError.js"
import {
    FxHistoryError
} from "../../../src/modules/rates/errors/FxHistoryError.js"

vi.mock(
    "../../../src/modules/rates/client/frankfurterClient.js",
    () => ({
        getFrankfurterHistory: vi.fn()
    })
)

const historyMock = vi.mocked(getFrankfurterHistory)

const validQuery = {
    from: "USD",
    to: "EUR",
    startDate: "2026-11-23",
    endDate: "2026-11-26"
}

describe("Servicio de historial de tasas", () => {
    beforeEach(() => {
        vi.useFakeTimers()
        vi.setSystemTime(new Date("2026-12-05T12:00:00.000Z"))
    })

    afterEach(() => {
        vi.resetAllMocks()
        vi.useRealTimers()
    })

    it("Debe conservar todos los puntos y calcular el resumen del período", async () => {
        historyMock.mockResolvedValue([
            {
                base: "USD",
                quote: "EUR",
                rate: 0.92,
                date: "2026-11-23",
                provider: "frankfurter"
            },
            {
                base: "USD",
                quote: "EUR",
                rate: 0.90,
                date: "2026-11-24",
                provider: "frankfurter"
            },
            {
                base: "USD",
                quote: "EUR",
                rate: 0.95,
                date: "2026-11-25",
                provider: "frankfurter"
            },
            {
                base: "USD",
                quote: "EUR",
                rate: 0.93,
                date: "2026-11-26",
                provider: "frankfurter"
            }
        ])

        const result = await getFxHistory(validQuery)

        expect(historyMock).toHaveBeenCalledExactlyOnceWith(
            "USD",
            "EUR",
            "2026-11-23",
            "2026-11-26"
        )

        expect(result).toEqual({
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
        })
    })

    it("Debe devolver puntos vacíos y resumen nulo cuando no hay datos", async () => {
        historyMock.mockResolvedValue([])

        const result = await getFxHistory(validQuery)

        expect(result.points).toEqual([])
        expect(result.summary).toBeNull()
    })

    it("Debe devolver variación cero cuando solo existe un punto", async () => {
        historyMock.mockResolvedValue([
            {
                base: "USD",
                quote: "EUR",
                rate: 0.92,
                date: "2026-11-23",
                provider: "frankfurter"
            }
        ])

        const result = await getFxHistory(validQuery)

        expect(result.summary).toEqual({
            initialRate: 0.92,
            finalRate: 0.92,
            minRate: 0.92,
            maxRate: 0.92,
            variationPercentage: 0
        })
    })

    it("Debe convertir un fallo del proveedor en un error del historial", async () => {
        historyMock.mockRejectedValue(
            new HttpClientError(
                "Se agotó el tiempo de espera",
                "TIMEOUT"
            )
        )

        await expect(
            getFxHistory(validQuery)
        ).rejects.toBeInstanceOf(FxHistoryError)
    })

    it("Debe rechazar una consulta inválida sin contactar al proveedor", async () => {
        await expect(
            getFxHistory({
                ...validQuery,
                to: "USD"
            })
        ).rejects.toBeInstanceOf(ZodError)

        expect(historyMock).not.toHaveBeenCalled()
    })
})