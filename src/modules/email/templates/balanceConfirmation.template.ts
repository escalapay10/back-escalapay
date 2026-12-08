import type {
    BalanceConfirmationData,
    EmailMessage
} from "../types/email.types.js"
import { buildEmailLayout, escapeHtml } from "./emailLayout.js"

export function buildBalanceConfirmationEmail(
    data: BalanceConfirmationData
): EmailMessage {
    const isDeposit = data.type === "DEPOSIT"

    const operationName = isDeposit ? "depósito" : "retiro"

    const title = isDeposit
        ? "Tu depósito se completó"
        : "Tu retiro se completó"

    const amountLabel = isDeposit
        ? "Importe acreditado"
        : "Importe descontado"

    const confirmationText =
        `Tu ${operationName} se completó correctamente.`

    const html = buildEmailLayout(
        title,
        `
        <p style="margin:0 0 22px;">
            <span style="display:inline-block; padding:6px 12px; background-color:#d7f3df; color:#176534; border-radius:20px; font-size:12px;">
                Completada
            </span>
        </p>

        <p style="margin:0 0 10px; font-size:16px; line-height:1.6;">
            Hola, <strong>${escapeHtml(data.userName)}</strong>.
        </p>

        <p style="margin:0 0 24px; color:#655b73; font-size:14px; line-height:1.6;">
            ${escapeHtml(confirmationText)}
        </p>

        <table role="presentation" width="100%" cellpadding="0" cellspacing="0"
            style="margin-bottom:24px; background-color:#43209a; border-radius:12px;">
            <tr>
                <td style="padding:24px;">
                    <p style="margin:0 0 10px; color:#e4dafa; font-size:14px;">
                        ${escapeHtml(amountLabel)}
                    </p>
                    <p style="margin:0; color:#ffffff; font-size:32px; line-height:1.3; font-weight:bold;">
                        ${escapeHtml(data.amount)} ${escapeHtml(data.currency)}
                    </p>
                </td>
            </tr>
        </table>

        <p style="margin:24px 0 7px; color:#756b85; font-size:12px;">
            Identificador de operación
        </p>
        <p style="margin:0; font-size:12px; line-height:1.6; overflow-wrap:anywhere;">
            ${escapeHtml(data.transactionId)}
        </p>

        <p style="margin:18px 0 7px; color:#756b85; font-size:12px;">
            Fecha de confirmación · formato ISO
        </p>
        <p style="margin:0; font-size:12px; line-height:1.6; overflow-wrap:anywhere;">
            ${escapeHtml(data.completedAt)}
        </p>

        <p style="margin:26px 0 0; color:#655b73; font-size:14px;">
            Gracias por utilizar Escala Pay.
        </p>
        `
    )

    return {
        to: data.to,
        subject: `EscalaPay | Confirmación de ${operationName}`,
        text: [
            `Hola, ${data.userName}.`,
            "",
            confirmationText,
            "",
            `${amountLabel}: ${data.amount} ${data.currency}`,
            `Operación: ${data.transactionId}`,
            `Fecha de confirmación (ISO): ${data.completedAt}`,
            "",
            "Podés consultar el detalle en tus movimientos de EscalaPay.",
            "",
            "Gracias por utilizar EscalaPay."
        ].join("\n"),
        html
    }
}