import {
    describe,
    it,
    expect,
    vi,
    beforeEach,
    afterEach
} from "vitest"
import {
    sendOperationConfirmation
} from "../../../src/modules/email/services/email.service.js"
import { httpPost } from "../../../src/utils/httpClient.js"
import { HttpClientError } from "../../../src/errors/HttpClientError.js"
import { logger } from "../../../src/utils/logger.js"

vi.mock("../../../src/utils/httpClient.js", () => ({
    httpPost: vi.fn()
}))

vi.mock("../../../src/utils/logger.js", () => ({
    logger: {
        info: vi.fn(),
        warn: vi.fn()
    }
}))

const httpPostMock = vi.mocked(httpPost)

const functionUrl =
    "https://frontend.example.com/api/transaction-email"

const functionSecret = "secreto-de-prueba"

const commonData = {
    to: "usuario@example.com",
    userName: "Matías",
    transactionId: "PRUEBA-EMAIL-001",
    completedAt: "2026-12-14T16:30:00.000Z"
}

const balanceData = {
    ...commonData,
    type: "DEPOSIT",
    currency: "USD",
    amount: "100.00"
}

const purchaseData = {
    ...commonData,
    type: "BUY",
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

describe("Confirmación de operaciones mediante Vercel", () => {
    beforeEach(() => {
        vi.stubEnv("EMAIL_FUNCTION_URL", functionUrl)
        vi.stubEnv("EMAIL_FUNCTION_SECRET", functionSecret)

        httpPostMock.mockResolvedValue({
            messageId: "ses-message-123"
        })
    })

    afterEach(() => {
        vi.resetAllMocks()
        vi.unstubAllEnvs()
    })

    it.each(["DEPOSIT", "WITHDRAWAL", "BUY"] as const)(
        "Debe solicitar la confirmación de %s con el contrato actual",
        async (type) => {
            const input = type === "BUY"
                ? purchaseData
                : { ...balanceData, type }

            const result = await sendOperationConfirmation(input)

            expect(result).toBe(true)

            expect(httpPostMock).toHaveBeenCalledExactlyOnceWith(
                functionUrl,
                input,
                {
                    timeoutMs: 5000,
                    headers: {
                        Authorization: `Bearer ${functionSecret}`
                    }
                }
            )

            expect(logger.info).toHaveBeenCalledWith(
                expect.any(String),
                {
                    transactionId: commonData.transactionId,
                    operationType: type,
                    messageId: "ses-message-123"
                }
            )

            expect(logger.warn).not.toHaveBeenCalled()
        }
    )

    it("Debe rechazar datos incompletos sin llamar a Vercel", async () => {
        const result = await sendOperationConfirmation({
            ...commonData,
            type: "WITHDRAWAL",
            currency: "USD"
        })

        expect(result).toBe(false)
        expect(httpPostMock).not.toHaveBeenCalled()
        expect(logger.warn).toHaveBeenCalledOnce()
    })

    it("Debe rechazar un tipo de operación no admitido", async () => {
        const result = await sendOperationConfirmation({
            ...purchaseData,
            type: "EXCHANGE"
        })

        expect(result).toBe(false)
        expect(httpPostMock).not.toHaveBeenCalled()
    })

    it.each([
        "EMAIL_FUNCTION_URL",
        "EMAIL_FUNCTION_SECRET"
    ] as const)(
        "Debe evitar la llamada si falta %s",
        async (variable) => {
            vi.stubEnv(variable, "")

            const result =
                await sendOperationConfirmation(balanceData)

            expect(result).toBe(false)
            expect(httpPostMock).not.toHaveBeenCalled()
        }
    )

    it.each([
        {},
        { messageId: "" },
        { messageId: 123 }
    ])(
        "Debe rechazar una respuesta sin messageId válido: %j",
        async (response) => {
            httpPostMock.mockResolvedValue(response)

            const result =
                await sendOperationConfirmation(balanceData)

            expect(result).toBe(false)
            expect(httpPostMock).toHaveBeenCalledOnce()
            expect(logger.info).not.toHaveBeenCalled()
            expect(logger.warn).toHaveBeenCalledOnce()
        }
    )

    it.each([400, 401, 500, 502])(
        "Debe devolver false ante HTTP %s sin repetir la llamada",
        async (status) => {
            httpPostMock.mockRejectedValue(
                new HttpClientError(
                    "La función respondió con un error",
                    "HTTP_ERROR",
                    status
                )
            )

            await expect(
                sendOperationConfirmation(balanceData)
            ).resolves.toBe(false)

            expect(httpPostMock).toHaveBeenCalledOnce()
            expect(logger.info).not.toHaveBeenCalled()

            expect(logger.warn).toHaveBeenCalledWith(
                expect.any(String),
                expect.objectContaining({
                    transactionId: commonData.transactionId,
                    errorType: "HttpClientError",
                    httpStatus: status
                })
            )
        }
    )

    it.each(["TIMEOUT", "NETWORK_ERROR"] as const)(
        "Debe devolver false ante %s sin propagar el error",
        async (code) => {
            httpPostMock.mockRejectedValue(
                new HttpClientError(
                    "Falló la comunicación con la función",
                    code
                )
            )

            await expect(
                sendOperationConfirmation(purchaseData)
            ).resolves.toBe(false)

            expect(httpPostMock).toHaveBeenCalledOnce()
            expect(logger.warn).toHaveBeenCalledOnce()
            expect(logger.info).not.toHaveBeenCalled()
        }
    )
})