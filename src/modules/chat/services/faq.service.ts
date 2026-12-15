import { getChatProductGuide } from "../knowledge/chatProductGuide.js"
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
    const guide = getChatProductGuide()

    return [
        {
            question: "¿Qué es Escala Pay?",
            aliases: [
                "que es escalapay",
                "como funciona escala pay",
                "como funciona escalapay"
            ],
            reply: guide.overview
        },
        {
            question: "¿Qué monedas puedo utilizar?",
            aliases: [
                "que monedas puedo usar",
                "monedas disponibles",
                "monedas soportadas"
            ],
            reply: guide.currencies
        },
        {
            question: "¿Qué secciones tiene la aplicación?",
            aliases: [
                "que hay en cada pantalla",
                "como navegar por la aplicacion",
                "para que sirve cada seccion",
                "que opciones tiene el menu"
            ],
            reply: guide.navigation
        },
        {
            question: "¿Cómo puedo consultar mi saldo?",
            aliases: [
                "donde veo mi saldo",
                "donde consultar los saldos",
                "donde esta el saldo disponible",
                "como ver los saldos"
            ],
            reply: guide.balances
        },
        {
            question: "¿Cómo puedo depositar dinero?",
            aliases: [
                "como depositar",
                "quiero depositar",
                "quiero ingresar dinero",
                "como ingresar dinero",
                "quiero cargar saldo",
                "como cargar saldo",
                "quiero agregar dinero",
                "donde puedo depositar"
            ],
            reply: guide.deposit
        },
        {
            question: "¿Cómo puedo retirar dinero?",
            aliases: [
                "como retirar",
                "quiero retirar dinero",
                "quiero retirar saldo",
                "quiero sacar dinero",
                "quiero sacar plata",
                "como sacar dinero",
                "donde puedo retirar"
            ],
            reply: guide.withdrawal
        },
        {
            question: "¿Cómo puedo convertir monedas?",
            aliases: [
                "como comprar divisas",
                "como cambiar monedas",
                "como hago una compra de divisas",
                "quiero comprar dolares",
                "quiero comprar euros",
                "quiero cambiar monedas",
                "como convertir mi dinero"
            ],
            reply: guide.purchase
        },
        {
            question: "¿Qué es una cotización?",
            aliases: [
                "que significa cotizacion",
                "para que sirve una cotizacion",
                "como obtener una cotizacion",
                "como generar una cotizacion",
                "donde veo la cotizacion"
            ],
            reply: guide.quote
        },
        {
            question: "¿Cuánto tiempo dura una cotización?",
            aliases: [
                "cuanto dura una cotizacion",
                "cuanto dura la cotizacion",
                "vigencia de la cotizacion",
                "se vencio la cotizacion",
                "mi cotizacion vencio",
                "que hago si vence la cotizacion"
            ],
            reply: guide.quoteExpiration
        },
        {
            question: "¿Escala Pay cobra comisiones?",
            aliases: [
                "escalapay cobra comisiones",
                "cual es la comision",
                "cuanto cobran de comision",
                "que comision tiene una compra",
                "depositar tiene comision",
                "retirar tiene comision"
            ],
            reply: guide.fees
        },
        {
            question: "¿Cuál es el mínimo para cambiar monedas?",
            aliases: [
                "minimo para cotizar",
                "monto minimo para comprar divisas",
                "importe minimo para cambiar",
                "cuanto es lo minimo para cambiar"
            ],
            reply: guide.quoteMinimums
        },
        {
            question: "¿Dónde puedo ver mis movimientos?",
            aliases: [
                "consultar mis movimientos",
                "ver mis transacciones",
                "historial de movimientos",
                "donde veo las operaciones realizadas",
                "como filtrar movimientos",
                "donde veo las compras que hice"
            ],
            reply: guide.transactions
        },
        {
            question: "¿Cómo puedo consultar las tasas de cambio?",
            aliases: [
                "donde veo las tasas",
                "como consultar tasas de cambio",
                "como ver el tipo de cambio",
                "donde consultar el valor de una moneda",
                "para que sirve la pantalla de tasas"
            ],
            reply: guide.rates
        },
        {
            question: "¿Puedo consultar el historial de tasas?",
            aliases: [
                "evolucion de las tasas",
                "grafico de tasas",
                "ver tasas historicas",
                "como usar el grafico de tasas",
                "como ver el historico de tasas"
            ],
            reply: guide.ratesHistory
        },
        {
            question: "¿Cómo consulto tasas entre dos fechas?",
            aliases: [
                "como usar el periodo personalizado",
                "como elegir fechas en tasas",
                "consultar tasas entre fechas",
                "como aplicar fechas al grafico"
            ],
            reply: guide.customRatesHistory
        },
        {
            question: "¿Qué hago si no sé si una operación se realizó?",
            aliases: [
                "no se si se realizo la operacion",
                "no se si se hizo el deposito",
                "no se si se hizo el retiro",
                "no se si se hizo la compra",
                "se perdio la respuesta de la operacion"
            ],
            reply: guide.operationProblems
        },
        {
            question: "¿Qué hago si no recibí el correo de confirmación?",
            aliases: [
                "no me llego el correo",
                "no recibi el comprobante",
                "donde llega el comprobante",
                "como funciona el correo de confirmacion",
                "no me llego el email"
            ],
            reply: guide.confirmationEmail
        },
        {
            question: "¿Cómo puedo registrarme?",
            aliases: [
                "como crear una cuenta",
                "como me registro",
                "quiero registrarme"
            ],
            reply: guide.registration
        },
        {
            question: "¿Cómo puedo iniciar sesión?",
            aliases: [
                "como entrar a la aplicacion",
                "como ingreso a mi cuenta",
                "donde inicio sesion"
            ],
            reply: guide.login
        },
        {
            question: "¿Cómo puedo cerrar sesión?",
            aliases: [
                "como salir de la cuenta",
                "quiero cerrar sesion",
                "donde cierro sesion"
            ],
            reply: guide.logout
        },
        {
            question: "¿Puedo realizar una operación desde el chat?",
            aliases: [
                "operar desde el chat",
                "comprar desde el chat",
                "retirar desde el chat",
                "depositar desde el chat"
            ],
            reply: guide.chatScope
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