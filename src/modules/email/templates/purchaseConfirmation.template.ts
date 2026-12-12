import type {
    EmailMessage,
    PurchaseConfirmationData
} from "../types/email.types.js"
import { buildEmailLayout, escapeHtml } from "./emailLayout.js"

export function buildPurchaseConfirmationEmail(
    data: PurchaseConfirmationData
): EmailMessage {
    const title = "Tu compra se completó"

    const confirmationText =
        "Tu compra de divisas se completó correctamente."

    const providerName = data.provider === "frankfurter"
        ? "Frankfurter"
        : "ExchangeRate-API"

    const details = [
        {
            label: "Pagaste en total",
            value: `${data.sourceAmount} ${data.sourceCurrency}`
        },
        {
            label: `Comisión incluida (${data.feePercentage} %)`,
            value: `${data.feeAmount} ${data.sourceCurrency}`
        },
        {
            label: "Importe convertido",
            value: `${data.amountToConvert} ${data.sourceCurrency}`
        },
        {
            label: "Tasa aplicada",
            value: `1 ${data.sourceCurrency} = ${data.exchangeRate} ${data.targetCurrency}`
        },
        {
            label: "Proveedor",
            value: providerName
        }
    ]

    const detailRows = details.map(({ label, value }) => `
        <tr>
            <td style="padding:13px 0; color:#655b73; border-bottom:1px solid #ece8f2;">
                ${escapeHtml(label)}
            </td>
            <td align="right" style="padding:13px 0; color:#322641; border-bottom:1px solid #ece8f2;">
                ${escapeHtml(value)}
            </td>
        </tr>
    `).join("")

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
            Estos son los datos de tu operación:
        </p>

        <table role="presentation" width="100%" cellpadding="0" cellspacing="0"
            style="margin-bottom:24px; background-color:#43209a; border-radius:12px;">
            <tr>
                <td style="padding:24px;">
                    <p style="margin:0 0 10px; color:#e4dafa; font-size:14px;">
                        Compraste
                    </p>
                    <p style="margin:0; color:#ffffff; font-size:32px; line-height:1.3; font-weight:bold;">
                        ${escapeHtml(data.targetAmount)}
                        ${escapeHtml(data.targetCurrency)}
                    </p>
                </td>
            </tr>
        </table>

        <table role="presentation" width="100%" cellpadding="0" cellspacing="0"
            style="font-size:14px;">
            ${detailRows}
        </table>

        <p style="margin:24px 0 7px; color:#756b85; font-size:12px;">
            Identificador de cotización
        </p>
        <p style="margin:0; color:#322641; font-size:12px; line-height:1.6; overflow-wrap:anywhere;">
            ${escapeHtml(data.quoteId)}
        </p>

        <p style="margin:18px 0 7px; color:#756b85; font-size:12px;">
            Identificador de operación
        </p>
        <p style="margin:0; color:#322641; font-size:12px; line-height:1.6; overflow-wrap:anywhere;">
            ${escapeHtml(data.transactionId)}
        </p>

        <p style="margin:18px 0 7px; color:#756b85; font-size:12px;">
            Fecha de confirmación · formato ISO
        </p>
        <p style="margin:0; color:#322641; font-size:12px; line-height:1.6; overflow-wrap:anywhere;">
            ${escapeHtml(data.completedAt)}
        </p>

        <p style="margin:26px 0 0; color:#655b73; font-size:14px; line-height:1.6;">
            Gracias por utilizar Escala Pay.
        </p>
        `
    )

    return {
        to: data.to,
        subject: "EscalaPay | Confirmación de compra de divisas",
        text: [
            `Hola, ${data.userName}.`,
            "",
            confirmationText,
            "",
            `Compraste: ${data.targetAmount} ${data.targetCurrency}`,
            ...details.map(({ label, value }) => `${label}: ${value}`),
            "",
            `Cotización: ${data.quoteId}`,
            `Operación: ${data.transactionId}`,
            `Fecha de confirmación (ISO): ${data.completedAt}`,
            "",
            "Podés consultar tus movimientos en EscalaPay.",
            "",
            "Gracias por utilizar EscalaPay."
        ].join("\n"),
        html
    }
}