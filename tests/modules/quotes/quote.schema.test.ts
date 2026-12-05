import { describe, it, expect } from "vitest"
import {
    quoteRequestSchema
} from "../../../src/modules/quotes/schemas/quote.schema.js"

describe("Validación del pedido de cotización", () => {
    it("Debe aceptar una solicitud válida y normalizar las monedas", () => {
        const result = quoteRequestSchema.parse({
            sourceCurrency: " usd ",
            targetCurrency: "eur",
            amount: "100.00",
            mode: "SEND"
        })

        expect(result).toEqual({
            sourceCurrency: "USD",
            targetCurrency: "EUR",
            amount: "100.00",
            mode: "SEND"
        })
    })

    it("Debe rechazar monedas de origen y destino iguales", () => {
        const result = quoteRequestSchema.safeParse({
            sourceCurrency: "USD",
            targetCurrency: "usd",
            amount: "100.00",
            mode: "SEND"
        })

        expect(result.success).toBe(false)
    })

    it.each(["0.00", "-10.00", "100.001"])(
        "Debe rechazar el importe inválido %s",
        (amount) => {
            const result = quoteRequestSchema.safeParse({
                sourceCurrency: "USD",
                targetCurrency: "EUR",
                amount,
                mode: "SEND"
            })

            expect(result.success).toBe(false)
        }
    )

    it("Debe rechazar RECEIVE mientras no esté implementado", () => {
        const result = quoteRequestSchema.safeParse({
            sourceCurrency: "USD",
            targetCurrency: "EUR",
            amount: "100.00",
            mode: "RECEIVE"
        })

        expect(result.success).toBe(false)
    })
})