import { describe, it, expect, vi, afterEach } from "vitest"
import { ZodError } from "zod"
import { getFrankfurterRates, getFrankfurterHistory } from "../../../src/modules/rates/client/frankfurterClient.js"
import { httpGet } from "../../../src/utils/httpClient.js"

vi.mock("../../../src/utils/httpClient.js", () => ({
    httpGet: vi.fn()
}))

const httpGetMock = vi.mocked(httpGet)

describe("Cliente de Frankfurter", () => {
    afterEach(() => {
        vi.resetAllMocks()
    })

    it("Debe consultar las monedas solicitadas y devolver las tasas normalizadas", async () => {
        httpGetMock.mockResolvedValue([
            {
                date: "2026-11-25",
                base: "EUR",
                quote: "USD",
                rate: 1.09
            }
        ])

        const result = await getFrankfurterRates(" eur ", ["usd"])

        expect(httpGetMock).toHaveBeenCalledWith(
            "https://api.frankfurter.dev/v2/rates?base=EUR&quotes=USD"
        )

        expect(result).toEqual([
            {
                base: "EUR",
                quote: "USD",
                rate: 1.09,
                date: "2026-11-25",
                provider: "frankfurter"
            }
        ])
    })

    it("Debe rechazar la moneda base como destino sin consultar al proveedor", async () => {
        await expect(
            getFrankfurterRates("EUR", ["USD", "eur"])
        ).rejects.toBeInstanceOf(ZodError)

        expect(httpGetMock).not.toHaveBeenCalled()
    })

    it("Debe rechazar una respuesta con una tasa inválida", async () => {
        httpGetMock.mockResolvedValue([
            {
                date: "2026-11-25",
                base: "EUR",
                quote: "USD",
                rate: -1
            }
        ])

        await expect(
            getFrankfurterRates("EUR", ["USD"])
        ).rejects.toBeInstanceOf(ZodError)
    })

    it("Debe rechazar una respuesta que no incluya todas las monedas solicitadas", async () => {
        httpGetMock.mockResolvedValue([
            {
                date: "2026-11-25",
                base: "EUR",
                quote: "USD",
                rate: 1.09
            }
        ])

        await expect(
            getFrankfurterRates("EUR", ["USD", "ARS"])
        ).rejects.toBeInstanceOf(ZodError)
    })

    it("Debe consultar el período y devolver las tasas históricas ordenadas por fecha", async () => {
        httpGetMock.mockResolvedValue([
            {
                date: "2026-11-26",
                base: "USD",
                quote: "EUR",
                rate: 0.93
            },
            {
                date: "2026-11-25",
                base: "USD",
                quote: "EUR",
                rate: 0.92
            }
        ])

        const result = await getFrankfurterHistory(
            " usd ",
            "eur",
            "2026-11-24",
            "2026-11-30"
        )

        expect(httpGetMock).toHaveBeenCalledWith(
            "https://api.frankfurter.dev/v2/rates?base=USD&quotes=EUR&from=2026-11-24&to=2026-11-30"
        )

        expect(result).toEqual([
            {
                base: "USD",
                quote: "EUR",
                rate: 0.92,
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
    })

    it("Debe rechazar datos históricos de una moneda distinta de la solicitada", async () => {
        httpGetMock.mockResolvedValue([
            {
                date: "2026-11-25",
                base: "USD",
                quote: "GBP",
                rate: 0.80
            }
        ])

        await expect(
            getFrankfurterHistory(
                "USD",
                "EUR",
                "2026-11-24",
                "2026-11-30"
            )
        ).rejects.toBeInstanceOf(ZodError)
    })

    it("Debe rechazar datos históricos fuera del período solicitado", async () => {
        httpGetMock.mockResolvedValue([
            {
                date: "2026-10-31",
                base: "USD",
                quote: "EUR",
                rate: 0.92
            }
        ])

        await expect(
            getFrankfurterHistory(
                "USD",
                "EUR",
                "2026-11-24",
                "2026-11-30"
            )
        ).rejects.toBeInstanceOf(ZodError)
    })

    it("Debe devolver una lista vacía si el proveedor no tiene datos del período", async () => {
        httpGetMock.mockResolvedValue([])

        const result = await getFrankfurterHistory(
            "USD",
            "EUR",
            "2026-11-24",
            "2026-11-30"
        )

        expect(result).toEqual([])
    })
})
