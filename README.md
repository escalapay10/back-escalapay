# EscalaPay – Backend 💱

Backend de EscalaPay, una plataforma orientada a la gestión de pagos y operaciones financieras. Este repositorio contiene la aplicación Express, la autenticación de usuarios, la gestión inicial de wallets y balances, los servicios de consulta de tipos de cambio y el cotizador de cambios de moneda, con validación de datos, proveedores externos, fallback y caché en memoria.

## 📑 Índice

- [Tecnologías](#tecnologias)
- [Estructura del proyecto](#estructura-del-proyecto)
- [Requisitos previos](#requisitos-previos)
- [Instalación](#instalacion)
- [Variables de entorno](#variables-de-entorno)
- [Ejecución](#ejecucion)
- [Base de datos y migraciones](#base-de-datos-y-migraciones)
- [Módulo de autenticación](#modulo-de-autenticacion)
- [Módulo Wallet](#modulo-wallet)
- [Servicio de tipos de cambio](#servicio-de-tipos-de-cambio)
- [Historial de tasas para el gráfico](#historial-de-tasas)
- [Cotizador de cambios de moneda](#cotizador)
- [Confirmaciones por correo](#confirmaciones-por-correo)
- [Chatbot](#chatbot)
- [Logger](#logger)
- [Testing](#testing)
- [Estado del proyecto](#estado-del-proyecto)

<a id="tecnologias"></a>

## 🛠️ Tecnologías

- Node.js
- Express
- TypeScript
- PostgreSQL
- dotenv
- Zod para validación de datos.
- Vitest para pruebas automatizadas.
- Supertest para pruebas HTTP de la aplicación.
- JWT para autenticación.
- bcrypt para el manejo seguro de contraseñas.
- decimal.js para cálculos monetarios y redondeo decimal.
- AWS SDK para envío de correos mediante Amazon SES v2.

<a id="estructura-del-proyecto"></a>

## 📁 Estructura del proyecto

```text
src/
├── client/                   # Integraciones con proveedores externos
├── config/                   # Conexión a PostgreSQL y configuración del cotizador
├── database/
│   ├── migrations/            # Migraciones SQL
│   ├── migrate.ts             # Ejecutor de migraciones
│   └── testConnection.ts      # Verificación de conexión a DB
├── errors/                   # Errores del cliente HTTP y del servicio FX
├── middleware/
│   ├── auth.middleware.ts     # Autenticación mediante JWT
│   └── errorHandler.ts       # Manejo centralizado de errores
├── modules/
│   ├── auth/
│   │   ├── controllers/       # Controladores de autenticación
│   │   ├── routes/            # Rutas de autenticación
│   │   ├── schemas/            # Validaciones de autenticación
│   │   └── services/           # Lógica de autenticación
│   ├── chat/                  # Asistente: FAQ, Gemini, OpenRouter y límite por usuario
│   ├── email/
│   │   ├── client/            # Envío mediante Amazon SES
│   │   ├── config/            # Región y remitente
│   │   ├── errors/            # Error interno de envío
│   │   ├── schemas/           # Validación de datos según la operación
│   │   ├── services/          # Función común de confirmación
│   │   ├── templates/         # Layout HTML y contenido de los correos
│   │   └── types/             # Tipos inferidos de los esquemas
│   ├── quotes/
│   │   ├── controllers/       # Respuestas HTTP y errores del cotizador
│   │   ├── repositories/      # Guardado de cotizaciones en PostgreSQL
│   │   ├── routes/            # Ruta protegida de cotizaciones
│   │   ├── schemas/           # Validación del pedido
│   │   └── services/          # Cálculo y creación de cotizaciones
│   └── wallet/
│       ├── controllers/       # Controladores de Wallet
│       ├── routes/            # Rutas de Wallet
│       └── services/           # Lógica de balances
├── schemas/                  # Validaciones compartidas
├── services/
│   └── fxService.ts           # Servicio de tipos de cambio
├── types/                    # Contratos y tipos compartidos
├── utils/                    # Logger, cliente HTTP y caché FX
├── app.ts
└── server.ts

tests/
├── client/
├── middleware/
├── modules/
│   ├── auth/
│   ├── chat/
│   ├── email/
│   ├── quotes/
│   └── wallet/
├── services/
├── utils/
├── app.test.ts
└── tsconfig.json
```

<a id="requisitos-previos"></a>

## 📋 Requisitos previos

Antes de ejecutar el proyecto, es necesario tener instalado:

- Node.js 20 o superior, utilizando una versión compatible con las dependencias instaladas.
- npm
- Git
- PostgreSQL

<a id="instalacion"></a>

## 📦 Instalación

Clonar el repositorio:

```bash
git clone https://github.com/escalapay10/back-escalapay.git
```

Ingresar al directorio del proyecto:

```bash
cd back-escalapay
```

Instalar las dependencias:

```bash
npm install
```

<a id="variables-de-entorno"></a>

## ⚙️ Variables de entorno

Crear un archivo `.env` en la raíz del proyecto, tomando como referencia `.env.example`.

```env
PORT=3000
LOG_LEVEL=info
EXCHANGE_RATE_API_KEY=
FX_CACHE_TTL_MS=300000

QUOTE_FEE_PERCENTAGE=1
QUOTE_TTL_SECONDS=60
QUOTE_MIN_USD=5.00
QUOTE_MIN_EUR=5.00
QUOTE_MIN_ARS=10000.00

AWS_REGION=eu-north-1
AWS_ACCESS_KEY_ID=
AWS_SECRET_ACCESS_KEY=
SES_FROM_EMAIL=

GEMINI_API_KEY=
GEMINI_MODEL=gemini-3.5-flash-lite
OPENROUTER_API_KEY=
OPENROUTER_MODEL=nvidia/nemotron-3.5-lightning:free

DATABASE_URL=
JWT_SECRET=
```

| Variable | Descripción |
|---|---|
| `PORT` | Puerto del servidor. El valor predeterminado es `3000`. |
| `LOG_LEVEL` | Nivel mínimo de logs: `debug`, `info`, `warn` o `error`. Admite `silent` para desactivarlos. El valor predeterminado es `info`. |
| `EXCHANGE_RATE_API_KEY` | Clave necesaria para consultar ExchangeRate-API, el proveedor secundario. |
| `FX_CACHE_TTL_MS` | Tiempo de validez de la caché en milisegundos. Si falta o no es un número positivo y finito, se utilizan `300000` ms, equivalentes a cinco minutos. |
| `QUOTE_FEE_PERCENTAGE` | Porcentaje de comisión del cotizador. El valor predeterminado es `1`, equivalente al 1 %. |
| `QUOTE_TTL_SECONDS` | Vigencia de la cotización en segundos. El valor predeterminado es `60`. |
| `QUOTE_MIN_USD` | Importe mínimo de origen en USD. El valor predeterminado es `5.00`. |
| `QUOTE_MIN_EUR` | Importe mínimo de origen en EUR. El valor predeterminado es `5.00`. |
| `QUOTE_MIN_ARS` | Importe mínimo de origen en ARS. El valor predeterminado es `10000.00`. |
| `AWS_REGION` | Región donde se configuró SES. Para este proyecto se utiliza `eu-north-1` (Estocolmo). |
| `AWS_ACCESS_KEY_ID` | Identificador de la clave de acceso del usuario IAM autorizado para enviar correos. |
| `AWS_SECRET_ACCESS_KEY` | Clave secreta de acceso a AWS. No debe incluirse en el repositorio ni registrarse en logs. |
| `SES_FROM_EMAIL` | Dirección remitente verificada en SES y autorizada por la política IAM. |
| `GEMINI_API_KEY` | Clave de Gemini, utilizada únicamente en el servidor. |
| `GEMINI_MODEL` | Modelo de Gemini. Ejemplo: `gemini-3.5-flash-lite`, sin el prefijo `models/`. |
| `OPENROUTER_API_KEY` | Clave del proveedor de respaldo, utilizada únicamente en el servidor. |
| `OPENROUTER_MODEL` | Modelo gratuito de OpenRouter; debe terminar en `:free`. Su disponibilidad y cuotas dependen del proveedor. |
| `DATABASE_URL` | Cadena de conexión a PostgreSQL. |
| `JWT_SECRET` | Clave secreta utilizada para firmar y verificar los JWT. |

Frankfurter no requiere API key. La clave de ExchangeRate-API se obtiene desde la cuenta del proveedor y debe configurarse en el entorno correspondiente.

El servidor carga las variables del archivo `.env` mediante dotenv.

No subir archivos `.env` ni credenciales reales al repositorio. `.env.example` documenta la configuración sin incluir secretos.

<a id="ejecucion"></a>

## 🚀 Ejecución

En desarrollo:

```bash
npm run dev
```

Para compilar y ejecutar la aplicación:

```bash
npm run build
npm run start
```

### Scripts disponibles

| Comando | Descripción |
|---|---|
| `npm run dev` | Ejecuta el servidor en modo desarrollo utilizando tsx watch. |
| `npm run build` | Compila el código TypeScript. |
| `npm run start` | Ejecuta la versión compilada del servidor. |
| `npm run typecheck` | Verifica los tipos de TypeScript sin generar archivos. |
| `npm run migrate` | Ejecuta las migraciones pendientes de la base de datos. |
| `npm test` | Ejecuta la suite de tests con Vitest. |
| `npm run test:watch` | Ejecuta Vitest en modo observación durante el desarrollo. |

<a id="base-de-datos-y-migraciones"></a>

## 🗄️ Base de datos y migraciones

EscalaPay utiliza PostgreSQL para almacenar la información persistente de la aplicación.

La conexión se centraliza en `src/config/database.ts`, utilizando un pool de conexiones de PostgreSQL.

Las migraciones se encuentran en:

```text
src/database/migrations/
```

El sistema de migraciones permite aplicar cambios estructurales y registrar las migraciones ejecutadas para evitar repetirlas.

### Migraciones implementadas

- `001_create_initial_schema.sql`: creación de la estructura inicial de la base de datos.
- `002_seed_currencies.sql`: inserción de las monedas iniciales.
- `003_seed_initial_balances.sql`: creación de balances iniciales en cero para las wallets existentes.

Las monedas contempladas inicialmente son:

| Código | Moneda |
|---|---|
| USD | Dólar estadounidense |
| EUR | Euro |
| ARS | Peso argentino |

### Ejecutar migraciones

Una vez configurada la conexión a PostgreSQL:

```bash
npm run migrate
```

El ejecutor de migraciones identifica los archivos pendientes, los ejecuta y registra su aplicación en la base de datos.

La migración de balances iniciales es idempotente, por lo que no duplica balances existentes.

<a id="modulo-de-autenticacion"></a>

## 🔐 Módulo de autenticación

El módulo de autenticación permite registrar usuarios, iniciar sesión y consultar el perfil del usuario autenticado.

### Endpoints

| Método | Endpoint | Descripción | Autenticación |
|---|---|---|---|
| POST | `/api/auth/register` | Registro de usuario | No |
| POST | `/api/auth/login` | Inicio de sesión | No |
| GET | `/api/auth/me` | Consulta del perfil autenticado | Sí |

### Registro

**Endpoint:**

```http
POST /api/auth/register
```

Ejemplo de solicitud:

```json
{
  "name": "Usuario Prueba",
  "email": "wallet.test@example.com",
  "password": "WalletTest123"
}
```

Respuesta exitosa:

```json
{
  "message": "Usuario registrado exitosamente",
  "user": {
    "id": "uuid",
    "name": "Usuario Prueba",
    "email": "wallet.test@example.com"
  },
  "token": "jwt"
}
```

El registro crea el usuario y su wallet asociada.

### Inicio de sesión

**Endpoint:**

```http
POST /api/auth/login
```

Ejemplo de solicitud:

```json
{
  "email": "wallet.test@example.com",
  "password": "WalletTest123"
}
```

Respuesta exitosa:

```json
{
  "message": "Inicio de sesión exitoso",
  "user": {
    "id": "uuid",
    "name": "Usuario Prueba",
    "email": "wallet.test@example.com"
  },
  "token": "jwt"
}
```

### Consulta del perfil

**Endpoint:**

```http
GET /api/auth/me
```

Requiere un token JWT válido.

### Autenticación mediante JWT

Las rutas protegidas utilizan JWT enviado mediante el header:

```http
Authorization: Bearer <token>
```

El token tiene una duración de un día.

Actualmente no se implementa refresh token.

Las contraseñas no se exponen en las respuestas de la API.

<a id="modulo-wallet"></a>

## 💰 Módulo Wallet

El módulo Wallet permite consultar los balances asociados a la wallet del usuario autenticado.

Cada usuario tiene una wallet asociada, y esta puede tener balances correspondientes a diferentes monedas.

### Endpoint de consulta de balances

```http
GET /api/wallet/balances
```

<text color="success" weight="medium">Requiere autenticación mediante JWT.</text>

El usuario se identifica a partir del token de autenticación. El Frontend no necesita enviar el `walletId`, evitando que un usuario pueda consultar la wallet de otro usuario mediante el envío de identificadores externos.

### Ejemplo de solicitud

```http
GET http://localhost:3000/api/wallet/balances
```

Header:

```http
Authorization: Bearer <token>
```

### Respuesta exitosa

```json
{
  "walletId": "uuid",
  "balances": [
    {
      "code": "ARS",
      "name": "Peso argentino",
      "symbol": "$",
      "amount": "0.00"
    },
    {
      "code": "EUR",
      "name": "Euro",
      "symbol": "€",
      "amount": "0.00"
    },
    {
      "code": "USD",
      "name": "Dólar estadounidense",
      "symbol": "$",
      "amount": "0.00"
    }
  ]
}
```

### Funcionamiento

- La ruta está protegida mediante middleware de autenticación JWT.
- El usuario se identifica mediante el token.
- Se consulta la wallet asociada al usuario autenticado.
- Se consultan los balances relacionados con la wallet.
- Se contemplan las monedas USD, EUR y ARS.
- Si falta alguno de los balances iniciales, el servicio lo crea con valor cero.
- La creación de balances utiliza una operación idempotente para evitar duplicados.
- Los balances se devuelven junto con la información de la moneda.
- Los montos se manejan como strings en las respuestas para conservar la representación decimal.

### Balances iniciales

Los balances iniciales se crean en cero.

Actualmente no se registra una operación financiera DEPOSIT para inicializar los fondos. El módulo implementa la creación y consulta de balances, mientras que el registro de depósitos y las operaciones financieras pertenecen al alcance de los siguientes hitos.

<a id="servicio-de-tipos-de-cambio"></a>

## 💱 Servicio de tipos de cambio

El servicio `getFxRates(base, targets)` coordina dos proveedores y devuelve las tasas con un formato compartido:

- **[Frankfurter v2](https://frankfurter.dev/):** proveedor principal.
- **[ExchangeRate-API v6](https://www.exchangerate-api.com/docs/standard-requests):** proveedor secundario.

### Flujo de consulta

1. Valida y normaliza la moneda base y las monedas de destino.
2. Elimina destinos duplicados y busca una respuesta vigente en la caché.
3. Si no encuentra una respuesta vigente, consulta Frankfurter.
4. Ante errores HTTP, de red, de timeout o de validación de la respuesta principal, intenta con ExchangeRate-API.
5. Guarda los resultados exitosos en la caché y los devuelve.
6. Si también falla el respaldo, registra el fallo y lanza `FxServiceError`.

La moneda base no puede aparecer entre los destinos. Las solicitudes inválidas se rechazan antes de consultar la caché o los proveedores. Los errores inesperados del código principal se propagan sin activar el fallback.

Las respuestas externas se validan con Zod. Cada cliente comprueba que la moneda base y los destinos recibidos correspondan a la solicitud.

### Cliente HTTP

El cliente reutilizable `httpGet()` utiliza fetch nativo y permite peticiones GET con encabezados adicionales y timeout configurable.

- El timeout predeterminado es de **cuatro segundos por petición**, incluida la lectura de la respuesta.
- Distingue errores HTTP, de red o transferencia, de timeout y de JSON inválido mediante `HttpClientError`.
- Devuelve `unknown` para que cada integración valide la estructura recibida.
- Se permite **un reintento por proveedor**, después de esperar 500 ms, ante errores de red, timeout o estados HTTP `408`, `500`, `502`, `503` y `504`. Si los dos intentos de ambos proveedores agotan su timeout, la consulta puede tardar aproximadamente 17 segundos.

### Caché en memoria

La caché utiliza un `Map` dentro del proceso de Node.js. No requiere PostgreSQL ni servicios adicionales.

- Su duración predeterminada es de **cinco minutos**, configurable mediante `FX_CACHE_TTL_MS`.
- Identifica cada consulta por la moneda base y la combinación completa de destinos, independientemente del orden de estos.
- Guarda resultados exitosos de cualquiera de los proveedores, conservando su origen y fecha.
- No devuelve entradas vencidas: las elimina al consultarlas y limpia las vencidas al guardar nuevos resultados.
- El vencimiento no genera consultas automáticas; la siguiente solicitud obtiene los datos nuevos.
- Se vacía al reiniciar el servidor. Cada instancia del backend mantiene su propia caché.

Una entrada para `EUR → USD, ARS` no se reutiliza para una consulta de `EUR → USD`. La caché es temporal y no reemplaza el historial persistente de tasas.

### Contrato interno

Cada tasa utiliza el contrato `FxRate`:

```typescript
interface FxRate {
    base: string
    quote: string
    rate: number
    date: string
    provider: "frankfurter" | "exchange-rate-api"
}
```

`date` representa la fecha de referencia o actualización informada por el proveedor, no el momento en que nuestro backend realizó la consulta.

Estos proveedores ofrecen tasas de referencia. Realizar una petición nueva no garantiza una cotización de mercado en tiempo real ni fija las condiciones de una operación financiera.

### Endpoint de consulta de tasas

```http
GET /api/rates?from=USD&to=ARS
```

El endpoint consulta un par de monedas mediante el servicio FX, reutilizando la caché y el fallback entre proveedores.

La consulta requiere autenticación mediante JWT. Enviar el encabezado:

```http
Authorization: Bearer <token>
```

Si el token falta, es inválido o venció, el middleware de autenticación responde con HTTP 401.

#### Parámetros de consulta

| Parámetro | Tipo | Descripción |
|---|---|---|
| `from` | string | Moneda de origen. Obligatoria. |
| `to` | string | Moneda de destino. Obligatoria y distinta de la moneda de origen. |

Los códigos deben tener tres letras. Se eliminan los espacios al inicio y al final y se convierten a mayúsculas antes de consultar el servicio.

#### Respuesta exitosa — HTTP 200

Ejemplo ilustrativo:

```json
{
  "from": "USD",
  "to": "ARS",
  "rate": 1050.25,
  "provider": "frankfurter",
  "respondedAt": "2026-11-26T16:30:00.000Z"
}
```

- La respuesta es un objeto directo, sin una propiedad contenedora `data`.
- `rate` es un número e indica cuántas unidades de `to` equivalen a una unidad de `from`. Se conserva el valor numérico recibido del proveedor, sin redondearlo para la presentación.
- `provider` puede ser `frankfurter` o `exchange-rate-api`.
- `respondedAt` es una fecha ISO generada cuando el controlador prepara la respuesta. Indica cuándo respondió EscalaPay, incluso si las tasas provienen de la caché; no representa la fecha de publicación de la tasa ni una nueva consulta al proveedor.

#### Errores del endpoint

| Estado HTTP | `code` | Situación |
|---|---|---|
| 400 | `VALIDATION_ERROR` | Faltan parámetros, su formato es inválido o las monedas de origen y destino son iguales. |
| 503 | `FX_PROVIDERS_UNAVAILABLE` | El servicio no pudo obtener las tasas de ninguno de los proveedores. |

Los errores conocidos de Rates utilizan el formato `{ message, code }`. Por ejemplo:

```json
{
  "message": "Indicá monedas de origen y destino válidas y distintas",
  "code": "VALIDATION_ERROR"
}
```

Los errores inesperados se derivan al middleware general de errores de la aplicación.

<a id="historial-de-tasas"></a>

## 📈 Historial de tasas para el gráfico

El historial consulta Frankfurter v2 y devuelve todos los puntos disponibles del par y período solicitados, ordenados por fecha, junto con un resumen de su evolución.

### Endpoint

```http
GET /api/rates/history?from=USD&to=EUR&startDate=2026-11-23&endDate=2026-11-26
Authorization: Bearer <token>
```

Requiere autenticación mediante el middleware JWT existente. Los parámetros se envían en la URL; la petición no lleva body.

### Parámetros y período permitido

| Parámetro | Tipo | Descripción |
|---|---|---|
| `from` | string | Moneda de origen. |
| `to` | string | Moneda de destino, distinta de la moneda de origen. |
| `startDate` | string | Fecha inicial en formato `YYYY-MM-DD`. |
| `endDate` | string | Fecha final en formato `YYYY-MM-DD`. |

Todos los parámetros son obligatorios. Las monedas se normalizan a mayúsculas y deben tener tres letras; la cobertura del historial depende del proveedor.

- Solo se permiten fechas comprendidas entre el día actual y un año calendario atrás, con ambos límites incluidos.
- El inicio no puede ser posterior al final y no se admiten fechas futuras.
- Los límites se calculan utilizando UTC. Si hoy es 29 de febrero, el límite del año anterior es 28 de febrero.
- Los filtros de 7, 30 y 90 días y el período personalizado utilizan este mismo endpoint, enviando las fechas correspondientes.
- Para un filtro de N días incluyendo hoy, la fecha inicial es hoy menos N − 1 días, porque los extremos son inclusivos.

### Respuesta exitosa — HTTP 200

La respuesta es un objeto directo. Valores ilustrativos:

```json
{
  "from": "USD",
  "to": "EUR",
  "startDate": "2026-11-23",
  "endDate": "2026-11-26",
  "provider": "frankfurter",
  "points": [
    { "date": "2026-11-23", "rate": 0.92 },
    { "date": "2026-11-24", "rate": 0.90 },
    { "date": "2026-11-25", "rate": 0.95 },
    { "date": "2026-11-26", "rate": 0.93 }
  ],
  "summary": {
    "initialRate": 0.92,
    "finalRate": 0.93,
    "minRate": 0.90,
    "maxRate": 0.95,
    "variationPercentage": 1.09
  }
}
```

| Campo | Tipo | Descripción |
|---|---|---|
| `from` / `to` | string | Códigos normalizados de las monedas. Cada tasa indica unidades de destino por una unidad de origen. |
| `startDate` / `endDate` | string | Fechas del período solicitado, no necesariamente las fechas del primer y último punto disponible. |
| `provider` | string | Actualmente `frankfurter`. |
| `points` | array | Todos los puntos disponibles, ordenados de la fecha más antigua a la más reciente. Cada uno contiene `date` como string `YYYY-MM-DD` y `rate` como number. |
| `summary` | object o null | Resumen calculado con los puntos devueltos. Es null cuando no hay datos. |

El resumen contiene:

| Campo | Tipo | Descripción |
|---|---|---|
| `initialRate` | number | Primera tasa disponible. |
| `finalRate` | number | Última tasa disponible. |
| `minRate` | number | Menor tasa del período. |
| `maxRate` | number | Mayor tasa del período. |
| `variationPercentage` | number | Variación porcentual: `(finalRate − initialRate) / initialRate × 100`, redondeada a dos decimales con decimal.js y ROUND_HALF_UP. |

El frontend utiliza `points` para dibujar el gráfico y `summary` para mostrar sus indicadores. Un porcentaje `1.09` representa una suba del 1,09 %; un valor negativo representa una baja.

Las tasas conservan sus valores numéricos; solo se redondea el porcentaje del resumen. El frontend aplica el formato visual, incluidos ceros finales, separadores y el signo de porcentaje.

### Disponibilidad de datos

- No se inventan puntos ni se completan fechas faltantes. Un período de siete días no garantiza siete observaciones.
- Sin datos, se devuelve HTTP 200 con `points: []` y `summary: null`.
- Con un solo punto, inicial, final, mínimo y máximo coinciden y la variación es cero.
- Son tasas de referencia por fecha, no una serie de movimientos minuto a minuto.

Esta consulta utiliza únicamente Frankfurter; no tiene fallback histórico con el plan gratuito de ExchangeRate-API. No sustituye tasas pasadas por tasas actuales ni utiliza la caché de consultas recientes. No requiere PostgreSQL para obtener los datos.

### Errores del historial

| Estado HTTP | `code` | Situación |
|---|---|---|
| 400 | `VALIDATION_ERROR` | Parámetros faltantes o inválidos, monedas iguales, fechas invertidas o fuera del período permitido. |
| 503 | `FX_HISTORY_UNAVAILABLE` | Fallo de la consulta externa o respuesta histórica inválida del proveedor. |

Los errores conocidos utilizan `{ message, code }`. La autenticación puede responder HTTP 401 con el formato del middleware compartido. Los errores inesperados se derivan al manejo general.

Este historial describe la evolución de referencia del proveedor. No es el historial de operaciones del usuario ni el registro persistente de las tasas utilizadas por EscalaPay.

<a id="cotizador"></a>

## 🧮 Cotizador de cambios de moneda

El módulo Quotes calcula las condiciones de un cambio de moneda y las guarda asociadas al usuario autenticado. Devuelve un `quoteId` para identificar la cotización al confirmar una operación.

Crear una cotización no reserva ni modifica saldos. La ejecución de la operación utiliza las condiciones guardadas y se gestiona desde el módulo de operaciones.

### Endpoint

```http
POST /api/quotes
Authorization: Bearer <token>
Content-Type: application/json
```

El usuario se obtiene del JWT mediante el middleware de autenticación existente. No se reciben `userId`, tasas ni comisiones calculadas por el Frontend en el contrato de solicitud.

### Solicitud

```json
{
  "sourceCurrency": "USD",
  "targetCurrency": "EUR",
  "amount": "100.00",
  "mode": "SEND"
}
```

| Campo | Tipo | Descripción |
|---|---|---|
| `sourceCurrency` | string | Moneda que entrega el usuario: USD, EUR o ARS. |
| `targetCurrency` | string | Moneda que recibe, distinta de la moneda de origen. |
| `amount` | string | Importe total de origen, incluida la comisión. Debe ser positivo, con hasta 16 dígitos enteros y un máximo de dos decimales. Se utiliza punto decimal y no se admiten separadores de miles. |
| `mode` | string | Actualmente solo se admite `SEND`: el usuario indica cuánto entrega y el backend calcula cuánto recibe. |

Todos los campos son obligatorios. Los códigos de moneda se normalizan eliminando espacios al inicio y al final y convirtiéndolos a mayúsculas.

### Comisión, mínimos y redondeo

- Comisión predeterminada del **1 %**, configurable y descontada del importe ingresado en la moneda de origen.
- Sin spread comercial propio sobre la tasa de referencia.
- Cálculos con `decimal.js`, conservando la precisión de la tasa utilizada.
- Redondeo a dos decimales con `ROUND_HALF_UP`: al más cercano y, en caso de mitad exacta, hacia arriba.

```text
Comisión = redondear(importe de origen × porcentaje / 100, 2)
Importe a convertir = importe de origen − comisión
Importe recibido = redondear(importe a convertir × tasa, 2)
```

Se redondea primero la comisión y después el importe recibido. Los importes finales se expresan con dos decimales y se comprueba que el resultado sea positivo y esté dentro del rango permitido.

Los mínimos se validan antes de consultar tasas y se aplican sobre el importe total de origen, antes de descontar la comisión:

| Moneda de origen | Mínimo predeterminado |
|---|---|
| USD | `5.00` |
| EUR | `5.00` |
| ARS | `10000.00` |

El cotizador reutiliza el servicio FX, incluida su caché vigente, sus reintentos y el fallback entre proveedores.

### Respuesta exitosa — HTTP 201

La respuesta es un objeto directo y se envía después de guardar correctamente la cotización. Ejemplo ilustrativo:

```json
{
  "quoteId": "550e8400-e29b-41d4-a716-446655440000",
  "mode": "SEND",
  "sourceCurrency": "USD",
  "targetCurrency": "EUR",
  "sourceAmount": "100.00",
  "feePercentage": 1,
  "feeAmount": "1.00",
  "amountToConvert": "99.00",
  "exchangeRate": 0.92,
  "targetAmount": "91.08",
  "provider": "frankfurter",
  "createdAt": "2026-11-26T16:30:00.000Z",
  "expiresAt": "2026-11-26T16:31:00.000Z"
}
```

| Campo | Descripción |
|---|---|
| `quoteId` | Identificador UUID de la cotización guardada. |
| `mode` | `SEND`: el usuario ingresó cuánto desea entregar. |
| `sourceCurrency` / `targetCurrency` | Monedas de origen y destino. |
| `sourceAmount` | Total que se descontaría del saldo de origen, incluida la comisión. |
| `feePercentage` | Porcentaje utilizado; `1` representa 1 %. |
| `feeAmount` | Comisión expresada en la moneda de origen. |
| `amountToConvert` | Importe de origen restante después de descontar la comisión. |
| `exchangeRate` | Unidades de destino por cada unidad de origen, antes de la comisión. |
| `targetAmount` | Importe final que recibiría el usuario. |
| `provider` | `frankfurter` o `exchange-rate-api`. |
| `createdAt` | Fecha ISO de creación de la cotización. |
| `expiresAt` | Fecha ISO hasta la que se mantienen sus condiciones. |

Los importes monetarios son strings con dos decimales. La tasa y el porcentaje son valores numéricos.

La vigencia predeterminada es de **60 segundos**, contados después de obtener la tasa y calcular los importes. `createdAt` no representa la fecha de publicación ni el momento de obtención de la tasa del proveedor.

### Persistencia

`prepareQuote()` valida y calcula las condiciones. `createQuote()` las guarda mediante el repositorio y agrega el identificador devuelto por PostgreSQL.

El repositorio utiliza el pool compartido, una consulta parametrizada y `INSERT ... RETURNING id` sobre `quotes`. Conserva las condiciones y el usuario, dejando `used_at` en NULL al crear el registro. Si el guardado falla, no se devuelve una creación exitosa.

### Errores del cotizador

Los errores conocidos del controlador utilizan el formato `{ message, code }`:

| Estado HTTP | `code` | Situación |
|---|---|---|
| 400 | `SAME_CURRENCY` | Las monedas de origen y destino son iguales. |
| 400 | `QUOTE_AMOUNT_OUT_OF_RANGE` | El importe presente es inválido o el resultado convertido es cero o supera el rango permitido. |
| 400 | `QUOTE_AMOUNT_BELOW_MINIMUM` | El importe es inferior al mínimo configurado para la moneda de origen. |
| 400 | `VALIDATION_ERROR` | Faltan campos o existen otros datos inválidos, como monedas no admitidas o un modo distinto de SEND. |
| 503 | `FX_PROVIDERS_UNAVAILABLE` | No se pudo obtener una tasa válida del servicio FX. |

Ejemplo:

```json
{
  "message": "El importe mínimo para cambiar USD es 5.00",
  "code": "QUOTE_AMOUNT_BELOW_MINIMUM"
}
```

La autenticación responde HTTP 401 cuando el token falta, es inválido o venció, con el formato del middleware compartido. Los errores inesperados, incluidos los de persistencia, se derivan al middleware general.

<a id="confirmaciones-por-correo"></a>

## ✉️ Confirmaciones por correo

El módulo Email prepara confirmaciones para **BUY, DEPOSIT y WITHDRAWAL** y las envía mediante Amazon SES v2. Utiliza una única función interna, `sendOperationConfirmation()`, que valida los datos y selecciona la plantilla correspondiente.

No expone un endpoint público de envío. No calcula tasas o comisiones, no consulta saldos y no ejecuta operaciones financieras.

### Configuración de Amazon SES

1. Configurar SES en la región indicada por `AWS_REGION`.
2. Verificar la dirección utilizada en `SES_FROM_EMAIL`.
3. Configurar las credenciales del usuario IAM con permiso `ses:SendEmail`, restringido al remitente autorizado.
4. Cargar las variables en el entorno local o en Railway. El cliente oficial de AWS obtiene las credenciales del entorno.

Las identidades verificadas y el acceso de sandbox o producción pertenecen a cada región. Mientras SES esté en **sandbox**, los destinatarios también deben estar verificados, salvo los destinos del simulador de SES. Para enviar a usuarios con direcciones no verificadas se debe obtener acceso de producción en esa región.

### Función de integración

```typescript
import { sendOperationConfirmation } from "./modules/email/services/email.service.js"
```

La ruta del import se adapta a la ubicación del módulo consumidor. La función recibe un objeto, valida su estructura con Zod y devuelve `Promise<boolean>`:

| Resultado | Significado |
|---|---|
| `true` | SES aceptó el mensaje y devolvió un identificador. No garantiza entrega en la bandeja de entrada. |
| `false` | Los datos eran inválidos o no se pudo confirmar el envío. El servicio registra el problema sin propagarlo al consumidor. |

El destinatario y el nombre deben obtenerse del usuario registrado. Los importes, monedas y fechas deben provenir de la operación confirmada, no de datos arbitrarios reenviados por el Frontend.

### Datos comunes

| Campo | Tipo | Descripción |
|---|---|---|
| `type` | string | Tipo de operación: `BUY`, `DEPOSIT` o `WITHDRAWAL`. No se admite `EXCHANGE`. |
| `to` | string | Dirección del destinatario. |
| `userName` | string | Nombre del usuario. |
| `transactionId` | string | Identificador de la operación registrada. |
| `completedAt` | string ISO | Fecha de confirmación de la operación, con zona horaria. Si se obtiene como Date, convertirla mediante `.toISOString()`. |

Los importes se reciben como strings con punto decimal y exactamente dos decimales. Las monedas admitidas son USD, EUR y ARS.

### Comprobante de compra de divisas

Para `BUY`, se utilizan las condiciones de la cotización que efectivamente se consumió:

```typescript
await sendOperationConfirmation({
    type: "BUY",
    to: "usuario@example.com",
    userName: "Usuario de prueba",
    transactionId: "550e8400-e29b-41d4-a716-446655440001",
    completedAt: "2026-12-05T16:30:00.000Z",
    quoteId: "550e8400-e29b-41d4-a716-446655440000",
    sourceCurrency: "USD",
    targetCurrency: "EUR",
    sourceAmount: "100.00",
    feePercentage: 1,
    feeAmount: "1.00",
    amountToConvert: "99.00",
    exchangeRate: 0.92,
    targetAmount: "91.08",
    provider: "frankfurter"
})
```

Los valores son ilustrativos. Además de los campos comunes, la compra requiere:

| Campo | Tipo | Descripción |
|---|---|---|
| `quoteId` | string UUID | Cotización utilizada para ejecutar la compra. |
| `sourceCurrency` / `targetCurrency` | string | Moneda utilizada para pagar y moneda comprada. |
| `sourceAmount` | string | Total descontado, incluida la comisión. |
| `feePercentage` | number | Porcentaje aplicado; `1` significa 1 %. |
| `feeAmount` | string | Comisión incluida, expresada en la moneda de origen. |
| `amountToConvert` | string | Importe de origen que se convirtió después de descontar la comisión. |
| `exchangeRate` | number | Tasa guardada y utilizada en la compra. |
| `targetAmount` | string | Importe acreditado en la moneda comprada. |
| `provider` | string | `frankfurter` o `exchange-rate-api`. |

El módulo genera el comprobante con esos valores: no consulta nuevamente FX ni recalcula los importes. La fecha de confirmación corresponde a la operación, no al vencimiento de la cotización.

### Confirmaciones de depósito y retiro

Para `DEPOSIT` y `WITHDRAWAL` se utiliza una moneda y un importe:

```typescript
await sendOperationConfirmation({
    type: "WITHDRAWAL",
    to: "usuario@example.com",
    userName: "Usuario de prueba",
    transactionId: "550e8400-e29b-41d4-a716-446655440002",
    completedAt: "2026-12-05T16:30:00.000Z",
    currency: "USD",
    amount: "100.00"
})
```

Para un depósito, utilizar `type: "DEPOSIT"` con la misma estructura. `amount` representa el importe efectivamente acreditado en un depósito o descontado en un retiro. La plantilla adapta el asunto, el título y la descripción del importe.

### Presentación y envío

- Layout HTML compartido con la identidad visual de Escala Pay y una versión alternativa de texto.
- Plantilla de compra con detalle de pago, comisión, conversión, tasa, proveedor e identificadores.
- Plantilla de depósito y retiro con el importe y los datos de la operación.
- Escape de los valores variables incluidos en HTML.
- Envío UTF-8 mediante el cliente oficial `@aws-sdk/client-sesv2`.
- Un intento por envío (`maxAttempts: 1`), sin reintentos automáticos para evitar duplicaciones por fallos ambiguos de comunicación.
- `EmailSendError` conserva la causa original del fallo y utiliza el código interno `EMAIL_SEND_FAILED`. El servicio devuelve false y registra metadatos, sin incluir el destinatario ni el contenido del correo.

### Integración con operaciones

Backend 1 debe invocar la función **después del COMMIT exitoso**, fuera de la transacción que modifica saldos. Un fallo del correo no debe deshacer la operación ni convertir su respuesta en un error de negocio.

La función no verifica por sí misma que la operación exista o esté confirmada: esa garantía corresponde al módulo que la invoca. Tampoco deduplica por `transactionId`; al devolver una operación anterior por idempotencia, el consumidor no debe disparar nuevamente la notificación.

<a id="chatbot"></a>

## 🤖 Chatbot

Asistente informativo de EscalaPay. Responde primero mediante FAQ locales; si no reconoce la pregunta, utiliza Gemini y luego OpenRouter como respaldo.

```http
POST /api/chat
Authorization: Bearer <token>
Content-Type: application/json
```

Solicitud:

```json
{
  "message": "¿Qué monedas puedo utilizar?"
}
```

Respuesta HTTP 200:

```json
{
  "reply": "Las monedas disponibles en la wallet son USD, EUR y ARS.",
  "provider": "faq"
}
```

`provider` puede ser `faq`, `gemini` u `openrouter`. El backend construye siempre este formato; el frontend debe mostrar `reply` como texto.

### Uso y límites

- Solo se admite `message`: string obligatorio, no vacío después de `trim()` y con máximo de **250 según `message.length`**. Un emoji como 😀 cuenta dos. Se rechazan campos adicionales, incluidos roles y `userId`.
- Máximo **cinco solicitudes en cualquier ventana de 60 segundos por usuario autenticado**, incluidas las respuestas FAQ y los mensajes inválidos. No se envía `Retry-After`.
- El contador está en memoria: se reinicia con el proceso y cada instancia del backend mantiene el suyo.
- Las FAQ utilizan la comisión y vigencia actuales del cotizador. No necesitan credenciales de IA para responder preguntas reconocidas.
- Configurar clave y modelo de cada proveedor en el entorno. Gemini permite un único reintento ante fallos transitorios, con espera de un segundo; OpenRouter realiza un intento. Cada petición dispone de hasta cuatro segundos, limitada también por el presupuesto global de **15 segundos**. El timeout acordado para el frontend es de **20 segundos solo para Chat**.
- El chat no ejecuta operaciones ni consulta balances o movimientos personales. Las instrucciones de sistema se definen en backend y se envían separadas del mensaje del usuario.
- Cada petición es independiente: no se guardan conversaciones ni se envía al modelo el historial visual que mantenga el frontend.

### Errores

| HTTP | `code` | Situación |
|---|---|---|
| 400 | `VALIDATION_ERROR` | Body o mensaje inválidos. |
| 429 | `RATE_LIMIT_EXCEEDED` | Se superaron cinco solicitudes por minuto. |
| 503 | `CHAT_UNAVAILABLE` | No hay una FAQ adecuada y los proveedores no entregaron una respuesta utilizable dentro del presupuesto. |
| 500 | `INTERNAL_SERVER_ERROR` | Error inesperado, gestionado por el middleware compartido. |

Los errores conocidos incluyen `message` y `code`. La autenticación utiliza las respuestas 401 del middleware JWT existente. Los timeouts limitan la espera del backend; no garantizan un tiempo exacto de respuesta observado desde el navegador.

<a id="logger"></a>

## 📝 Logger

El Logger centralizado genera registros JSON con fecha ISO, nivel, mensaje y contexto adicional. El servicio FX lo utiliza para registrar fallos y el uso del proveedor de respaldo.

- `debug` e `info` escriben en stdout.
- `warn` y `error` escriben en stderr.
- El nivel mínimo se configura mediante `LOG_LEVEL`.
- Oculta valores de propiedades sensibles, como `password`, `token` y `apiKey`.
- Oculta la clave incluida en el formato de URL de ExchangeRate-API utilizado por la integración.
- Contempla la serialización de errores, valores BigInt y referencias circulares o repetidas.

La sanitización es una protección adicional: no se deben registrar credenciales, datos bancarios, información completa de tarjetas ni respuestas externas completas. No detecta cualquier secreto incluido en un texto arbitrario.

<a id="testing"></a>

## 🧪 Testing

Las pruebas utilizan Vitest y se encuentran en `tests/`.

Incluyen:

- Aplicación y middleware de errores.
- Logger.
- Cliente HTTP.
- Clientes de proveedores.
- Servicio FX.
- Caché.
- Autenticación.
- Middleware de autenticación JWT.
- Servicio Wallet.
- Controlador Wallet.
- Endpoint de Rates: respuesta exitosa, rechazo de monedas iguales y fallo de proveedores, con el servicio FX simulado.
- Cotizador: cálculo decimal, redondeo, validación del pedido, mínimos, vigencia, creación con guardado simulado y errores del servicio.
- Endpoint de Quotes: respuesta autenticada, asociación al usuario del JWT, códigos de error y rechazo de solicitudes sin token, con el servicio simulado.
- Historial de tasas: límites de fechas, consulta y ordenamiento del proveedor, cálculo del resumen, períodos sin datos y endpoint protegido con JWT, utilizando mocks de las capas externas correspondientes.
- Correo: envío de texto y HTML con SES simulado, selección de plantilla para BUY, DEPOSIT y WITHDRAWAL, contenido del comprobante, escape de HTML, rechazo de datos incompletos o tipos no admitidos y manejo de fallos sin propagarlos a la operación.
- Chat: validación, límite por usuario, FAQ, reintento y respaldo, cancelación global y endpoint protegido, con proveedores simulados.

Las consultas externas se simulan y las pruebas de timeout y vencimiento utilizan temporizadores simulados, sin esperar los tiempos reales.

### Ejecutar todos los tests

```bash
npm test
```

### Comprobar los tipos

```bash
npm run typecheck
```

Los tests tienen una configuración de TypeScript independiente porque están fuera de `src`. Para comprobar sus tipos:

```bash
npx tsc --project tests/tsconfig.json --noEmit
```

<a id="estado-del-proyecto"></a>

## 📍 Estado del proyecto

### Implementado

- Configuración inicial de Express y TypeScript.
- Configuración de variables de entorno.
- Manejo centralizado de errores.
- Logger centralizado con sanitización.
- Cliente HTTP reutilizable con timeout y errores identificables.
- Integración con Frankfurter y ExchangeRate-API.
- Validación de datos con Zod y normalización al contrato compartido `FxRate`.
- Servicio FX con fallback y caché en memoria.
- Consulta de tasas mediante `GET /api/rates`, con validación de parámetros y respuesta acordada para el Frontend.
- Evolución histórica mediante `GET /api/rates/history`, con puntos ordenados, resumen del período y consultas limitadas al último año.
- Cotizador mediante `POST /api/quotes`, protegido con JWT, con cálculo decimal, comisión y mínimos configurables, vigencia y repositorio de guardado.
- Servicio interno de confirmaciones por correo con Amazon SES, validación por operación y plantillas HTML y texto para BUY, DEPOSIT y WITHDRAWAL.
- Chatbot informativo mediante `POST /api/chat`, con JWT, límite por usuario, FAQ locales y respaldo Gemini/OpenRouter.
- Configuración de PostgreSQL.
- Sistema de migraciones de base de datos.
- Creación y persistencia de usuarios.
- Registro e inicio de sesión.
- Autenticación mediante JWT.
- Middleware de autenticación para rutas protegidas.
- Creación de wallet asociada al usuario.
- Creación de balances iniciales en USD, EUR y ARS.
- Consulta autenticada de balances mediante `GET /api/wallet/balances`.
- Configuración de CORS para integración con el Frontend, incluyendo entorno local y previews de Vercel.
- Despliegue del Backend.
- Pruebas automatizadas de los módulos implementados.

### Pendientes

- Estandarización de los códigos de error de API.
- Implementación de operaciones financieras.
- Registro de transacciones y ledger.
- Depósitos, compras, ventas y operaciones de cambio.
- Reglas de cálculo, comisiones, precisión y atomicidad de operaciones.
- Persistencia de las tasas utilizadas por EscalaPay, según la coordinación del equipo, independiente del historial del proveedor para el gráfico.
