import { z } from "zod"

export const chatRequestSchema = z.strictObject({
    message: z.string({
        error: "El mensaje es obligatorio y debe ser un texto"
    })
        .trim()
        .min(1, "El mensaje no puede estar vacío")
        .refine(
            (message) => message.length <= 250,
            "El mensaje no puede superar los 250 caracteres"
        )
})

export const geminiResponseSchema = z.object({
    candidates: z.array(
        z.object({
            finishReason: z.literal("STOP"),
            content: z.object({
                parts: z.array(
                    z.object({
                        text: z.string().optional(),
                        thought: z.boolean().optional()
                    })
                )
            })
        })
    ).min(1)
})

export const openRouterResponseSchema = z.object({
    choices: z.array(
        z.object({
            finish_reason: z.literal("stop"),
            message: z.object({
                role: z.literal("assistant"),
                content: z.string().trim().min(1)
            })
        })
    ).min(1)
})