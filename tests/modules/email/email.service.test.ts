import { describe, it, expect, vi, afterEach } from "vitest"
import {
    sendOperationConfirmation
} from "../../../src/modules/email/services/email.service.js"
import {
    sendEmail
} from "../../../src/modules/email/client/sesClient.js"
import {
    EmailSendError
} from "../../../src/modules/email/errors/EmailSendError.js"
import { logger } from "../../../src/utils/logger.js"

vi.mock("../../../src/modules/email/client/sesClient.js", () => ({
    sendEmail: vi.fn()
}))

vi.mock("../../../src/utils/logger.js", () => ({
    logger: {
        info: vi.fn(),
        warn: vi.fn()
    }
}))

const sendEmailMock = vi.mocked(sendEmail)

const commonData = {
    to: "usuario@example.com",
    userName: "Matías <prueba>",
    transactionId: "PRUEBA-EMAIL-001",
    completedAt: "2026-12-05T16:30:00.000Z"
}

const purchaseData = {
    quoteId: "550e8400-e29b-41d4-a716-446655440000",
    sourceCurrency: "USD",
    targetCurrency: "EUR",
    sourceAmount: "100.00",
    feePercentage: 1,
    feeAmount: "1.00",
    amountToConvert: "99.00",
    exchangeRate: 0.92,
    targetAmount: "91.08",
    provider: "frankfurter"
}

describe("Confirmación de operaciones por correo", () => {
    afterEach(() => {
        vi.resetAllMocks()
    })

    it.each([
        ["BUY", "EscalaPay | Confirmación de compra de divisas"],
        ["DEPOSIT", "EscalaPay | Confirmación de depósito"],
        ["WITHDRAWAL", "EscalaPay | Confirmación de retiro"]
    ])(
        "Debe preparar y enviar la confirmación de %s",
        async (type, subject) => {
            sendEmailMock.mockResolvedValue("ses-message-123")

            const input = type === "BUY"
                ? {
                    ...commonData,
                    ...purchaseData,
                    type
                }
                : {
                    ...commonData,
                    type,
                    currency: "USD",
                    amount: "100.00"
                }

            const result = await sendOperationConfirmation(input)

            expect(result).toBe(true)

            expect(sendEmailMock).toHaveBeenCalledExactlyOnceWith(
                expect.objectContaining({
                    to: commonData.to,
                    subject,
                    text: expect.stringContaining(
                        commonData.transactionId
                    ),
                    html: expect.stringContaining(
                        "Matías &lt;prueba&gt;"
                    )
                })
            )

            expect(logger.info).toHaveBeenCalledOnce()
        }
    )

    it("Debe incluir las condiciones de la cotización en el comprobante de compra", async () => {
        sendEmailMock.mockResolvedValue("ses-message-123")

        await sendOperationConfirmation({
            ...commonData,
            ...purchaseData,
            type: "BUY"
        })

        const expectedDetails = [
            "Compraste: 91.08 EUR",
            "Pagaste en total: 100.00 USD",
            "Comisión incluida (1 %): 1.00 USD",
            "Importe convertido: 99.00 USD",
            "Tasa aplicada: 1 USD = 0.92 EUR",
            "Proveedor: Frankfurter",
            `Cotización: ${purchaseData.quoteId}`
        ]

        for (const detail of expectedDetails) {
            expect(sendEmailMock).toHaveBeenCalledWith(
                expect.objectContaining({
                    text: expect.stringContaining(detail)
                })
            )
        }
    })

    it("Debe rechazar datos incompletos sin intentar enviar el correo", async () => {
        const result = await sendOperationConfirmation({
            ...commonData,
            type: "WITHDRAWAL",
            currency: "USD"
        })

        expect(result).toBe(false)
        expect(sendEmailMock).not.toHaveBeenCalled()
        expect(logger.warn).toHaveBeenCalledOnce()
    })

    it("Debe rechazar EXCHANGE porque no es una operación admitida", async () => {
        const result = await sendOperationConfirmation({
            ...commonData,
            ...purchaseData,
            type: "EXCHANGE"
        })

        expect(result).toBe(false)
        expect(sendEmailMock).not.toHaveBeenCalled()
    })

    it("Debe devolver false y registrar el fallo sin propagar el error de envío", async () => {
        sendEmailMock.mockRejectedValue(new EmailSendError())

        await expect(
            sendOperationConfirmation({
                ...commonData,
                ...purchaseData,
                type: "BUY"
            })
        ).resolves.toBe(false)

        expect(sendEmailMock).toHaveBeenCalledOnce()
        expect(logger.warn).toHaveBeenCalledOnce()
        expect(logger.info).not.toHaveBeenCalled()
    })
})