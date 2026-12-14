import { HttpClientError } from "../../../errors/HttpClientError.js"
import { httpPost } from "../../../utils/httpClient.js"
import { logger } from "../../../utils/logger.js"
import { getEmailConfig } from "../config/email.config.js"
import { emailFunctionResponseSchema, operationConfirmationSchema } from "../schemas/email.schema.js"

export async function sendOperationConfirmation(
    input: unknown
): Promise<boolean> {
    let transactionId: string | undefined

    try {
        const data = operationConfirmationSchema.parse(input)

        transactionId = data.transactionId

        const config = getEmailConfig()

        const response = await httpPost(
            config.functionUrl,
            data,
            {
                timeoutMs: config.timeoutMs,
                headers: {
                    Authorization: `Bearer ${config.functionSecret}`
                }
            }
        )

        const { messageId } =
            emailFunctionResponseSchema.parse(response)

        logger.info("Función de correo confirmó la aceptación por SES", {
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
                : "UnknownError",
            httpStatus: error instanceof HttpClientError
                ? error.status
                : undefined
        })

        return false
    }
}