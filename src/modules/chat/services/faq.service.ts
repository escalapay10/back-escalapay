import { getQuoteConfig } from "../../quotes/config/quotes.js"
import type { ChatFaq } from "../types/chat.types.js"

function normalizeText(value: string): string {
    return value
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase()
        .replace(/[^a-z0-9\s]/g, " ")
        .replace(/\s+/g, " ")
        .trim()
}

export function getChatFaqs(): ChatFaq[] {
    const config = getQuoteConfig()

    return [
        {
            question: "¿Qué es Escala Pay?",
            aliases: [
                "que es escalapay",
                "como funciona escala pay",
                "como funciona escalapay"
            ],
            reply: "Escala Pay es una billetera multimoneda de un proyecto académico. Permite consultar saldos y tasas, generar cotizaciones y realizar depósitos, compras de divisas y retiros simulados."
        },
        {
            question: "¿Qué monedas puedo utilizar?",
            aliases: [
                "que monedas puedo usar",
                "monedas disponibles",
                "monedas soportadas"
            ],
            reply: "Las monedas disponibles en la wallet son USD, EUR y ARS."
        },
        {
            question: "¿Cómo puedo consultar mi saldo?",
            aliases: [
                "donde veo mi saldo",
                "consultar mis saldos",
                "cuanto saldo tengo"
            ],
            reply: "Podés consultar tus saldos en el dashboard de Escala Pay después de iniciar sesión. Este asistente general no consulta ni muestra tus balances personales."
        },
        {
            question: "¿Cómo puedo convertir monedas?",
            aliases: [
                "como comprar divisas",
                "como cambiar monedas",
                "como hago una compra de divisas"
            ],
            reply: "Desde Operaciones, elegí la moneda de origen, la de destino y cuánto querés cambiar. Revisá la cotización con la comisión y el importe que recibirías. La compra se ejecuta cuando confirmás una cotización válida."
        },
        {
            question: "¿Qué es una cotización?",
            aliases: [
                "que significa cotizacion",
                "para que sirve una cotizacion"
            ],
            reply: "Una cotización contiene las condiciones propuestas para un cambio: importe de origen, comisión, tasa e importe a recibir. Generarla no modifica ni reserva saldos."
        },
        {
            question: "¿Cuánto tiempo dura una cotización?",
            aliases: [
                "cuanto dura una cotizacion",
                "cuanto dura la cotizacion",
                "vigencia de la cotizacion"
            ],
            reply: `La vigencia configurada es de ${config.ttlSeconds} segundos. Si vence, debés solicitar y aceptar una nueva cotización antes de realizar la compra.`
        },
        {
            question: "¿Escala Pay cobra comisiones?",
            aliases: [
                "escalapay cobra comisiones",
                "cual es la comision",
                "cuanto cobran de comision"
            ],
            reply: `La comisión configurada para compras de divisas es del ${config.feePercentage} %, descontada del importe ingresado, sin spread comercial propio. Actualmente los depósitos y retiros no tienen comisión propia de Escala Pay. Revisá siempre las condiciones mostradas antes de confirmar.`
        },
        {
            question: "¿Dónde puedo ver mis movimientos?",
            aliases: [
                "consultar mis movimientos",
                "ver mis transacciones",
                "historial de movimientos"
            ],
            reply: "Podés consultar tus operaciones en la pantalla Movimientos después de iniciar sesión. Allí aparecen los depósitos, compras de divisas y retiros registrados."
        },
        {
            question: "¿Puedo consultar el historial de tasas?",
            aliases: [
                "evolucion de las tasas",
                "grafico de tasas",
                "ver tasas historicas"
            ],
            reply: "Sí. En Tasas podés consultar la evolución histórica de un par de monedas con filtros de 7, 30 y 90 días o un período personalizado dentro del último año. Son tasas de referencia por fecha, no movimientos minuto a minuto."
        },
        {
            question: "¿Puedo realizar una operación desde el chat?",
            aliases: [
                "operar desde el chat",
                "comprar desde el chat",
                "retirar desde el chat",
                "depositar desde el chat"
            ],
            reply: "No. El chat ofrece información y orientación, pero no ejecuta compras, depósitos ni retiros. Realizá esas acciones desde Operaciones y revisá sus condiciones antes de confirmar."
        }
    ]
}

export function findFaqReply(message: string): string | undefined {
    const normalizedMessage = normalizeText(message)

    const matches = getChatFaqs().filter((faq) => {
        const phrases = [faq.question, ...faq.aliases]

        return phrases.some((phrase) =>
            normalizedMessage.includes(normalizeText(phrase))
        )
    })

    if (matches.length !== 1) {
        return undefined
    }

    return matches[0]?.reply
}