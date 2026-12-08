import { SESv2Client, SendEmailCommand } from "@aws-sdk/client-sesv2"
import { getEmailConfig } from "../config/email.config.js"
import { EmailSendError } from "../errors/EmailSendError.js"
import type { EmailMessage } from "../types/email.types.js"

export async function sendEmail(
    message: EmailMessage
): Promise<string> {
    const config = getEmailConfig()

    const client = new SESv2Client({
        region: config.region,
        maxAttempts: 1
    })

    const command = new SendEmailCommand({
        FromEmailAddress: config.fromEmail,
        Destination: {
            ToAddresses: [message.to]
        },
        Content: {
            Simple: {
                Subject: {
                    Data: message.subject,
                    Charset: "UTF-8"
                },
                Body: {
                    Text: {
                        Data: message.text,
                        Charset: "UTF-8"
                    },
                    ...(message.html
                        ? {
                            Html: {
                                Data: message.html,
                                Charset: "UTF-8"
                            }
                        }
                        : {})
                }
            }
        }
    })

    try {
        const result = await client.send(command)

        if (!result.MessageId) {
            throw new EmailSendError()
        }

        return result.MessageId
    } catch (error) {
        if (error instanceof EmailSendError) {
            throw error
        }

        throw new EmailSendError(error)
    } finally {
        client.destroy()
    }
}