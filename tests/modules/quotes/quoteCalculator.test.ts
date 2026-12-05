import { describe, it, expect } from "vitest"
import {
    calculateQuoteAmounts
} from "../../../src/modules/quotes/services/quoteCalculator.js"

describe("Cálculo de cotizaciones", () => {
    it("Debe descontar la comisión del importe y convertir el restante", () => {
        const result = calculateQuoteAmounts("100.00", 0.92, 1)

        expect(result).toEqual({
            sourceAmount: "100.00",
            feeAmount: "1.00",
            amountToConvert: "99.00",
            targetAmount: "91.08"
        })
    })

    it("Debe conservar los decimales de la tasa al calcular la conversión", () => {
        const result = calculateQuoteAmounts("100.00", 0.923456, 1)

        expect(result.targetAmount).toBe("91.42")
    })

    it("Debe redondear la comisión antes de descontarla del importe", () => {
        const result = calculateQuoteAmounts("1.50", 1, 1)

        expect(result).toEqual({
            sourceAmount: "1.50",
            feeAmount: "0.02",
            amountToConvert: "1.48",
            targetAmount: "1.48"
        })
    })

    it("Debe redondear hacia arriba cuando el importe recibido queda exactamente a mitad", () => {
        const result = calculateQuoteAmounts("100.00", 0.135, 1)

        expect(result.targetAmount).toBe("13.37")
    })

    it("Debe rechazar un importe con más de dos decimales", () => {
        expect(() =>
            calculateQuoteAmounts("100.001", 0.92, 1)
        ).toThrow(
            "El importe debe ser positivo y tener como máximo dos decimales"
        )
    })

    it("Debe rechazar una tasa igual a cero", () => {
        expect(() =>
            calculateQuoteAmounts("100.00", 0, 1)
        ).toThrow("La tasa de cambio debe ser positiva y finita")
    })

    it("Debe rechazar una comisión del cien por ciento", () => {
        expect(() =>
            calculateQuoteAmounts("100.00", 0.92, 100)
        ).toThrow(
            "El porcentaje de comisión debe ser mayor o igual a cero y menor que cien"
        )
    })
})