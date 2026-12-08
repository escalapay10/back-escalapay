import { z } from "zod"

const emailConfigSchema = z.object({
    region: z.string().trim().min(1),
    fromEmail: z.string().trim().pipe(z.email())
})

export function getEmailConfig() {
    return emailConfigSchema.parse({
        region: process.env.AWS_REGION,
        fromEmail: process.env.SES_FROM_EMAIL
    })
}