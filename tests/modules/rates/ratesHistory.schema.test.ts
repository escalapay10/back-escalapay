import {
    describe,
    it,
    expect,
    vi,
    beforeEach,
    afterEach
} from "vitest"
import {
    ratesHistoryQuerySchema
} from "../../../src/modules/rates/schemas/ratesHistory.schema.js"

describe("Validación de consultas históricas de tasas", () => {
    beforeEach(() => {
        vi.useFakeTimers()
        vi.setSystemTime(new Date("2026-12-05T12:00:00.000Z"))
    })

    afterEach(() => {
        vi.useRealTimers()
    })

    it("Debe aceptar una consulta válida y normalizar las monedas", () => {
        const result = ratesHistoryQuerySchema.parse({
            from: " usd ",
            to: "eur",
            startDate: "2026-11-01",
            endDate: "2026-11-30"
        })

        expect(result).toEqual({
            from: "USD",
            to: "EUR",
            startDate: "2026-11-01",
            endDate: "2026-11-30"
        })
    })

    it("Debe permitir consultar desde hace exactamente un año hasta hoy", () => {
        const result = ratesHistoryQuerySchema.safeParse({
            from: "USD",
            to: "EUR",
            startDate: "2025-12-05",
            endDate: "2026-12-05"
        })

        expect(result.success).toBe(true)
    })

    it("Debe rechazar fechas anteriores al límite de un año", () => {
        const result = ratesHistoryQuerySchema.safeParse({
            from: "USD",
            to: "EUR",
            startDate: "2025-12-04",
            endDate: "2026-11-30"
        })

        expect(result.success).toBe(false)
    })

    it("Debe rechazar fechas futuras", () => {
        const result = ratesHistoryQuerySchema.safeParse({
            from: "USD",
            to: "EUR",
            startDate: "2026-11-01",
            endDate: "2026-12-06"
        })

        expect(result.success).toBe(false)
    })

    it("Debe rechazar una fecha de inicio posterior a la fecha final", () => {
        const result = ratesHistoryQuerySchema.safeParse({
            from: "USD",
            to: "EUR",
            startDate: "2026-11-30",
            endDate: "2026-11-01"
        })

        expect(result.success).toBe(false)
    })

    it("Debe rechazar monedas de origen y destino iguales", () => {
        const result = ratesHistoryQuerySchema.safeParse({
            from: "USD",
            to: "usd",
            startDate: "2026-11-01",
            endDate: "2026-11-30"
        })

        expect(result.success).toBe(false)
    })

    it("Debe utilizar el veintiocho de febrero como límite al retroceder desde un día bisiesto", () => {
        vi.setSystemTime(new Date("2024-02-29T12:00:00.000Z"))

        const result = ratesHistoryQuerySchema.safeParse({
            from: "USD",
            to: "EUR",
            startDate: "2023-02-28",
            endDate: "2024-02-29"
        })

        expect(result.success).toBe(true)
    })
})