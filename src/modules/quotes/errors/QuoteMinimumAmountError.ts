export class QuoteMinimumAmountError extends Error {
    public readonly code = "QUOTE_AMOUNT_BELOW_MINIMUM"

    constructor(
        public readonly currency: string,
        public readonly minimumAmount: string
    ) {
        super(
            `El importe mínimo para cambiar ${currency} es ${minimumAmount}`
        )
        this.name = "QuoteMinimumAmountError"
    }
}
