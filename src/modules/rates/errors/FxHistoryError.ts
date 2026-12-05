export class FxHistoryError extends Error {
    public readonly code = "FX_HISTORY_UNAVAILABLE"

    constructor() {
        super("No se pudo obtener el historial de tasas en este momento")
        this.name = "FxHistoryError"
    }
}