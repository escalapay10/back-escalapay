export class QuoteAmountError extends Error {
    public readonly code = "QUOTE_AMOUNT_OUT_OF_RANGE"

    constructor() {
        super(
            "El importe recibido debe ser mayor que cero y estar dentro del límite permitido"
        )
        this.name = "QuoteAmountError"
    }
}
