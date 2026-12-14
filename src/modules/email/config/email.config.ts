import { z } from "zod"

const emailConfigSchema = z.object({
    functionUrl: z.string()
        .trim()
        .pipe(z.url({
            protocol: /^https?$/
        })),
    functionSecret: z.string().trim().min(1)
})

export function getEmailConfig() {
    const config = emailConfigSchema.parse({
        functionUrl: process.env.EMAIL_FUNCTION_URL,
        functionSecret: process.env.EMAIL_FUNCTION_SECRET
    })

    return {
        ...config,
        timeoutMs: 5000
    }
}