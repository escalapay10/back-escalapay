import {
    describe,
    it,
    expect,
    vi,
    beforeEach,
    afterEach
} from "vitest"
import {
    findFaqReply
} from "../../../src/modules/chat/services/faq.service.js"

describe("Preguntas frecuentes del chat", () => {
    beforeEach(() => {
        vi.stubEnv("QUOTE_FEE_PERCENTAGE", "1")
        vi.stubEnv("QUOTE_TTL_SECONDS", "60")
    })

    afterEach(() => {
        vi.unstubAllEnvs()
    })

    it("Debe reconocer una pregunta ignorando mayúsculas, acentos y espacios exteriores", () => {
        const reply = findFaqReply(
            "  ¿QUÉ MONEDAS PUEDO UTILIZAR?  "
        )

        expect(reply).toBe(
            "Las monedas disponibles en la wallet son USD, EUR y ARS."
        )
    })

    it("Debe utilizar la comisión y vigencia configuradas actualmente", () => {
        vi.stubEnv("QUOTE_FEE_PERCENTAGE", "2.5")
        vi.stubEnv("QUOTE_TTL_SECONDS", "90")

        const feeReply = findFaqReply(
            "¿Cuál es la comisión?"
        )

        const expirationReply = findFaqReply(
            "¿Cuánto dura una cotización?"
        )

        expect(feeReply).toContain("2.5 %")
        expect(expirationReply).toContain("90 segundos")
    })

    it("No debe inventar una respuesta para una pregunta desconocida", () => {
        const reply = findFaqReply(
            "¿Cuál es la capital de Francia?"
        )

        expect(reply).toBeUndefined()
    })

    it("No debe elegir arbitrariamente una FAQ si la consulta coincide con varias", () => {
        const reply = findFaqReply(
            "¿Qué es Escala Pay? ¿Qué monedas puedo utilizar?"
        )

        expect(reply).toBeUndefined()
    })
})