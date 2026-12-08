import {
    describe,
    it,
    expect,
    vi,
    beforeEach,
    afterEach
} from "vitest"
import { sendEmail } from "../../../src/modules/email/client/sesClient.js"
import { EmailSendError } from "../../../src/modules/email/errors/EmailSendError.js"

const { sendMock, destroyMock } = vi.hoisted(() => ({
    sendMock: vi.fn<
        (command: unknown) => Promise<{ MessageId?: string }>
    >(),
    destroyMock: vi.fn()
}))

vi.mock("@aws-sdk/client-sesv2", () => ({
    SESv2Client: class {
        send = sendMock
        destroy = destroyMock
    },

    SendEmailCommand: class {
        constructor(public readonly input: unknown) { }
    }
}))

describe("Cliente de correo SES", () => {
    beforeEach(() => {
        vi.stubEnv("AWS_REGION", "eu-north-1")
        vi.stubEnv("SES_FROM_EMAIL", "notificaciones@example.com")
    })

    afterEach(() => {
        vi.resetAllMocks()
        vi.unstubAllEnvs()
    })

    it("Debe enviar el mensaje y devolver el identificador de SES", async () => {
        sendMock.mockResolvedValue({
            MessageId: "ses-message-123"
        })

        const result = await sendEmail({
            to: "destinatario@example.com",
            subject: "Confirmación de operación",
            text: "Tu operación se completó correctamente."
        })

        expect(result).toBe("ses-message-123")

        expect(sendMock).toHaveBeenCalledExactlyOnceWith(
            expect.objectContaining({
                input: {
                    FromEmailAddress: "notificaciones@example.com",
                    Destination: {
                        ToAddresses: ["destinatario@example.com"]
                    },
                    Content: {
                        Simple: {
                            Subject: {
                                Data: "Confirmación de operación",
                                Charset: "UTF-8"
                            },
                            Body: {
                                Text: {
                                    Data: "Tu operación se completó correctamente.",
                                    Charset: "UTF-8"
                                }
                            }
                        }
                    }
                }
            })
        )

        expect(destroyMock).toHaveBeenCalledOnce()
    })

    it("Debe devolver un error controlado si AWS rechaza el envío", async () => {
        sendMock.mockRejectedValue(
            new Error("Error del proveedor")
        )

        await expect(
            sendEmail({
                to: "destinatario@example.com",
                subject: "Confirmación de operación",
                text: "Tu operación se completó correctamente."
            })
        ).rejects.toBeInstanceOf(EmailSendError)

        expect(sendMock).toHaveBeenCalledOnce()
        expect(destroyMock).toHaveBeenCalledOnce()
    })

    it("Debe rechazar una respuesta sin identificador de mensaje", async () => {
        sendMock.mockResolvedValue({})

        await expect(
            sendEmail({
                to: "destinatario@example.com",
                subject: "Confirmación de operación",
                text: "Tu operación se completó correctamente."
            })
        ).rejects.toBeInstanceOf(EmailSendError)

        expect(destroyMock).toHaveBeenCalledOnce()
    })

    it("Debe enviar las versiones de texto y HTML cuando el mensaje incluye ambas", async () => {
        sendMock.mockResolvedValue({
            MessageId: "ses-html-123"
        })

        const result = await sendEmail({
            to: "destinatario@example.com",
            subject: "Confirmación",
            text: "Operación completada.",
            html: "<p>Operación completada.</p>"
        })

        expect(result).toBe("ses-html-123")

        expect(sendMock).toHaveBeenCalledExactlyOnceWith(
            expect.objectContaining({
                input: expect.objectContaining({
                    Content: {
                        Simple: {
                            Subject: {
                                Data: "Confirmación",
                                Charset: "UTF-8"
                            },
                            Body: {
                                Text: {
                                    Data: "Operación completada.",
                                    Charset: "UTF-8"
                                },
                                Html: {
                                    Data: "<p>Operación completada.</p>",
                                    Charset: "UTF-8"
                                }
                            }
                        }
                    }
                })
            })
        )

        expect(destroyMock).toHaveBeenCalledOnce()
    })
})