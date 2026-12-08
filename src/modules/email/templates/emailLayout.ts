export function escapeHtml(value: string): string {
    return value
        .replaceAll("&", "&amp;")
        .replaceAll("<", "&lt;")
        .replaceAll(">", "&gt;")
        .replaceAll('"', "&quot;")
        .replaceAll("'", "&#39;")
}

export function buildEmailLayout(
    title: string,
    content: string
): string {
    return `
<!DOCTYPE html>
<html lang="es">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>${escapeHtml(title)}</title>
</head>
<body style="margin:0; padding:0; background-color:#eeedf7; color:#181329; font-family:Arial,Helvetica,sans-serif;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
        <tr>
            <td align="center" style="padding:32px 12px;">
                <table role="presentation" width="100%" cellpadding="0" cellspacing="0"
                    style="max-width:600px; background-color:#ffffff; border:1px solid #ddd9e9; border-radius:16px;">
                    <tr>
                        <td style="padding:28px 28px 22px; border-bottom:3px solid #43209a;">
                            <p style="margin:0; color:#43209a; font-size:29px; font-weight:bold;">
                                Escala Pay
                            </p>
                            <p style="margin:7px 0 0; color:#756b85; font-size:13px;">
                                Tu billetera multimoneda
                            </p>
                        </td>
                    </tr>
                    <tr>
                        <td style="padding:30px 28px;">
                            <h1 style="margin:0 0 18px; font-size:24px; line-height:1.3; color:#181329;">
                                ${escapeHtml(title)}
                            </h1>
                            ${content}
                        </td>
                    </tr>
                    <tr>
                        <td style="padding:20px 28px; background-color:#f7f6fb; border-top:1px solid #e8e4ef; border-radius:0 0 16px 16px;">
                            <p style="margin:0; color:#756b85; font-size:12px; line-height:1.6;">
                                Este es un mensaje automático de Escala Pay.
                                Podés consultar el detalle de la operación en tus movimientos.
                            </p>
                        </td>
                    </tr>
                </table>
                <p style="margin:18px 0 0; color:#8a8198; font-size:12px;">
                    Escala Pay · Confirmación de operaciones
                </p>
            </td>
        </tr>
    </table>
</body>
</html>
`
}