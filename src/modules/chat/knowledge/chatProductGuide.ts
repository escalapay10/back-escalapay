import { getQuoteConfig } from "../../quotes/config/quotes.js"

export function getChatProductGuide() {
    const config = getQuoteConfig()

    return {
        overview:
            "EscalaPay es una billetera multimoneda de un proyecto académico. " +
            "Permite consultar saldos, tasas y movimientos, generar cotizaciones " +
            "y realizar depósitos, compras de divisas y retiros simulados. " +
            "No procesa pagos ni transferencias bancarias reales.",

        currencies:
            "Las monedas disponibles en la wallet son USD, EUR y ARS.",

        navigation:
            "Las secciones del menú son Dashboard, Operaciones, Movimientos y Tasas. " +
            "Operaciones contiene las opciones Depositar, Comprar y Retirar. " +
            "No existe una pantalla independiente de cotizaciones: " +
            "la cotización se obtiene dentro de Operaciones, en Comprar.",

        balances:
            "En Dashboard, la sección Mis saldos muestra el saldo de cada moneda. " +
            "El total estimado es una conversión informativa, no un saldo adicional.\n\n" +
            "Dashboard → Mis saldos → Consultar la moneda.",

        deposit:
            "Para ingresar saldo, elegí la moneda y el monto a depositar. " +
            "Es un depósito simulado: no necesitás tarjeta ni cuenta bancaria. " +
            "Revisá los datos antes de aceptar la confirmación.\n\n" +
            "Operaciones → Depositar → Moneda y monto → Depositar " +
            "→ Revisar y tocar Depositar en la confirmación.",

        withdrawal:
            "Para retirar saldo, elegí la moneda y el monto. " +
            "Necesitás saldo suficiente y cumplir el mínimo permitido. " +
            "El retiro es simulado y no envía dinero a una cuenta bancaria.\n\n" +
            "Operaciones → Retirar → Moneda y monto → Retirar " +
            "→ Revisar y tocar Retirar en la confirmación.",

        purchase:
            "Para comprar otra moneda, completá Pagás con, Monto que pagás " +
            "y Recibís en. Cotizar muestra las condiciones sin modificar el saldo. " +
            "Revisá cuánto recibís, la comisión y la tasa antes de confirmar.\n\n" +
            "Operaciones → Comprar → Monedas y monto → Cotizar " +
            "→ Revisar Tu cotización → Confirmar compra.",

        quote:
            "Una cotización contiene las condiciones de una compra: importe total, " +
            "comisión, importe a convertir, tasa, proveedor e importe a recibir. " +
            "Generarla no modifica ni reserva saldos. " +
            "Si cambiás el monto o las monedas, necesitás cotizar de nuevo.\n\n" +
            "Operaciones → Comprar → Monedas y monto → Cotizar " +
            "→ Revisar Tu cotización.",

        quoteExpiration:
            `La vigencia configurada de una cotización es de ${config.ttlSeconds} segundos. ` +
            "Si aparece como Vencida antes de confirmar, pedí una nueva y revisá " +
            "las condiciones actualizadas antes de comprar.\n\n" +
            "Operaciones → Comprar → Cotizar de nuevo " +
            "→ Revisar la nueva cotización → Confirmar compra.",

        fees:
            `La comisión configurada para compras de divisas es del ${config.feePercentage} %, ` +
            "descontada del importe ingresado en la moneda de origen, " +
            "sin spread comercial propio. Los depósitos y retiros no tienen " +
            "comisión propia de EscalaPay. La compra muestra la comisión " +
            "antes de confirmar.",

        quoteMinimums:
            "Los mínimos configurados para cotizar, según la moneda que entregás, son " +
            `USD ${config.minimumAmounts.USD}, ` +
            `EUR ${config.minimumAmounts.EUR} y ` +
            `ARS ${config.minimumAmounts.ARS}. ` +
            "Se aplican sobre el importe total de origen, antes de descontar la comisión.",

        transactions:
            "En Movimientos podés consultar depósitos, compras y retiros, " +
            "ordenados del más reciente al más antiguo. Podés filtrar por " +
            "Tipo de operación, Moneda y fechas Desde y Hasta. " +
            "Los filtros se aplican al cambiarlos: no hay un botón Buscar. " +
            "Limpiar filtros permite volver a ver los resultados sin esos filtros.\n\n" +
            "Movimientos → Elegir los filtros que necesites → Revisar los resultados.",

        rates:
            "En Tasas, elegí la moneda Desde y la moneda Hacia. " +
            "La pantalla consulta automáticamente el valor de referencia " +
            "y muestra cuántas unidades de destino equivalen a una unidad de origen. " +
            "No hay un botón Consultar. No es una oferta de compra: " +
            "para operar necesitás una cotización en Operaciones.\n\n" +
            "Tasas → Desde y Hacia → Ver la tasa de referencia.",

        ratesHistory:
            "En Tasas, la sección Histórico de tasas muestra la evolución " +
            "del par seleccionado. Podés elegir 7 días, 30 días, 90 días " +
            "o un período Personalizado dentro del último año. " +
            "El gráfico muestra tasas de referencia por fecha, no tus operaciones " +
            "ni precios minuto a minuto.\n\n" +
            "Tasas → Elegir Desde y Hacia → Histórico de tasas → Elegir el período.",

        customRatesHistory:
            "Para consultar fechas concretas, elegí Personalizado y completá " +
            "Desde y Hasta. El período debe estar dentro del último año " +
            "y no puede incluir fechas futuras. En este caso sí tenés que " +
            "tocar Aplicar para consultar el gráfico.\n\n" +
            "Tasas → Elegir el par → Personalizado → Desde y Hasta → Aplicar.",

        operationProblems:
            "Si la pantalla indica que no sabe si una operación se realizó, " +
            "revisá Movimientos y tus saldos antes de iniciar otra. " +
            "Si ofrece reintentar la misma operación, utilizá esa opción. " +
            "El chat no puede confirmar un resultado que no aparece " +
            "en la información disponible.\n\n" +
            "Movimientos → Revisar las operaciones recientes " +
            "→ Dashboard → Comprobar Mis saldos.",

        confirmationEmail:
            "Las operaciones nuevas confirmadas solicitan un correo al email " +
            "con el que te registraste. Si no llega, revisá la bandeja de entrada " +
            "y spam, y comprobá la operación en Movimientos. " +
            "Un fallo del correo no deshace una operación confirmada. " +
            "No repitas la operación solamente para recibir otro correo. " +
            "El chat no consulta el estado de entrega ni reenvía comprobantes.",

        registration:
            "Para registrarte, completá Nombre completo, Correo electrónico, " +
            "Contraseña y Confirmar contraseña. Seguí las indicaciones " +
            "del formulario y tocá Crear cuenta. " +
            "No compartas tus credenciales en el chat.\n\n" +
            "Registro → Completar los datos → Crear cuenta.",

        login:
            "Para entrar a tu cuenta, usá el correo y la contraseña " +
            "con los que te registraste. Completalos únicamente en el formulario " +
            "de acceso, nunca en el chat.\n\n" +
            "Inicio de sesión → Correo electrónico y Contraseña → Iniciar sesión.",

        logout:
            "Para salir de tu cuenta, tocá Cerrar sesión y aceptá la confirmación. " +
            "En pantallas pequeñas, el botón inicial puede mostrarse como Salir.\n\n" +
            "Cerrar sesión o Salir → Confirmar con Cerrar sesión.",

        chatScope:
            "El chat orienta sobre cómo utilizar EscalaPay. " +
            "No ejecuta compras, depósitos, retiros ni cambios en la cuenta. " +
            "Puede responder sobre saldos y movimientos personales únicamente " +
            "cuando el backend incluya el contexto autorizado del usuario. " +
            "No conoce datos que no estén incluidos en ese contexto."
    }
}