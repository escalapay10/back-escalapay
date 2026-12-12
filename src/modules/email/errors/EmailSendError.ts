export class EmailSendError extends Error {
    public readonly code = "EMAIL_SEND_FAILED"

    constructor(cause?: unknown) {
        super("No se pudo confirmar el envío del correo", { cause })
        this.name = "EmailSendError"
    }
}