import type { z } from "zod"
import type {
    operationConfirmationSchema
} from "../schemas/email.schema.js"

export interface EmailMessage {
    to: string
    subject: string
    text: string
    html?: string
}

export type OperationConfirmationData =
    z.infer<typeof operationConfirmationSchema>

export type PurchaseConfirmationData = Extract<
    OperationConfirmationData,
    { type: "BUY" }
>

export type BalanceConfirmationData = Extract<
    OperationConfirmationData,
    { type: "DEPOSIT" | "WITHDRAWAL" }
>