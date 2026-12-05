import { Decimal } from "decimal.js"
import type { QuoteAmounts } from "../../../types/quote.types.js"

const QuoteDecimal = Decimal.clone({
    precision: 40,
    rounding: Decimal.ROUND_HALF_UP
})

export function calculateQuoteAmounts(
    sourceAmount: string,
    exchangeRate: number,
    feePercentage: number
): QuoteAmounts {
    const amount = new QuoteDecimal(sourceAmount)
    const rate = new QuoteDecimal(exchangeRate)
    const percentage = new QuoteDecimal(feePercentage)

    if (
        !amount.isFinite() ||
        amount.lte(0) ||
        amount.decimalPlaces() > 2
    ) {
        throw new Error(
            "El importe debe ser positivo y tener como máximo dos decimales"
        )
    }

    if (!rate.isFinite() || rate.lte(0)) {
        throw new Error("La tasa de cambio debe ser positiva y finita")
    }

    if (
        !percentage.isFinite() ||
        percentage.lt(0) ||
        percentage.gte(100)
    ) {
        throw new Error(
            "El porcentaje de comisión debe ser mayor o igual a cero y menor que cien"
        )
    }

    const feeAmount = amount
        .mul(percentage)
        .div(100)
        .toDecimalPlaces(2)

    const amountToConvert = amount.minus(feeAmount)

    const targetAmount = amountToConvert
        .mul(rate)
        .toDecimalPlaces(2)

    return {
        sourceAmount: amount.toFixed(2),
        feeAmount: feeAmount.toFixed(2),
        amountToConvert: amountToConvert.toFixed(2),
        targetAmount: targetAmount.toFixed(2)
    }
}