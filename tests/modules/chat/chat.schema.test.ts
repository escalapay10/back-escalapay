import { describe, it, expect } from "vitest"
import {
    chatRequestSchema
} from "../../../src/modules/chat/schemas/chat.schema.js"

describe("Validación del mensaje del chat", () => {
    it("Debe aceptar el mensaje y eliminar espacios exteriores", () => {
        const result = chatRequestSchema.parse({
            message: "  ¿Cómo funciona Escala Pay?  "
        })

        expect(result).toEqual({
            message: "¿Cómo funciona Escala Pay?"
        })
    })

    it("Debe permitir exactamente 250 unidades UTF-16 después de recortar espacios", () => {
        const message = "😀".repeat(125)

        expect(message.length).toBe(250)

        const result = chatRequestSchema.safeParse({
            message: `  ${message}  `
        })

        expect(result.success).toBe(true)
    })

    it("Debe rechazar emojis que superen el límite según message.length", () => {
        const message = "😀".repeat(126)

        expect(message.length).toBe(252)

        const result = chatRequestSchema.safeParse({
            message
        })

        expect(result.success).toBe(false)
    })

    it("Debe rechazar un mensaje compuesto únicamente por espacios", () => {
        const result = chatRequestSchema.safeParse({
            message: "   "
        })

        expect(result.success).toBe(false)
    })

    it("Debe rechazar identificadores y roles adicionales enviados por el cliente", () => {
        const result = chatRequestSchema.safeParse({
            message: "Hola",
            userId: "otro-usuario",
            role: "system"
        })

        expect(result.success).toBe(false)
    })
})