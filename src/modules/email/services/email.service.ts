import { sendEmail } from "../client/sesClient.js"
import { operationConfirmationSchema } from "../schemas/email.schema.js"
import { buildPurchaseConfirmationEmail } from "../templates/purchaseConfirmation.template.js"
import { buildBalanceConfirmationEmail } from "../templates/balanceConfirmation.template.js"
import type { EmailMessage } from "../types/email.types.js"
import { logger } from "../../../utils/logger.js"

export async function sendOperationConfirmation(
    input: unknown
): Promise<boolean> {
    let transactionId: string | undefined

    try {
        const data = operationConfirmationSchema.parse(input)

        transactionId = data.transactionId

        let message: EmailMessage

        switch (data.type) {
            case "BUY":
                message = buildPurchaseConfirmationEmail(data)
                break

            case "DEPOSIT":
            case "WITHDRAWAL":
                message = buildBalanceConfirmationEmail(data)
                break
        }

        const messageId = await sendEmail(message)

        logger.info("Correo de confirmación aceptado por SES", {
            transactionId,
            operationType: data.type,
            messageId
        })

        return true
    } catch (error) {
        logger.warn("No se pudo confirmar el envío del correo de la operación", {
            transactionId,
            errorType: error instanceof Error
                ? error.name
                : "UnknownError"
        })

        return false
    }
}