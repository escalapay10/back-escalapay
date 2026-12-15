
# ESCALAPAY — Backend 💱

**Node.js · Express · TypeScript · PostgreSQL · JWT · Tests**

Backend de **EscalaPay**, una billetera digital multimoneda orientada a la consulta de tasas de referencia, generación de cotizaciones y ejecución de operaciones financieras **simuladas** dentro de una billetera.

Expone una API REST construida con Node.js, Express y TypeScript, persiste información en PostgreSQL, autentica usuarios mediante JWT, consulta proveedores externos de tasas y solicita confirmaciones de operación a una Vercel Function que envía los correos mediante Amazon SES.

> [!IMPORTANT]
> **Alcance financiero:** los depósitos y retiros implementados modifican los saldos internos de la billetera como operaciones simuladas. Este backend no integra recaudo, desembolso ni procesamiento de pagos reales. Las tasas de los proveedores son referencias y no constituyen una oferta de mercado vinculante.

> [!NOTE]
> Este README describe el código revisado y sus contratos. Los valores configurables indicados como predeterminados corresponden a la configuración observada. La disponibilidad de servicios externos, credenciales, despliegues y entornos productivos depende de la configuración externa y no se presume por estar documentada aquí.

---

## 📑 Contenido

1. [Presentación del proyecto](#1-presentación-del-proyecto)
2. [Stack tecnológico y versiones](#2-stack-tecnológico-y-versiones)
3. [Arquitectura y estructura](#3-arquitectura-y-estructura)
4. [Requisitos previos e instalación](#4-requisitos-previos-e-instalación)
5. [Variables de entorno](#5-variables-de-entorno)
6. [Scripts y herramientas](#6-scripts-y-herramientas)
7. [Base de datos y migraciones](#7-base-de-datos-y-migraciones)
8. [Autenticación y seguridad](#8-autenticación-y-seguridad)
9. [API REST](#9-api-rest)
10. [Módulo Wallet](#10-módulo-wallet)
     - [Depósitos y retiros](#104-depósitos-y-retiros)
11. [Módulo Rates](#11-módulo-rates)
12. [Módulo Quotes (cotizaciones)](#12-módulo-quotes-cotizaciones)
13. [Flujo de compra](#13-flujo-de-compra)
14. [Historial de transacciones](#14-historial-de-transacciones)
15. [Confirmaciones por correo](#15-confirmaciones-por-correo)
16. [Manejo de errores](#16-manejo-de-errores)
17. [Logger](#17-logger)
18. [Pruebas y validaciones](#18-pruebas-y-validaciones)
19. [Despliegue](#19-despliegue)
20. [Integración Backend–Frontend](#20-integración-backendfrontend)
21. [Reglas de negocio](#21-reglas-de-negocio)
22. [Alcance, limitaciones y pendientes](#22-alcance-limitaciones-y-pendientes)
23. [Glosario](#23-glosario)
24. [Chatbot informativo](#24-chatbot-informativo)

---

## 1. Presentación del proyecto

EscalaPay es una billetera digital multimoneda orientada a la consulta de tasas de cambio, la generación de cotizaciones y la gestión de operaciones financieras simuladas.

El backend expone una API REST con Node.js, Express y TypeScript; persiste en PostgreSQL, autentica con JWT, consulta tasas de referencia a proveedores externos y prepara los datos de las confirmaciones de operación. Una función del proyecto frontend, alojada en Vercel, construye los correos y los envía mediante Amazon SES.

El alcance actual contempla tres monedas almacenadas en la billetera:

- **USD:** dólar estadounidense.
- **EUR:** euro.
- **ARS:** peso argentino.

El módulo de cotizaciones admite únicamente el modo `SEND`: el usuario indica cuánto entrega en la moneda de origen y el backend calcula cuánto recibe en la moneda destino.

El chatbot orienta sobre el uso de EscalaPay mediante una guía central, FAQ locales y proveedores de IA. Explica los recorridos de las pantallas con instrucciones breves y flechas. Para consultas personales, el backend puede aportar los saldos y las últimas operaciones del usuario autenticado como contexto de solo lectura. El chat no ejecuta operaciones ni modifica datos.

### Consideraciones importantes

- **Alcance financiero:** los depósitos y retiros implementados son operaciones simuladas dentro de la billetera. Este backend no representa una integración de recaudo ni desembolso de dinero real, ni procesa pagos.

- **Tasas de referencia:** las tasas provienen de Frankfurter (principal) y ExchangeRate-API (secundario). Una consulta de tasa no garantiza una cotización de mercado ni fija condiciones de una operación; para ejecutar una compra debe usarse una cotización persistida por el módulo Quotes.

- **Cotizar no es comprar:** `POST /api/quotes` solo calcula y persiste condiciones; el movimiento de saldo lo ejecuta `POST /api/transactions` sobre una cotización vigente y no utilizada.

- **Correo:** que SES acepte un mensaje no garantiza que el correo llegue a la bandeja de entrada; la entrega final depende de SES, de la cuenta AWS y de los sistemas receptores.

- **Historial de tasas ≠ historial de transacciones:** `GET /api/rates/history` devuelve puntos de referencia de mercado por fecha; `GET /api/transactions` devuelve las operaciones del usuario.

---

## 2. Stack tecnológico y versiones

Las versiones indicadas corresponden a los rangos declarados en `package.json`. Los rangos con `^` expresan compatibilidad semántica; no representan necesariamente la versión exacta instalada en cada entorno.

| Componente | Versión declarada | Uso |
|---|---|---|
| Node.js | No se declara una versión mínima en el campo `engines` de `package.json` | Entorno de ejecución |
| Express | `^5.3.0` | Construcción de la API REST (Express 5) |
| TypeScript | `^7.0.2` (devDependency) | Tipado estático; compilación con `tsc` |
| pg | `^8.23.1` | Pool de conexiones y consultas PostgreSQL |
| jsonwebtoken | `^9.0.3` | Firma y verificación de JWT |
| bcrypt | `^6.0.0` | Hash de contraseñas (costo 10) |
| Zod | `^4.6.7` | Validación de entradas y de respuestas externas |
| decimal.js | `^10.6.0` | Cálculos monetarios con redondeo `ROUND_HALF_UP` |
| cors | `^2.8.6` | Control de orígenes permitidos |
| dotenv | `^18.0.10` | Carga de variables de entorno |
| Vitest | `^4.1.12` (4.1.12 observado en la ejecución) | Pruebas automatizadas |
| Supertest | `^7.3.2` (devDependency) | Pruebas HTTP de endpoints |
| tsx | `^4.23.15` (devDependency) | Ejecución de TypeScript en desarrollo y migraciones |

### 2.1 Configuración de herramientas

- **`tsconfig.json`:** `target ES2022`, `module` y `moduleResolution` `NodeNext`, `rootDir ./src`, `outDir ./dist`, `strict`, `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`, `verbatimModuleSyntax`, `skipLibCheck`; `types: ["node"]`; incluye solo `src/` y excluye `node_modules` y `dist`.

- **`vitest.config.ts`:** entorno `node`; incluye `tests/**/*.test.ts`. No hay configuración de cobertura.

- **`tests/tsconfig.json`:** configuración independiente para los archivos de prueba (usada por el comando documentado `npx tsc --project tests/tsconfig.json --noEmit`).

- **`package.json`:** `"type": "module"` (ESM) y scripts listados en la sección 6.

## 3. Arquitectura y estructura

### 3.1 Patrón de capas

El backend separa responsabilidades por módulo. En cada módulo, las rutas declaran los endpoints y el middleware de autenticación; los controladores validan las solicitudes con Zod y traducen los errores a respuestas HTTP; los servicios contienen la lógica de negocio y el acceso a SQL dentro de transacciones.

El módulo `Quotes` incorpora un repositorio dedicado. Las integraciones de tasas y chat tienen clientes propios; el módulo Email utiliza el cliente HTTP compartido para solicitar el envío a Vercel. Las plantillas y la integración directa con SES pertenecen al proyecto frontend. El manejo de errores y el logger son componentes transversales.

### 3.2 Árbol de directorios real

La siguiente estructura representa la organización del proyecto:

```text
back-escalapay/
├── src/
│   ├── app.ts                         # Express, CORS, montaje de rutas y /health
│   ├── server.ts                      # dotenv + app.listen(PORT)
│   ├── config/
│   │   └── database.ts                # Pool de PostgreSQL (DATABASE_URL o DB_*)
│   ├── database/
│   │   ├── migrate.ts                 # Ejecutor de migraciones pendientes
│   │   ├── testConnection.ts           # Script de prueba de conexión
│   │   └── migrations/
│   │       ├── 001_create_initial_schema.sql
│   │       ├── 002_seed_currencies.sql
│   │       ├── 003_seed_initial_balances.sql
│   │       ├── 004_create_quotes_table.sql
│   │       ├── 005_create_transactions_and_ledger.sql
│   │       ├── 006_add_ledger_entry_type.sql
│   │       └── 007_add_transaction_wallet_integrity.sql
│   ├── errors/
│   │   └── HttpClientError.ts
│   ├── middleware/
│   │   ├── auth.middleware.ts          # authenticateToken (JWT)
│   │   └── errorHandler.ts             # AppError + manejador global
│   ├── modules/
│   │   ├── auth/                       # controllers, routes, schemas, services
│   │   ├── chat/                       # client, config, controllers, errors,
│   │   │                               # knowledge, middleware, prompts, routes, schemas,
│   │   │                               # services, types, utils
│   │   ├── email/
│   │   │   ├── config/
│   │   │   │   └── email.config.ts      # URL, secreto y timeout de la función
│   │   │   ├── schemas/
│   │   │   │   └── email.schema.ts      # Body por operación y respuesta de Vercel
│   │   │   └── services/
│   │   │       ├── email.service.ts     # Validación y solicitud HTTP a Vercel
│   │   │       └── operation-notification.service.ts # Datos del usuario y cotización
│   │   ├── quotes/                     # config, controllers, errors,
│   │   │                               # repositories, routes, schemas,
│   │   │                               # services, types
│   │   ├── rates/                      # client, controllers, errors,
│   │   │                               # routes, schemas, services,
│   │   │                               # types, utils
│   │   └── wallet/                     # controllers, routes, schemas, services
│   ├── types/
│   │   └── httpClient.types.ts
│   └── utils/
│       ├── httpClient.ts               # GET/POST, timeout y cancelación; reintentos en GET
│       └── logger.ts                   # Logger JSON con sanitización
├── tests/
│   ├── middleware/
│   ├── modules/
│   │   ├── auth/
│   │   ├── chat/
│   │   ├── email/
│   │   │   ├── email.service.test.ts
│   │   │   └── operation-notification.service.test.ts
│   │   ├── quotes/
│   │   ├── rates/
│   │   └── wallet/
│   ├── utils/
│   ├── app.test.ts
│   └── tsconfig.json
├── docs/                               # Documentación adicional del equipo
├── .env.example
├── package.json
├── tsconfig.json
├── vitest.config.ts
└── README.md
```

El árbol refleja la estructura de carpetas y archivos identificada en el código documentado.

### 3.3 Módulos y responsabilidades

| Módulo | Responsabilidad |
|---|---|
| `auth` | Registro, inicio de sesión, consulta del usuario autenticado y generación de JWT. |
| `wallet` | Saldos, depósitos, retiros, compras (`BUY`), historial de transacciones y servicios de contexto de solo lectura para Chat. |
| `quotes` | Validación, cálculo de cotizaciones (comisión y redondeo) y persistencia. |
| `rates` | Tasas actuales con fallback, caché en memoria, historial de tasas y clientes HTTP de proveedores. |
| `email` | Preparación y validación de los datos de confirmación, y solicitud autenticada a la Vercel Function que envía mediante SES. |
| `chat` | Guía de uso de la aplicación compartida entre FAQ e IA, contexto personal de solo lectura, Gemini, respaldo OpenRouter y límite por usuario. |
| `middleware` | Autenticación JWT y manejo centralizado de errores. |
| `database` | Migraciones SQL y ejecutor de migraciones. |
| `utils / types` | Cliente HTTP reutilizable, tipos relacionados y logger con sanitización. |
| `errors` | Error tipado del cliente HTTP (`HttpClientError`). |

### 3.4 Montaje de rutas (`src/app.ts`)

La aplicación monta los módulos mediante los siguientes prefijos:

| Montaje | Archivo | Endpoints resultantes |
|---|---|---|
| `app.get("/health")` | `app.ts` | `GET /health` |
| `app.use("/api/auth", authRoutes)` | `auth.routes.ts` | `POST /api/auth/register`, `POST /api/auth/login`, `GET /api/auth/me` |
| `app.use("/api", walletRoutes)` | `wallet.routes.ts` | `GET /api/wallet/balances`, `POST /api/deposits`, `POST /api/withdrawals` |
| `app.use("/api/rates", ratesRoutes)` | `rates.routes.ts` | `GET /api/rates`, `GET /api/rates/history` |
| `app.use("/api/quotes", quoteRoutes)` | `quotes.routes.ts` | `POST /api/quotes` |
| `app.use("/api/transactions", transactionRoutes)` | `transaction.routes.ts` | `GET /api/transactions`, `POST /api/transactions` |
| `app.use("/api/chat", chatRoutes)` | `chat.routes.ts` | `POST /api/chat` |
| `app.use(errorHandler)` | `errorHandler.ts` | Manejador global de errores al final de la cadena. |

> **Nota de integración:** las rutas de billetera se montan en `/api` y declaran internamente `/wallet/balances`, `/deposits` y `/withdrawals`. Por eso, la URL pública de consulta de saldos es `GET /api/wallet/balances`.

### 3.5 CORS

La configuración CORS identificada contempla:

- **Orígenes permitidos:**
  - `http://localhost:5173` (entorno local).
  - `https://frontend-escalapay.vercel.app` (origen declarado en la configuración).

- **Solicitudes sin encabezado `Origin`:** se admiten, por ejemplo, las realizadas mediante herramientas de backend o `curl`.

- **Métodos permitidos:** `GET`, `POST` y `OPTIONS`.

- **Encabezados permitidos:** `Authorization` y `Content-Type`.

- **Origen no permitido:** produce el error del middleware CORS `Origin not allowed by CORS`, que termina en el manejador global con HTTP `500 INTERNAL_SERVER_ERROR`. No existe una respuesta `403` específica de CORS.

> **Nota:** los orígenes indicados corresponden al código revisado. No se verificó el estado del despliegue del frontend; por tanto, su disponibilidad no se presume por estar documentada aquí.

---

## 4. Requisitos previos e instalación

### 4.1 Requisitos previos

Antes de instalar y ejecutar el backend, se necesitan los siguientes componentes:

| Requisito | Descripción |
|---|---|
| Node.js y npm | Entorno de ejecución y administración de dependencias. El repositorio no declara un campo `engines` en `package.json`, por lo que no fija una versión mínima oficial. |
| Git | Para clonar y gestionar el repositorio. |
| PostgreSQL | Base de datos accesible desde el entorno de ejecución. |
| Conexión a Internet | Necesaria para consultar los proveedores de tasas, los proveedores de IA y la función de correo. |
| Función de correo en Vercel | Necesaria para enviar confirmaciones: configurar su URL y el secreto compartido en el backend. La región, las credenciales AWS y el remitente verificado se configuran en el proyecto que ejecuta la función. |
| Clave de ExchangeRate-API | Necesaria si se quiere habilitar el proveedor secundario de tasas. |

### 4.2 Clonar el repositorio

```bash
git clone https://github.com/escalapay10/back-escalapay.git
```

### 4.3 Ingresar al proyecto

```bash
cd back-escalapay
```

### 4.4 Instalar dependencias

```bash
npm install
```

### 4.5 Configurar variables de entorno

Crear el archivo `.env` a partir del archivo de ejemplo.

**En Windows (PowerShell):**

```powershell
Copy-Item .env.example .env
```

**En Linux o macOS:**

```bash
cp .env.example .env
```

Después, editar `.env` y configurar los valores correspondientes a la conexión PostgreSQL, los secretos y los servicios externos que se vayan a utilizar.

> **Importante:** no subir el archivo `.env` a GitHub. Debe contener únicamente credenciales y valores propios del entorno local o de despliegue.

### 4.6 Ejecutar las migraciones

```bash
npm run migrate
```

Este comando ejecuta las migraciones SQL pendientes del proyecto.

### 4.7 Iniciar el servidor en desarrollo

```bash
npm run dev
```

El servidor se inicia en modo desarrollo mediante `tsx watch`, según el script declarado en `package.json`.

## 5. Variables de entorno

El backend utiliza variables de entorno para configurar el servidor, la conexión a PostgreSQL, la autenticación, las tasas de cambio, las cotizaciones, el servicio de correo electrónico y los proveedores de IA del chatbot.

Los valores de `.env.example` son referencias de configuración y no contienen credenciales reales. El archivo `.env` está excluido del repositorio mediante `.gitignore`.

### 5.1 Archivo de ejemplo

La siguiente estructura corresponde al archivo `.env.example`:

```env
# SERVER
PORT=3000
LOG_LEVEL=info

# EXCHANGE RATE API
EXCHANGE_RATE_API_KEY=

# DATABASE
DB_HOST=localhost
DB_PORT=5432
DB_USER=postgres
DB_PASSWORD=
DB_NAME=escalapay_dev
DATABASE_URL=

# AUTHENTICATION
JWT_SECRET=

# FX CACHE
FX_CACHE_TTL_MS=300000

# QUOTE
QUOTE_FEE_PERCENTAGE=1
QUOTE_TTL_SECONDS=60
QUOTE_MIN_USD=5.00
QUOTE_MIN_EUR=5.00
QUOTE_MIN_ARS=10000.00

# EMAIL FUNCTION
EMAIL_FUNCTION_URL=
EMAIL_FUNCTION_SECRET=

# AI CHAT - GEMINI / OPENROUTER
GEMINI_API_KEY=
GEMINI_MODEL=
OPENROUTER_API_KEY=
OPENROUTER_MODEL=
```

### 5.2 Variables del servidor y registro

| Variable | Propósito | Requerida | Valor predeterminado | Formato y observaciones |
|---|---|---|---|---|
| `PORT` | Puerto del servidor HTTP. | No | `3000` (`server.ts`) | Número. |
| `LOG_LEVEL` | Nivel mínimo de logs: `debug`, `info`, `warn`, `error` o `silent`. | No | `info` | Cadena. `silent` desactiva los logs; un valor desconocido actúa como `info`. |

### 5.3 Variables de conexión a PostgreSQL

`DATABASE_URL` tiene prioridad sobre la configuración individual `DB_*`. Si no se proporciona, se utilizan las variables de conexión individuales.

| Variable | Propósito | Requerida | Valor de referencia | Formato y seguridad |
|---|---|---|---|---|
| `DATABASE_URL` | Cadena de conexión PostgreSQL. Tiene prioridad sobre `DB_*`. | Alternativa a `DB_*`. | Vacío en el ejemplo. | Connection string. No exponer en logs ni en el repositorio. |
| `DB_HOST` | Host de PostgreSQL cuando no existe `DATABASE_URL`. | Sí, sin `DATABASE_URL`. | `localhost` | Texto. |
| `DB_PORT` | Puerto de PostgreSQL. | Sí, sin `DATABASE_URL`. | `5432` | Numérico (`Number()`). |
| `DB_USER` | Usuario de PostgreSQL. | Sí, sin `DATABASE_URL`. | `postgres` | Texto. |
| `DB_PASSWORD` | Contraseña de PostgreSQL. | Sí, sin `DATABASE_URL`. | Vacío en el ejemplo. | Secreto: nunca incluirlo en el repositorio ni en logs. |
| `DB_NAME` | Nombre de la base de datos. | Sí, sin `DATABASE_URL`. | `escalapay_dev` | Texto. |

### 5.4 Variables de autenticación

| Variable | Propósito | Requerida | Valor predeterminado | Formato y seguridad |
|---|---|---|---|---|
| `JWT_SECRET` | Secreto utilizado para firmar y verificar los JWT. | Sí | Sin valor predeterminado documentado. | Cadena larga y aleatoria. Es un secreto crítico; si falta, el middleware responde con HTTP 500. |

### 5.5 Variables de proveedores de tasas y caché

| Variable | Propósito | Requerida | Valor predeterminado | Formato y seguridad |
|---|---|---|---|---|
| `EXCHANGE_RATE_API_KEY` | Clave del proveedor secundario ExchangeRate-API. | Solo para el fallback. | Sin valor predeterminado. | Texto que se inserta en la URL de la API. El logger la enmascara en URLs. |
| `FX_CACHE_TTL_MS` | Tiempo de vida de la caché de tasas. | No | `300000` (5 minutos). | Milisegundos. Si no es un número mayor que cero, se utiliza el valor predeterminado. |

### 5.6 Variables de cotizaciones

Las siguientes variables controlan la comisión, la vigencia y los importes mínimos del módulo Quotes.

| Variable | Propósito | Requerida | Valor predeterminado | Formato y validación |
|---|---|---|---|---|
| `QUOTE_FEE_PERCENTAGE` | Porcentaje de comisión del cotizador. | No | `1` (1 %). | Número mayor o igual a 0 y menor que 100. |
| `QUOTE_TTL_SECONDS` | Vigencia de una cotización. | No | `60` segundos. | Entero positivo. |
| `QUOTE_MIN_USD` | Importe mínimo de origen en USD. | No | `5.00` | Cadena numérica con dos decimales. |
| `QUOTE_MIN_EUR` | Importe mínimo de origen en EUR. | No | `5.00` | Cadena numérica con dos decimales. |
| `QUOTE_MIN_ARS` | Importe mínimo de origen en ARS. | No | `10000.00` | Cadena numérica con dos decimales. |

### 5.7 Variables de la función de correo

El backend solicita el envío a una Vercel Function mediante HTTP. Estas son las únicas variables de correo que necesita este repositorio:

| Variable | Propósito | Requerida | Valor predeterminado | Formato y seguridad |
|---|---|---|---|---|
| `EMAIL_FUNCTION_URL` | Endpoint de la función que recibe los datos del comprobante. | Sí, para solicitar correos. | Sin valor predeterminado. | URL HTTP o HTTPS. Ejemplo: `https://frontend-escalapay.vercel.app/api/transaction-email`; utilizar el despliegue donde esté disponible la función. |
| `EMAIL_FUNCTION_SECRET` | Secreto compartido entre Railway y la función de Vercel. | Sí, para solicitar correos. | Sin valor predeterminado. | Texto no vacío, enviado mediante `Authorization: Bearer <secreto>`. Configurar el mismo valor en ambos servicios. No es el JWT de un usuario. |

`getEmailConfig()` fija un timeout de **5000 ms** para la petición HTTP. El backend no utiliza el SDK de SES ni necesita credenciales AWS o un remitente local; esa configuración corresponde a la función de Vercel. El secreto compartido se utiliza solo entre servidores y no debe exponerse al navegador.

### 5.8 Consideraciones de configuración y seguridad

- **Conexión a PostgreSQL:** el pool se crea en `src/config/database.ts`. Si existe `DATABASE_URL`, se utiliza `connectionString`; en caso contrario, se utilizan `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD` y `DB_NAME`.

- **Configuración de cotizaciones:** las variables se leen bajo demanda mediante `getQuoteConfig()`, por lo que se vuelve a consultar la configuración en cada cotización.

- **Configuración de correo:** `getEmailConfig()` valida la URL y el secreto al solicitar una notificación. Si la configuración es inválida, el servicio registra el fallo y devuelve `false` sin afectar la operación confirmada.

- **Protección de secretos:** el archivo `.env` está excluido mediante `.gitignore`, con la excepción de `.env.example`.

- **Seguridad del repositorio:** nunca deben publicarse contraseñas, claves privadas, tokens ni credenciales reales en GitHub.

### 5.9 Variables del chatbot

Cada proveedor requiere su clave y modelo. Si su configuración falta o es inválida, no puede responder; las FAQ locales siguen disponibles sin credenciales de IA.

| Variable | Propósito | Requerida | Valor predeterminado | Formato y seguridad |
|---|---|---|---|---|
| `GEMINI_API_KEY` | Clave del proveedor principal de IA. | Para utilizar Gemini. | Sin valor predeterminado. | Secreto utilizado únicamente en el servidor. |
| `GEMINI_MODEL` | Modelo de Gemini. | Para utilizar Gemini. | Sin valor predeterminado. | Ejemplo: `gemini-3.5-flash-lite`, sin el prefijo `models/`. |
| `OPENROUTER_API_KEY` | Clave del proveedor de respaldo. | Para utilizar OpenRouter. | Sin valor predeterminado. | Secreto utilizado únicamente en el servidor. |
| `OPENROUTER_MODEL` | Modelo de respaldo de OpenRouter. | Para utilizar OpenRouter. | Sin valor predeterminado. | Debe terminar en `:free`. Ejemplo: `nvidia/nemotron-3.5-lightning:free`. |

Los modelos son configurables y su disponibilidad depende de cada proveedor. Los ejemplos no son valores predeterminados del backend. `getChatConfig()` valida la configuración al utilizarla; las claves no se envían al frontend.

---

## 6. Scripts y herramientas

Los siguientes comandos corresponden a los scripts declarados en `package.json`.

### 6.1 Scripts disponibles

| Comando | Definición en `package.json` | Descripción |
|---|---|---|
| `npm run dev` | `tsx watch src/server.ts` | Inicia el servidor en desarrollo con recarga automática. |
| `npm run build` | `tsc` | Compila TypeScript y genera los archivos en `dist/`. |
| `npm run start` | `node dist/server.js` | Ejecuta la aplicación compilada. |
| `npm run typecheck` | `tsc --noEmit` | Verifica los tipos de TypeScript sin generar archivos. |
| `npm test` | `vitest run` | Ejecuta la suite de pruebas una vez. |
| `npm run test:watch` | `vitest` | Ejecuta Vitest en modo observación. |
| `npm run migrate` | `tsx src/database/migrate.ts` | Ejecuta las migraciones pendientes de la base de datos. |

### 6.2 Herramientas complementarias

| Herramienta | Uso |
|---|---|
| TypeScript (`tsc`) | Comprobación de tipos y compilación del proyecto. |
| Vitest | Ejecución de pruebas automatizadas. |
| Supertest | Pruebas HTTP de endpoints. |
| tsx | Ejecución de archivos TypeScript en desarrollo y migraciones. |
| PostgreSQL | Persistencia de usuarios, billeteras, saldos, cotizaciones y transacciones. |

### 6.3 Scripts no disponibles

De acuerdo con los scripts revisados en `package.json`:

- No existe un script npm de lint.
- No existe un script npm de formateo.
- No existe un script npm de cobertura de pruebas.
- No existe un script npm de despliegue.

**Script complementario:** `src/database/testConnection.ts` es un archivo independiente, sin un script npm asociado. Ejecuta `SELECT NOW()` para comprobar la conexión a PostgreSQL y posteriormente cierra el pool de conexiones.

## 7. Base de datos y migraciones

### 7.1 Conexión y sistema de migraciones

La conexión a PostgreSQL se centraliza en `src/config/database.ts`, mediante un pool de conexiones de `pg`.

El sistema de migraciones permite crear y actualizar la estructura de la base de datos de forma controlada.

**Funcionamiento del ejecutor de migraciones (`src/database/migrate.ts`):**

1. Crea la tabla de control `schema_migrations`, que registra el nombre y la fecha de ejecución de cada migración.
2. Lee los archivos `.sql` ubicados en `src/database/migrations/`.
3. Ordena los archivos alfabéticamente para respetar la secuencia establecida por su numeración.
4. Identifica cuáles migraciones están pendientes de ejecución.
5. Ejecuta cada migración dentro de una transacción.
6. Registra su nombre en `schema_migrations` cuando finaliza correctamente.
7. Si una migración falla, ejecuta `ROLLBACK` para revertir los cambios de esa migración.

**Consideraciones importantes:**

- El orden de los nombres (`001` a `007`) determina la secuencia de ejecución.
- No se recomienda modificar una migración que ya fue aplicada. Los cambios posteriores deben gestionarse mediante una nueva migración y una estrategia coordinada.
- Las migraciones se ejecutan mediante `npm run migrate`.
- La auditoría documentada no ejecutó migraciones sobre ninguna base de datos.

### 7.2 Historial de migraciones

| Archivo | Responsabilidad |
|---|---|
| `001_create_initial_schema.sql` | Crea las tablas `users`, `currencies`, `wallets` y `balances`, con sus respectivas restricciones. |
| `002_seed_currencies.sql` | Inserta las monedas USD, EUR y ARS. Utiliza `ON CONFLICT (code) DO NOTHING` para evitar duplicados. |
| `003_seed_initial_balances.sql` | Crea saldos iniciales de `0.00` para las billeteras existentes. |
| `004_create_quotes_table.sql` | Crea la tabla `quotes`, con validaciones de importes, vigencia, monedas distintas e índices. |
| `005_create_transactions_and_ledger.sql` | Crea las tablas `transactions` y `ledger_entries`, con restricciones por tipo, idempotencia e índices por billetera. |
| `006_add_ledger_entry_type.sql` | Agrega la columna generada `entry_type`, que clasifica los movimientos como `CREDIT` o `DEBIT` según el signo de `amount_delta`. |
| `007_add_transaction_wallet_integrity.sql` | Agrega `UNIQUE (id, wallet_id)` en `transactions` y una clave foránea compuesta desde `ledger_entries` para garantizar la integridad entre transacción y billetera. |

### 7.3 Modelo de datos: entidades y relaciones

La base de datos utiliza PostgreSQL y organiza la información en las siguientes tablas:

| Tabla | Columnas principales | Restricciones y características |
|---|---|---|
| `users` | `id UUID`, `name VARCHAR(100)`, `email VARCHAR(255)`, `password_hash TEXT`, `created_at`, `updated_at`. | `id` es clave primaria. `email` es único. Se almacena el hash de la contraseña. |
| `currencies` | `id UUID`, `code VARCHAR(3)`, `name VARCHAR(50)`, `symbol VARCHAR(5)`, `created_at`. | `code` es único. Se inicializa con USD, EUR y ARS. |
| `wallets` | `id UUID`, `user_id UUID`, `created_at`, `updated_at`. | Una billetera por usuario. `user_id` es único y referencia `users(id)`. |
| `balances` | `id UUID`, `wallet_id`, `currency_id`, `amount NUMERIC(18,2)`, `created_at`, `updated_at`. | `amount >= 0`. Restricción única para `wallet_id` y `currency_id`. |
| `quotes` | `id UUID`, `user_id`, `mode`, `source_currency`, `target_currency`, `source_amount`, `fee_percentage`, `fee_amount`, `amount_to_convert`, `exchange_rate`, `target_amount`, `provider`, `created_at`, `expires_at`, `used_at`. | Modo `SEND`; monedas distintas; validación de importes y vigencia; proveedor permitido entre `frankfurter` y `exchange-rate-api`. |
| `transactions` | `id UUID`, `wallet_id`, `type`, `status`, `source_currency`, `target_currency`, `source_amount`, `target_amount`, `fee_amount`, `quote_id`, `idempotency_key`, `created_at`. | Tipos `DEPOSIT`, `BUY` y `WITHDRAWAL`. Estado `COMPLETED`. Restricciones específicas por tipo. Clave de idempotencia única por billetera. |
| `ledger_entries` | `id UUID`, `transaction_id`, `wallet_id`, `currency_code`, `amount_delta NUMERIC(18,2)`, `entry_type`, `created_at`. | `amount_delta` no puede ser cero. `entry_type` se genera automáticamente. Una entrada por transacción y moneda. |
| `schema_migrations` | `id SERIAL`, `migration_name VARCHAR(255)`, `executed_at`. | `migration_name` es único. Registra las migraciones ejecutadas. |

### 7.4 Diagrama entidad-relación

El siguiente esquema representa las principales relaciones entre las entidades de la base de datos:

```text
USERS
  |
  | 1:1
  v
WALLETS
  |
  | 1:N
  +----------------------+
  |                      |
  v                      v
BALANCES             TRANSACTIONS
  |                      |
  | N:1                  | 1:N
  v                      v
CURRENCIES          LEDGER_ENTRIES

USERS
  |
  | 1:N
  v
QUOTES
  ^
  |
  | 1:0..1
  |
TRANSACTIONS
  (quote_id)

CURRENCIES
  |
  +---- Referenciada por BALANCES
  |
  +---- Referenciada por QUOTES
  |
  +---- Referenciada por LEDGER_ENTRIES
```

**Relaciones principales:**

- Un usuario tiene una billetera.
- Una billetera puede tener varios saldos, uno por moneda.
- Una billetera registra múltiples transacciones.
- Una transacción puede generar entradas en el libro contable (`ledger_entries`).
- Un usuario puede generar múltiples cotizaciones.
- Una compra (`BUY`) referencia una cotización mediante `quote_id`.
- Los depósitos y retiros no necesitan una cotización.
- Las monedas se relacionan con los saldos, las cotizaciones y los movimientos del ledger.

### 7.5 Reglas de integridad de la base de datos

La estructura de PostgreSQL incorpora restricciones para proteger la consistencia de los saldos y las operaciones financieras.

| Regla | Implementación | Propósito |
|---|---|---|
| Precisión monetaria | `NUMERIC(18,2)` | Almacena importes con dos decimales. |
| Saldos no negativos | `CHECK (amount >= 0)` | Impide que un saldo quede por debajo de cero. |
| Movimientos distintos de cero | `CHECK (amount_delta <> 0)` | Evita registrar entradas contables sin movimiento monetario. |
| Tipo de movimiento automático | Columna generada `entry_type` | Clasifica los movimientos positivos como `CREDIT` y los negativos como `DEBIT`. |
| Integridad de compras | `quote_id` obligatorio para `BUY` | Garantiza que una compra esté asociada a una cotización. |
| Idempotencia | `UNIQUE (wallet_id, idempotency_key)` parcial | Impide duplicar una operación con la misma clave dentro de una billetera. |
| Integridad del ledger | FK compuesta `(transaction_id, wallet_id)` | Garantiza que cada movimiento contable pertenezca a la misma billetera que su transacción. |
| Unicidad de saldos | `UNIQUE (wallet_id, currency_id)` | Evita duplicar el saldo de una misma moneda dentro de una billetera. |

**Consideraciones técnicas adicionales:**

- Los importes se almacenan como `NUMERIC(18,2)`. En las respuestas JSON pueden aparecer como cadenas de texto con dos decimales, debido al comportamiento de `pg` al devolver valores numéricos.
- La columna `entry_type` se calcula a partir del signo de `amount_delta`: un importe positivo representa un crédito y uno negativo representa un débito.
- Los movimientos de débito deben insertarse con signo negativo.
- Una transacción `BUY` debe referenciar una cotización mediante `quote_id`; los depósitos y retiros no la referencian.
- La clave de idempotencia evita duplicar operaciones dentro de una misma billetera.
- La clave foránea compuesta incorporada en la migración `007` refuerza la integridad entre las transacciones y sus movimientos contables.
- La restricción `CHECK (amount >= 0)` en `balances` impide almacenar saldos negativos.

## 8. Autenticación y seguridad

El backend de EscalaPay utiliza autenticación basada en JSON Web Tokens (JWT) para proteger los endpoints privados. Las contraseñas se almacenan mediante hashes generados con bcrypt y las solicitudes protegidas son verificadas mediante un middleware de autenticación.

### 8.1 Registro, inicio de sesión y perfil

El módulo de autenticación permite registrar usuarios, iniciar sesión y consultar la información del usuario autenticado.

| Operación | Endpoint | Funcionamiento | Respuesta exitosa |
|---|---|---|---|
| Registro | `POST /api/auth/register` | Valida los datos con `registerSchema`, normaliza el correo a minúsculas, genera el hash de la contraseña con bcrypt (costo 10) y crea el usuario, la billetera y los saldos iniciales USD, EUR y ARS dentro de una transacción SQL. | `201 Created` con `message`, `user` y `token`. |
| Inicio de sesión | `POST /api/auth/login` | Normaliza el correo, busca el usuario y compara la contraseña proporcionada con el hash almacenado mediante `bcrypt.compare`. | `200 OK` con los datos públicos del usuario y el token. |
| Consulta del perfil | `GET /api/auth/me` | Obtiene la identidad del usuario a partir del token autenticado. | `200 OK` con el objeto `user`. |

**Validaciones del registro:**

| Campo | Regla |
|---|---|
| `name` | Mínimo 2 caracteres. |
| `email` | Debe tener un formato de correo válido. |
| `password` | Mínimo 8 caracteres y no puede contener únicamente espacios. |

**Comportamientos y respuestas relevantes:**

| Situación | Código HTTP | Respuesta o comportamiento |
|---|---:|---|
| Registro exitoso | `201` | `{ message, user: { id, name, email }, token }` |
| Correo duplicado | `409` | `{ message: "El correo electrónico ya está registrado" }` |
| Inicio de sesión exitoso | `200` | Devuelve los datos públicos del usuario y el token. |
| Credenciales incorrectas | `401` | `{ message: "Correo o contraseña incorrectos" }` |
| Consulta del perfil exitosa | `200` | `{ user: { id, name, email } }` |

**Integridad del registro:**

La creación del usuario, la billetera y los saldos iniciales se realiza dentro de una única transacción SQL. Si ocurre un error antes del `COMMIT`, se ejecuta `ROLLBACK`, evitando que el registro quede parcialmente creado.

El perfil únicamente expone los campos públicos `id`, `name` y `email`. Nunca devuelve la contraseña ni su hash.

### 8.2 Token JWT

El sistema utiliza JSON Web Tokens (JWT) para identificar al usuario autenticado en las solicitudes protegidas.

| Característica | Implementación |
|---|---|
| Tecnología | JSON Web Token (`jsonwebtoken`). |
| Secreto de firma | Variable de entorno `JWT_SECRET`. |
| Identificador del usuario | Propiedad `sub` del payload. |
| Tiempo de expiración | `1d` (un día). |
| Generación | `auth.service.ts`. |
| Verificación | Middleware `authenticateToken`. |
| Refresh token | No implementado. |

**Consideraciones:**

- El token se firma utilizando `JWT_SECRET`.
- El payload contiene `sub`, que corresponde al identificador del usuario.
- El token tiene una vigencia de un día.
- No existe un mecanismo de renovación automática mediante refresh token. Cuando el token vence, el usuario debe iniciar sesión nuevamente.
- Si `JWT_SECRET` no está configurada, `generateToken` genera un error durante el registro o inicio de sesión.
- Si falta esta configuración al ejecutar `authenticateToken`, el middleware responde con HTTP `500`.

Respuesta documentada para el error de configuración del middleware:

```json
{
  "message": "Error de configuración del servidor"
}
```

### 8.3 Middleware de autenticación (`authenticateToken`)

El middleware `authenticateToken` protege los endpoints privados y verifica que cada solicitud incluya un token válido.

**Funcionamiento:**

1. Lee el encabezado HTTP `Authorization`.
2. Exige el esquema de autenticación `Bearer`.
3. Extrae el token recibido.
4. Verifica su firma y vigencia mediante `jwt.verify`.
5. Comprueba que la propiedad `sub` exista y sea una cadena no vacía.
6. Adjunta el identificador del usuario a la solicitud mediante `userId`.
7. Permite continuar hacia el controlador cuando la autenticación es correcta.

**Respuestas del middleware:**

| Situación | Código HTTP | Mensaje |
|---|---:|---|
| No se proporciona el token | `401` | `Token de autenticación requerido` |
| Token inválido | `401` | `Token inválido` |
| Firma inválida o token expirado | `401` | `Token inválido o expirado` |
| Error de configuración del servidor | `500` | `Error de configuración del servidor` |

**Identificación del usuario:**

Los endpoints privados obtienen el identificador del usuario a partir del token verificado. El backend no acepta un `userId` enviado por el cliente como mecanismo para determinar qué usuario realiza la operación.

Esto permite asociar las solicitudes autenticadas con la identidad establecida por el servidor.

**Nota sobre los errores:** las respuestas del middleware y del módulo de autenticación utilizan el formato `{ message }`, sin un campo `code`. El contrato de errores no es uniforme en toda la API; esta particularidad se desarrolla en la sección 16.

### 8.4 Otras medidas de seguridad

| Medida | Implementación | Propósito |
|---|---|---|
| Control de origen (CORS) | Orígenes permitidos definidos en `src/app.ts`. | Restringe las solicitudes de navegadores a los orígenes configurados. |
| Encabezados permitidos | `Authorization` y `Content-Type`. | Controla los encabezados aceptados por CORS. |
| Sanitización de logs | `src/utils/logger.ts`. | Evita registrar información sensible. |
| Protección de credenciales | Archivo `.env` excluido mediante `.gitignore`. | Evita publicar secretos en el repositorio. |
| Archivo de ejemplo | `.env.example`. | Permite conocer las variables necesarias sin exponer credenciales reales. |
| Hash de contraseñas | `bcrypt`, costo 10. | Evita almacenar contraseñas en texto plano. |

**Sanitización del logger:**

El logger identifica y sanitiza claves sensibles, entre ellas:

- `password`
- `token`
- `secret`
- `authorization`
- `api_key`
- `card_number`
- `cvv`
- `iban`

También enmascara la clave de ExchangeRate-API cuando aparece dentro de las URLs registradas.

### 8.5 Alcance de la seguridad financiera

Las operaciones de dinero implementadas en esta versión son simuladas dentro de la billetera digital.

El backend no cuenta con integración con pasarelas de pago, cuentas bancarias ni sistemas externos de recaudo o desembolso de dinero real.

Los depósitos, retiros y compras modifican los registros internos de saldos y transacciones de EscalaPay, de acuerdo con las reglas de negocio implementadas.

## 9. API REST

### 9.1 Convenciones generales

- Todas las respuestas utilizan formato JSON.
- Las rutas privadas requieren el encabezado `Authorization: Bearer <token>`.
- Los importes monetarios se envían como strings con dos decimales. Las tasas y los porcentajes se representan como números.
- Los formatos de error varían según el endpoint: `{ status, code, message }`, `{ message, code }`, `{ message }` o `{ message, errors }`. Se documenta el comportamiento específico en cada caso.
- Los ejemplos utilizan valores ilustrativos. Los identificadores son UUID y las fechas siguen el formato ISO 8601.

### 9.2 GET /health

**Autenticación:** No requerida.

**Fuente:** `src/app.ts`

**Respuesta exitosa (200 OK):**

```json
{
  "status": "ok",
  "message": "Escala Pay API is running"
}
```

### 9.3 POST /api/auth/register

**Autenticación:** No requerida.

**Validación:** `registerSchema`.

**Solicitud:**

```http
POST /api/auth/register
Content-Type: application/json
```

```json
{
  "name": "Usuario Prueba",
  "email": "wallet.test@example.com",
  "password": "WalletTest123"
}
```

**Respuesta exitosa (201 Created):**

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

**Respuestas posibles:**

| HTTP | Situación | Respuesta |
|---|---|---|
| 201 | Usuario registrado. Se crean el usuario, la billetera y los balances iniciales. | `{ message, user, token }` |
| 400 | Datos de registro inválidos. | `{ message, errors }` |
| 409 | Correo electrónico ya registrado (PostgreSQL 23505). | `{ message: "El correo electrónico ya está registrado" }` |

### 9.4 POST /api/auth/login

**Autenticación:** No requerida.

**Validación:** `loginSchema`.

**Solicitud:**

```http
POST /api/auth/login
Content-Type: application/json
```

```json
{
  "email": "wallet.test@example.com",
  "password": "WalletTest123"
}
```

**Respuesta exitosa (200 OK):**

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

**Respuestas posibles:**

| HTTP | Situación | Respuesta |
|---|---|---|
| 200 | Credenciales válidas. | `{ message, user, token }` |
| 400 | Datos de inicio de sesión inválidos. | `{ message, errors }` |
| 401 | Correo o contraseña incorrectos. | `{ message: "Correo o contraseña incorrectos" }` |

### 9.5 GET /api/auth/me

**Autenticación:** Requerida (`Bearer`). No requiere body.

**Respuesta exitosa (200 OK):**

```json
{
  "user": {
    "id": "uuid",
    "name": "Usuario Prueba",
    "email": "wallet.test@example.com"
  }
}
```

**Respuestas posibles:**

| HTTP | Situación | Respuesta |
|---|---|---|
| 200 | Datos públicos del usuario asociado al token. | `{ user }` |
| 401 | Usuario no autenticado o token ausente/inválido. | `{ message }` según el middleware o `{ message: "Usuario no autenticado" }` |
| 500 | El usuario asociado al token ya no existe en la base de datos. | `{ status: "error", code: "INTERNAL_SERVER_ERROR", message: "Internal server error" }` |

### 9.6 GET /api/wallet/balances

**Autenticación:** Requerida (`Bearer`). No requiere body.

El usuario y la billetera se identifican mediante el JWT. El servicio garantiza la existencia de los balances USD, EUR y ARS mediante `INSERT ... ON CONFLICT DO NOTHING` y ordena los resultados por código de moneda.

**Respuesta exitosa (200 OK):**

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

**Respuestas posibles:**

| HTTP | Situación | Respuesta |
|---|---|---|
| 200 | Saldos consultados correctamente. Los importes se devuelven como strings con dos decimales. | `{ walletId, balances[] }` |
| 404 | No existe una billetera asociada al usuario. | `{ message: "Wallet not found" }` |
| 401 | Token ausente o inválido. | `{ message }` según el middleware. |

### 9.7 POST /api/deposits

**Autenticación:** Requerida (`Bearer`).

**Validación:** `depositRequestSchema`.

- `currency`: USD, EUR o ARS.
- `amount`: string positivo, con máximo dos decimales y hasta 16 dígitos enteros.
- `idempotencyKey`: UUID para evitar procesar dos veces la misma solicitud.

**Solicitud:**

```http
POST /api/deposits
Authorization: Bearer <token>
Content-Type: application/json
```

```json
{
  "currency": "USD",
  "amount": "100.00",
  "idempotencyKey": "550e8400-e29b-41d4-a716-446655440000"
}
```

**Respuesta de depósito nuevo (201 Created):**

```json
{
  "transaction": {
    "id": "uuid",
    "type": "DEPOSIT",
    "status": "COMPLETED",
    "target_currency": "USD",
    "target_amount": "100.00",
    "fee_amount": "0.00",
    "created_at": "2026-12-09T19:00:00.000Z"
  },
  "balance": "100.00",
  "replayed": false
}
```

**Respuesta de repetición idempotente (200 OK):**

Si se recibe nuevamente la misma clave con los mismos datos, el depósito no se acredita otra vez. Esta respuesta no incluye el campo `balance`.

```json
{
  "transaction": {
    "id": "uuid",
    "type": "DEPOSIT",
    "status": "COMPLETED",
    "target_currency": "USD",
    "target_amount": "100.00",
    "fee_amount": "0.00",
    "created_at": "2026-12-09T19:00:00.000Z"
  },
  "replayed": true
}
```

**Respuestas posibles:**

| HTTP | Código / situación | Respuesta |
|---|---|---|
| 201 | Depósito nuevo. Registra un movimiento `CREDIT` positivo en el ledger. El correo se envía después del `COMMIT`. | `{ transaction, balance, replayed: false }` |
| 200 | Solicitud repetida con la misma clave y los mismos datos. No vuelve a acreditar el saldo. | `{ transaction, replayed: true }` |
| 400 | `VALIDATION_ERROR`: datos inválidos según Zod. | `{ status, code, message, errors: [{ field, message }] }` |
| 400 | `INVALID_CURRENCY`, `INVALID_AMOUNT` o `INVALID_IDEMPOTENCY_KEY`. | `{ status, code, message }` |
| 404 | `WALLET_NOT_FOUND`: no existe la billetera. | `{ status, code: "WALLET_NOT_FOUND", message }` |
| 409 | `IDEMPOTENCY_CONFLICT`: se reutiliza una clave con datos diferentes. | `{ status, code: "IDEMPOTENCY_CONFLICT", message }` |

### 9.8 POST /api/withdrawals

**Autenticación:** Requerida (`Bearer`).

**Validación:** `withdrawalRequestSchema`. Aplica los mismos criterios de moneda, importe e identificador UUID utilizados en los depósitos.

**Montos mínimos por moneda:**

| Moneda | Monto mínimo |
|---|---:|
| USD | 2.00 |
| EUR | 2.00 |
| ARS | 1000.00 |

Los montos mínimos están definidos directamente en el código del servicio, no en variables de entorno.

**Solicitud:**

```http
POST /api/withdrawals
Authorization: Bearer <token>
Content-Type: application/json
```

```json
{
  "currency": "USD",
  "amount": "25.00",
  "idempotencyKey": "550e8400-e29b-41d4-a716-446655440001"
}
```

**Respuesta de retiro nuevo (201 Created) o repetición idempotente (200 OK):**

```json
{
  "transactionId": "uuid",
  "type": "WITHDRAWAL",
  "currency": "USD",
  "amount": "25.00",
  "feeAmount": "0.00",
  "totalDebited": "25.00",
  "status": "COMPLETED",
  "createdAt": "2026-12-09T19:00:00.000Z"
}
```

**Respuestas posibles:**

| HTTP | Código / situación | Respuesta |
|---|---|---|
| 201 | Retiro nuevo. Registra un movimiento `DEBIT` negativo en el ledger. El correo se envía después del `COMMIT`. | `{ transactionId, type, currency, amount, feeAmount, totalDebited, status, createdAt }` |
| 200 | Repetición idempotente reconocida. No vuelve a descontar el saldo. | Mismos campos de la respuesta exitosa. No incluye indicador `replayed`. |
| 400 | Validación de datos mediante Zod. | `{ message: "Datos de retiro inválidos", errors }` |
| 400 | `INVALID_CURRENCY`, `INVALID_AMOUNT`, `INVALID_IDEMPOTENCY_KEY` o `WITHDRAWAL_BELOW_MINIMUM`. | `{ status, code, message }` |
| 404 | `WALLET_NOT_FOUND`: no existe la billetera. | `{ status, code, message }` |
| 409 | `INSUFFICIENT_FUNDS`: saldo insuficiente para realizar el retiro. No se permite un saldo negativo. | `{ status, code, message }` |
| 409 | `IDEMPOTENCY_CONFLICT`: se reutiliza una clave con datos diferentes. | `{ status, code, message }` |

### 9.9 GET /api/rates

**Autenticación:** Requerida (`Bearer`).

**Parámetros de consulta:**

- `from`: código de moneda de origen.
- `to`: código de moneda de destino.

Ambos parámetros son obligatorios, se recortan los espacios, se convierten a mayúsculas y deben tener un formato de tres letras. Las monedas deben ser diferentes.

Este endpoint no está limitado a USD, EUR y ARS. Permite consultar otros códigos de moneda de tres letras aceptados por el proveedor.

**Solicitud:**

```http
GET /api/rates?from=USD&to=ARS
Authorization: Bearer <token>
```

**Respuesta exitosa (200 OK):**

```json
{
  "from": "USD",
  "to": "ARS",
  "rate": 1050.25,
  "provider": "frankfurter",
  "respondedAt": "2026-12-09T19:00:00.000Z"
}
```

**Respuestas posibles:**

| HTTP | Código / situación | Respuesta |
|---|---|---|
| 200 | Tasa de cambio obtenida correctamente. Se devuelve el objeto directamente, sin envoltorio `data`. | `{ from, to, rate, provider, respondedAt }` |
| 400 | `VALIDATION_ERROR`: parámetros faltantes, códigos con formato distinto de tres letras o monedas iguales. | Respuesta de validación. |
| 503 | `FX_PROVIDERS_UNAVAILABLE`: Frankfurter y ExchangeRate-API fallaron o devolvieron datos inválidos. | Respuesta de error del servicio. |

### 9.10 GET /api/rates/history

**Autenticación:** Requerida (`Bearer`). No requiere body.

**Parámetros de consulta:**

- `from`: moneda de origen.
- `to`: moneda de destino.
- `startDate`: fecha inicial.
- `endDate`: fecha final.

Todos los parámetros son obligatorios.

**Reglas de validación:**

- Las fechas deben tener formato `YYYY-MM-DD`.
- Las monedas deben ser diferentes.
- `startDate` debe ser menor o igual que `endDate`.
- La fecha inicial no puede ser anterior a un año calendario atrás. El límite se calcula en UTC, con ajuste de fin de mes.
- La fecha final no puede ser posterior al día actual en UTC.

**Solicitud:**

```http
GET /api/rates/history?from=USD&to=EUR&startDate=2026-12-02&endDate=2026-12-09
Authorization: Bearer <token>
```

**Respuesta exitosa (200 OK):**

```json
{
  "from": "USD",
  "to": "EUR",
  "startDate": "2026-12-02",
  "endDate": "2026-12-09",
  "provider": "frankfurter",
  "points": [
    {
      "date": "2026-12-02",
      "rate": 0.92
    },
    {
      "date": "2026-12-09",
      "rate": 0.93
    }
  ],
  "summary": {
    "initialRate": 0.92,
    "finalRate": 0.93,
    "minRate": 0.92,
    "maxRate": 0.93,
    "variationPercentage": 1.09
  }
}
```

**Respuestas posibles:**

| HTTP | Código / situación | Respuesta |
|---|---|---|
| 200 | Consulta histórica procesada correctamente. | `points` será un arreglo vacío si no hay datos y `summary` será `null` cuando no existan puntos. No se inventan fechas ni tasas. |
| 400 | `VALIDATION_ERROR`: parámetros inválidos, monedas iguales o fechas fuera del período permitido. | Respuesta de validación. |
| 503 | `FX_HISTORY_UNAVAILABLE`: Frankfurter falló o devolvió una respuesta inválida. No existe fallback histórico. | Respuesta de error del servicio. |

### 9.11 POST /api/quotes

**Autenticación:** Requerida (`Bearer`).

**Validación:** `quoteRequestSchema`.

- `sourceCurrency`: moneda de origen. Se recorta, convierte a mayúsculas y debe pertenecer a USD, EUR o ARS.
- `targetCurrency`: moneda de destino. Se aplican los mismos criterios y debe ser diferente de la moneda de origen.
- `amount`: importe positivo enviado como string, con hasta 16 dígitos enteros y dos decimales.
- `mode`: valor literal `"SEND"`.

**Solicitud:**

```http
POST /api/quotes
Authorization: Bearer <token>
Content-Type: application/json
```

```json
{
  "sourceCurrency": "USD",
  "targetCurrency": "EUR",
  "amount": "100.00",
  "mode": "SEND"
}
```

**Respuesta exitosa (201 Created):**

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
  "createdAt": "2026-12-09T19:00:00.000Z",
  "expiresAt": "2026-12-09T19:01:00.000Z"
}
```

**Respuestas posibles:**

| HTTP | Código / situación | Respuesta |
|---|---|---|
| 201 | Cotización calculada y almacenada. Se crea con `used_at = NULL`. | Objeto de cotización. |
| 400 | `VALIDATION_ERROR`: faltan campos o existen datos inválidos. | Respuesta de validación. |
| 400 | `SAME_CURRENCY`: la moneda de origen y destino son iguales. | Respuesta de error. |
| 400 | `QUOTE_AMOUNT_OUT_OF_RANGE`: importe inválido o importe convertido fuera del rango permitido. | Respuesta de error. |
| 400 | `QUOTE_AMOUNT_BELOW_MINIMUM`: importe inferior al mínimo permitido. El mensaje incluye la moneda y el mínimo correspondiente. | Respuesta de error. |
| 503 | `FX_PROVIDERS_UNAVAILABLE`: no se pudo obtener una tasa de cambio válida. | Respuesta de error del servicio. |

**Consideraciones:** Crear una cotización no modifica los balances ni ejecuta una operación financiera. La compra posterior reutiliza exactamente los importes y la tasa de cambio de la cotización.

### 9.12 POST /api/transactions (compra BUY)

**Autenticación:** Requerida (`Bearer`).

**Validación:** `buyRequestSchema`.

- `quoteId`: UUID de la cotización.
- `type`: valor obligatorio `"BUY"`.
- `idempotencyKey`: UUID para evitar operaciones duplicadas.

**Solicitud:**

```http
POST /api/transactions
Authorization: Bearer <token>
Content-Type: application/json
```

```json
{
  "quoteId": "550e8400-e29b-41d4-a716-446655440000",
  "type": "BUY",
  "idempotencyKey": "550e8400-e29b-41d4-a716-446655440002"
}
```

El campo `type` es obligatorio. Si la solicitud no incluye `"type": "BUY"`, se rechaza con `400 VALIDATION_ERROR`.

**Respuesta exitosa (201 Created) o repetición idempotente (200 OK):**

```json
{
  "transactionId": "uuid",
  "type": "BUY",
  "sourceCurrency": "USD",
  "sourceAmount": "100.00",
  "targetCurrency": "EUR",
  "targetAmount": "91.08",
  "feeAmount": "1.00",
  "exchangeRate": "0.92",
  "status": "COMPLETED",
  "createdAt": "2026-12-09T19:00:00.000Z"
}
```

**Respuestas posibles:**

| HTTP | Código / situación | Descripción |
|---|---|---|
| 201 | Compra nueva ejecutada. | Registra la operación y solicita el correo de confirmación después del `COMMIT`. |
| 200 | Repetición idempotente reconocida. | No repite los movimientos ni envía nuevamente el correo. |
| 400 | `VALIDATION_ERROR` | Body inválido: falta `type`, `quoteId` o `idempotencyKey` no tiene formato UUID. |
| 400 | `INVALID_QUOTE_ID` / `INVALID_IDEMPOTENCY_KEY` | Revalidación de UUID en el servicio. |
| 400 | `BALANCE_NOT_FOUND` | No existe la fila de balance de la moneda destino. |
| 404 | `QUOTE_NOT_FOUND` | La cotización no existe o pertenece a otro usuario. Se devuelve el mismo 404 para no revelar información. |
| 404 | `WALLET_NOT_FOUND` | El usuario no tiene una billetera asociada. |
| 409 | `IDEMPOTENCY_CONFLICT` | La clave ya fue utilizada con otra operación u otro `quoteId`. |
| 409 | `QUOTE_EXPIRED` | La cotización expiró (`expires_at <= ahora`). |
| 409 | `QUOTE_ALREADY_USED` | La cotización ya fue utilizada (`used_at` estaba marcado). |
| 409 | `INSUFFICIENT_FUNDS` | Saldo insuficiente en la moneda de origen. |

**Consideraciones técnicas:**

- `exchangeRate` se devuelve como string y se obtiene de la cotización, ya que la tabla `transactions` no almacena la tasa.
- El orden de bloqueo es `quotes FOR UPDATE` y posteriormente `wallets FOR UPDATE`.
- La verificación de idempotencia ocurre antes de comprobar si la cotización expiró o ya fue utilizada. Por eso, una repetición de una operación previamente procesada puede reconocerse aunque la cotización ya haya vencido.

### 9.13 GET /api/transactions (historial)

**Autenticación:** Requerida (`Bearer`). El usuario se identifica mediante el JWT.

**Parámetros de consulta:** Todos son opcionales.

| Parámetro | Tipo | Condición | Valor por defecto |
|---|---|---|---|
| `type` | string | `DEPOSIT`, `BUY` o `WITHDRAWAL`. | Sin filtro |
| `currency` | string | `USD`, `EUR` o `ARS`. Coincide con `source_currency` o `target_currency`. | Sin filtro |
| `from` | string | Fecha válida `YYYY-MM-DD`. Inicio del día a las 00:00 UTC. | Sin filtro |
| `to` | string | Fecha válida `YYYY-MM-DD`. Incluye el día indicado completo. | Sin filtro |
| `page` | number | Entero mayor o igual a 1. Se aplica coerción de Zod. | `1` |
| `limit` | number | Entero entre 1 y 100. | `20` |

Cuando ambos parámetros de fecha están presentes, Zod exige que `from` sea menor o igual que `to`.

**Ejemplo de solicitud:**

```http
GET /api/transactions?type=BUY&currency=USD&page=1&limit=20
Authorization: Bearer <token>
```

**Respuesta exitosa (200 OK):**

```json
{
  "items": [
    {
      "id": "uuid",
      "type": "BUY",
      "status": "COMPLETED",
      "createdAt": "2026-12-09T19:00:00.000Z",
      "sourceCurrency": "USD",
      "sourceAmount": "100.00",
      "targetCurrency": "EUR",
      "targetAmount": "91.08",
      "feeAmount": "1.00",
      "exchangeRate": 0.92,
      "provider": "frankfurter"
    }
  ],
  "page": 1,
  "limit": 20,
  "total": 1,
  "totalPages": 1
}
```

**Características de la respuesta:**

- Los registros se ordenan por `created_at DESC` e `id DESC`.
- La paginación utiliza `LIMIT` y `OFFSET`, calculado como `(page - 1) * limit`.
- `exchangeRate` y `provider` se obtienen mediante un `LEFT JOIN` con `quotes`. Para depósitos y retiros, ambos valores son `null`.
- `exchangeRate` se convierte a número; `provider` se devuelve como string o `null`.
- `sourceAmount`, `targetAmount` y `feeAmount` se devuelven como strings, provenientes de columnas `NUMERIC`.
- En los depósitos, los campos `source` son `null`. En los retiros, los campos `target` son `null`.
- `total` y `totalPages` se calculan mediante `COUNT(*)` sobre los mismos filtros. `totalPages` corresponde a `ceil(total / limit)`.

**Respuesta de error (400 Bad Request):**

Se devuelve cuando los filtros son inválidos.

```json
{
  "status": "error",
  "code": "VALIDATION_ERROR",
  "message": "Los filtros del historial son inválidos",
  "errors": []
}
```

**Importante:** Este endpoint consulta el historial de operaciones de la billetera. No corresponde al historial de tasas de mercado, que se consulta mediante `/api/rates/history`. La tasa utilizada en cada operación se encuentra en el campo `exchangeRate` de la transacción.

### 9.14 POST /api/chat

**Autenticación:** Requerida (`Bearer`). El usuario se identifica mediante el JWT.

**Solicitud:**

```http
POST /api/chat
Authorization: Bearer <token>
Content-Type: application/json
```

```json
{
  "message": "¿Qué monedas puedo utilizar?"
}
```

| Campo | Tipo | Condición |
|---|---|---|
| `message` | string | Obligatorio y no vacío después de `trim()`. Máximo de 250 unidades UTF-16, medido con `message.length`: un emoji como 😀 cuenta dos. |

El body admite únicamente `message`. Se rechazan campos adicionales, incluidos roles, historial y `userId`.

**Respuesta exitosa (200 OK):**

```json
{
  "reply": "Las monedas disponibles en la wallet son USD, EUR y ARS.",
  "provider": "faq"
}
```

La respuesta es un objeto directo, sin contenedor `data`. `reply` es el texto de la respuesta y `provider` puede ser `faq`, `gemini` u `openrouter`.

**Respuestas de error:**

| HTTP | Código | Situación | Formato |
|---|---|---|---|
| 400 | `VALIDATION_ERROR` | Body o mensaje inválidos. | `{ message, code }` |
| 401 | Según el middleware JWT. | Token ausente, inválido o vencido. | `{ message }` |
| 429 | `RATE_LIMIT_EXCEEDED` | Se superaron cinco solicitudes en una ventana móvil de 60 segundos. | `{ status, code, message }` |
| 503 | `CHAT_CONTEXT_UNAVAILABLE` | Falló la consulta de los datos de la cuenta necesarios para una pregunta personal. | `{ status, code, message }` |
| 503 | `CHAT_UNAVAILABLE` | No hay una FAQ adecuada y los proveedores no entregaron una respuesta utilizable dentro del presupuesto. | `{ status, code, message }` |
| 500 | `INTERNAL_SERVER_ERROR` | Error inesperado derivado al manejador global. | `{ status, code, message }` |

La ruta aplica JWT, límite de solicitudes y controlador, en ese orden. Las respuestas FAQ y las solicitudes con mensajes inválidos también consumen el límite por usuario autenticado. No se envía el encabezado `Retry-After`.

El flujo de proveedores, los tiempos y el alcance se describen en la [sección 24](#24-chatbot-informativo).

## 10. Módulo Wallet

El módulo Wallet concentra la lógica de la billetera: consulta de saldos, depósitos, retiros, compras e historial de transacciones.

Las operaciones que modifican saldos se ejecutan mediante transacciones PostgreSQL y bloqueos de fila (`SELECT ... FOR UPDATE` sobre `wallets`). El flujo sigue la secuencia:

`BEGIN → Validaciones → Escrituras → COMMIT / ROLLBACK → Liberación de conexión`.

### 10.1 Componentes

| Archivo | Responsabilidad |
|---|---|
| `routes/wallet.routes.ts` | Rutas de consulta de balances, depósitos y retiros. |
| `routes/transaction.routes.ts` | Rutas de consulta del historial y ejecución de compras. |
| `controllers/wallet.controller.ts` | Consulta de balances y depósitos; gestiona el envío de correo después del `COMMIT`. |
| `controllers/withdrawal.controller.ts` | Gestión de retiros y notificaciones. |
| `controllers/buy.controller.ts` | Gestión de compras y notificaciones; oculta el indicador `replayed`. |
| `controllers/transaction-history.controller.ts` | Consulta del historial con filtros y paginación. |
| `services/wallet.service.ts` | `getBalancesByUserId`: garantiza las filas de balance y devuelve `{ walletId, balances }`. |
| `services/deposit.service.ts` | `createDeposit`: idempotencia, transacción y registro `CREDIT` en el ledger. |
| `services/withdrawal.service.ts` | `createWithdrawal`: mínimos por moneda, validación de saldo y registro `DEBIT` en el ledger. |
| `services/buy.service.ts` | `createBuy`: bloqueo de cotización y billetera, débito, crédito y actualización de `used_at`. |
| `services/transaction-history.service.ts` | Filtros SQL parametrizados, conteo y transformación de resultados a camelCase. |
| `services/chat-wallet-context.service.ts` | Consulta de solo lectura de los balances del usuario como contexto para Chat. |
| `services/chat-transaction-context.service.ts` | Consulta de solo lectura de las últimas 10 operaciones como contexto para Chat. |

### 10.2 Servicios de contexto de Chat

Los servicios `getChatWalletContext(userId)` y `getChatTransactionContext(userId)` son funciones de solo lectura.

- No crean billeteras ni balances.
- No modifican saldos, transacciones ni registros del ledger.
- El servicio Chat los invoca cuando detecta una consulta personal. El usuario se obtiene del JWT, no del body.
- No tienen endpoints independientes: sus resultados se utilizan internamente como contexto para la respuesta del asistente.
- `chat-transaction-context` reutiliza `getTransactionHistory` con `page: 1` y `limit: 10`, y adapta los campos para compartirlos como contexto.

### 10.3 Consistencia y bloqueos

- Los depósitos y retiros bloquean la billetera mediante `FOR UPDATE` antes de consultar la idempotencia y modificar los balances.
- Las compras bloquean primero la cotización y después la billetera, evitando compras concurrentes con una misma cotización.
- El débito se ejecuta mediante una condición SQL (`AND b.amount >= $3`). Si no hay saldo suficiente, no se actualiza ninguna fila y se responde `INSUFFICIENT_FUNDS`. Así se evita que los balances queden negativos.
- Los registros del ledger y de la transacción se insertan dentro de la misma transacción que modifica el saldo. Si ocurre un error, se revierte toda la operación.
- Si el `ROLLBACK` falla, la conexión se descarta mediante `client.release(true)` en lugar de regresar al pool.


### 10.4 Depósitos y retiros

EscalaPay permite realizar operaciones simuladas de depósito y retiro sobre los balances de la wallet del usuario autenticado.

Las operaciones admiten las monedas USD, EUR y ARS. Requieren autenticación mediante JWT y utilizan claves de idempotencia para evitar la ejecución duplicada de una misma solicitud.

#### Depósitos

**Endpoint:** `POST /api/deposits`

Los depósitos son operaciones simuladas que acreditan el balance de la moneda seleccionada. No representan transferencias bancarias ni pagos reales y no utilizan un proveedor externo de pagos.

##### Límites de depósito por moneda

| Moneda | Monto mínimo | Monto máximo |
|---|---:|---:|
| USD | 2.00 | 5,000.00 |
| EUR | 2.00 | 5,000.00 |
| ARS | 1,500.00 | 8,000,000.00 |

Estos valores corresponden a los límites configurados por EscalaPay para las solicitudes de depósito.

##### Ejemplo de solicitud

```json
{
  "currency": "USD",
  "amount": "100.00",
  "idempotencyKey": "550e8400-e29b-41d4-a716-446655440000"
}
```

Todos los campos son obligatorios. El importe se envía como string decimal, con máximo dos posiciones decimales.

El backend obtiene la identidad del usuario desde el JWT. No se deben enviar `userId` ni `walletId` en el cuerpo de la solicitud.

##### Reglas de procesamiento

- Valida la moneda y el importe según los límites configurados.
- Verifica la clave de idempotencia para evitar depósitos duplicados.
- Actualiza el balance de la moneda correspondiente.
- Registra la transacción como `DEPOSIT`.
- Registra el movimiento correspondiente en el ledger.
- Ejecuta las operaciones de persistencia dentro de una transacción de base de datos.

#### Retiros

**Endpoint:** `POST /api/withdrawals`

Los retiros permiten debitar un importe del balance disponible de la moneda seleccionada.

La operación requiere autenticación JWT, validación del importe y una clave de idempotencia. El backend verifica que exista saldo suficiente y registra la transacción y el movimiento correspondiente.

Los retiros no tienen comisión según la implementación documentada.

## 11. Módulo Rates

El módulo Rates administra las consultas de tasas de cambio actuales e históricas mediante proveedores externos, validación de respuestas y una caché temporal en memoria.

### 11.1 Proveedores

| Proveedor | Función | Características |
|---|---|---|
| Frankfurter | Principal | Consulta de tasas actuales e históricas. No requiere API key. |
| ExchangeRate-API | Secundario | Respaldo para tasas actuales. Requiere `EXCHANGE_RATE_API_KEY`. |

**Endpoints utilizados:**

- Frankfurter: `https://api.frankfurter.dev/v2/rates`, con parámetros de moneda base y monedas destino. Para consultas históricas se agregan las fechas correspondientes.
- ExchangeRate-API: `https://v6.exchangerate-api.com/v6/{API_KEY}/latest/{base}`.

Si `EXCHANGE_RATE_API_KEY` no está configurada, el cliente de ExchangeRate-API genera un error explícito.

**Importante:** El fallback entre proveedores está disponible únicamente para las tasas actuales. El historial utiliza exclusivamente Frankfurter.

### 11.2 Flujo de consulta (`getFxRates`)

1. Valida y normaliza la moneda base y las monedas destino mediante `fxRequestSchema`: elimina espacios, convierte a mayúsculas, exige códigos de tres letras y destinos diferentes de la moneda base.
2. Elimina monedas destino duplicadas y consulta la caché, cuya clave combina la moneda base con los destinos ordenados.
3. Si encuentra una entrada vigente, la devuelve mediante una copia defensiva.
4. Si no hay una entrada válida, consulta Frankfurter. Si responde correctamente, almacena el resultado en caché y lo devuelve.
5. Ante un `HttpClientError` o `ZodError` del proveedor principal, registra una advertencia (`warn`) mediante el logger e intenta consultar ExchangeRate-API.
6. Si el proveedor de respaldo también falla, registra un error y lanza `FxServiceError` con el código `FX_PROVIDERS_UNAVAILABLE`.

### 11.3 Caché en memoria

- Se implementa mediante un `Map` en el proceso de Node.js (`fxCache`). No utiliza Redis ni PostgreSQL.
- La caché se vacía al reiniciar el servidor y cada instancia mantiene su propia caché.
- El tiempo de vida se configura mediante `FX_CACHE_TTL_MS`, con un valor predeterminado de `300000 ms` (5 minutos).
- Si el valor configurado no es numérico o es menor o igual a cero, se utiliza el valor predeterminado.
- La clave combina la moneda base y el conjunto completo de destinos ordenados. Por ejemplo, una entrada `EUR → USD, ARS` no se reutiliza para una consulta `EUR → USD`.
- Al guardar una entrada se eliminan las entradas vencidas.
- No existe actualización automática: cuando una entrada vence, la siguiente solicitud vuelve a consultar al proveedor.

### 11.4 Cliente HTTP reutilizable (`utils/httpClient.ts`)

El cliente HTTP centraliza las solicitudes a proveedores externos mediante `httpGet()` y utiliza `fetch` nativo.

- Timeout predeterminado de 4000 ms por petición, incluida la lectura de la respuesta.
- Permite configurar encabezados adicionales.
- Identifica los siguientes errores mediante `HttpClientError`:

| Código | Descripción |
|---|---|
| `HTTP_ERROR` | Error de respuesta HTTP, incluye el status. |
| `TIMEOUT` | La solicitud superó el tiempo permitido. |
| `NETWORK_ERROR` | Error de conexión o red. |
| `INVALID_JSON` | La respuesta no contiene JSON válido. |

**Política de reintentos:**

Realiza un único reintento por proveedor, después de esperar 500 ms, cuando ocurre alguno de estos casos:

- `NETWORK_ERROR`
- `TIMEOUT`
- Estados HTTP `408`, `500`, `502`, `503` y `504`.

El cliente devuelve datos de tipo `unknown`. Cada integración valida la estructura recibida mediante Zod, utilizando esquemas como `frankfurterResponseSchema` y `exchangeRateApiResponseSchema`.

### 11.5 Contrato interno de tasa

El módulo utiliza la siguiente interfaz TypeScript para representar una tasa de cambio:

```typescript
interface FxRate {
  base: string;
  quote: string;
  rate: number;
  date: string;
  provider: "frankfurter" | "exchange-rate-api";
}
```

**Consideración sobre las fechas:** `date` representa la fecha de referencia informada por el proveedor, no el momento de la consulta.

La respuesta pública de `GET /api/rates` expone los campos `from`, `to`, `rate`, `provider` y `respondedAt`. Este último corresponde al momento en que respondió el backend.

## 12. Módulo Quotes (cotizaciones)

El módulo Quotes se encarga de calcular y almacenar cotizaciones de conversión entre monedas, antes de que el usuario ejecute una compra.

**Modo de operación:**

- Únicamente admite el modo `SEND`, definido mediante `z.literal("SEND")`.
- El usuario ingresa un importe en la moneda de origen y el backend calcula el importe equivalente en la moneda destino.

**Configuración (`getQuoteConfig`):**

La configuración se lee en cada solicitud de cotización mediante las siguientes variables de entorno:

| Variable | Valor por defecto | Descripción |
|---|---:|---|
| `QUOTE_FEE_PERCENTAGE` | `1` | Porcentaje de comisión. |
| `QUOTE_TTL_SECONDS` | `60` | Tiempo de vigencia de la cotización, en segundos. |
| `QUOTE_MIN_USD` | `5.00` | Importe mínimo para cotizaciones en USD. |
| `QUOTE_MIN_EUR` | `5.00` | Importe mínimo para cotizaciones en EUR. |
| `QUOTE_MIN_ARS` | `10000.00` | Importe mínimo para cotizaciones en ARS. |

**Precisión decimal:**

Los cálculos utilizan `decimal.js`, mediante una copia independiente de Decimal configurada en `quoteCalculator`:

```typescript
Decimal.clone({
  precision: 40,
  rounding: Decimal.ROUND_HALF_UP
});
```

### 12.1. Fórmulas de cálculo

El cálculo de la cotización se realiza mediante las siguientes fórmulas:

```text
feeAmount       = redondear2(sourceAmount × feePercentage / 100)
amountToConvert = sourceAmount - feeAmount
targetAmount    = redondear2(amountToConvert × exchangeRate)
```

El importe ingresado por el usuario incluye la comisión:

```text
sourceAmount = feeAmount + amountToConvert
```

Esta relación se verifica mediante un `CHECK` en la tabla `quotes`.

**Reglas de cálculo:**

- Los importes mínimos se evalúan sobre el importe total de origen (`sourceAmount`), antes de descontar la comisión.
- No se aplica un spread comercial propio sobre la tasa de referencia.
- El importe destino (`targetAmount`) debe ser un string válido con un máximo de dos decimales.
- Si el importe destino no cumple esta condición, se genera el error `QUOTE_AMOUNT_OUT_OF_RANGE`.

### 12.2. Persistencia de cotizaciones

El método `saveQuote` inserta la cotización en la tabla `quotes`, con el campo `used_at` inicialmente en `NULL`, y devuelve su identificador (`quoteId`).

Se almacenan las condiciones calculadas para la cotización:

- Importe de origen (`sourceAmount`).
- Importe de la comisión (`feeAmount`).
- Importe destinado a la conversión (`amountToConvert`).
- Importe de destino (`targetAmount`).
- Porcentaje de comisión (`feePercentage`).
- Tasa de cambio (`exchangeRate`).
- Proveedor de la tasa (`provider`).
- Fecha de creación (`created_at`).
- Fecha de expiración (`expires_at`), calculada como `created_at + TTL`.

**Uso posterior de la cotización:**

Cuando el usuario ejecuta la compra, el backend utiliza los valores almacenados en la cotización. No vuelve a calcular la comisión ni la tasa de cambio.

De esta manera, la compra conserva las condiciones con las que se generó la cotización.

## 13. Flujo de compra

### 13.1. Secuencia implementada (`buy.service.ts`)

El proceso de compra se ejecuta dentro de una transacción de PostgreSQL, utilizando bloqueos de filas para proteger la consistencia de los saldos y evitar el uso simultáneo de una misma cotización.

La secuencia implementada es la siguiente:

1. **Validación inicial:** el controlador obtiene el `userId` del JWT y valida el body mediante `buyRequestSchema`, que requiere `quoteId`, `type: "BUY"` e `idempotencyKey`.

2. **Validación de identificadores:** el servicio vuelve a validar `quoteId` e `idempotencyKey` mediante una expresión regular UUID. Si alguno es inválido, genera:
   - `400 INVALID_QUOTE_ID`.
   - `400 INVALID_IDEMPOTENCY_KEY`.

3. **Inicio de transacción:** ejecuta `BEGIN` utilizando una conexión dedicada del pool.

4. **Bloqueo de cotización:** consulta la cotización mediante `SELECT ... FROM quotes WHERE id = $1 FOR UPDATE`. Si no existe o pertenece a otro usuario, genera `404 QUOTE_NOT_FOUND`.

5. **Bloqueo de billetera:** consulta la billetera del usuario mediante `SELECT id FROM wallets WHERE user_id = $1 FOR UPDATE`. Si no existe, genera `404 WALLET_NOT_FOUND`.

6. **Validación de idempotencia:** consulta si la clave ya fue utilizada, mediante un `LEFT JOIN` con `quotes`.
   - Si la clave corresponde a otra operación, genera `409 IDEMPOTENCY_CONFLICT`.
   - Si corresponde a la misma operación, ejecuta `COMMIT` y devuelve la operación original con `replayed = true`.

7. **Validación de vigencia:** si `expires_at <= ahora`, genera `409 QUOTE_EXPIRED`.

8. **Validación de uso:** si `used_at` tiene un valor, genera `409 QUOTE_ALREADY_USED`.

9. **Preparación de balances:** asegura la existencia de las filas de balance para ambas monedas mediante `ON CONFLICT DO NOTHING`.

10. **Débito de moneda origen:** realiza el débito condicionado al saldo disponible mediante `AND b.amount >= importe`. Si no hay saldo suficiente, genera `409 INSUFFICIENT_FUNDS`.

11. **Acreditación de moneda destino:** acredita el importe calculado y almacenado en la cotización.

12. **Registro de transacción:** inserta el registro en `transactions` con:
    - `type = BUY`.
    - `status = COMPLETED`.
    - `quote_id`.
    - `idempotency_key`.

13. **Registro contable:** inserta dos registros en `ledger_entries`:
    - `DEBIT` con importe negativo en la moneda de origen.
    - `CREDIT` con importe positivo en la moneda de destino.

14. **Marcado de cotización:** actualiza `quotes.used_at` mediante `UPDATE quotes SET used_at = NOW() WHERE id = $1 AND used_at IS NULL`. Si no se actualiza ninguna fila, genera `409 QUOTE_ALREADY_USED` como protección adicional.

15. **Finalización:** ejecuta `COMMIT` y devuelve la respuesta. Ante cualquier error, ejecuta `ROLLBACK` y libera la conexión.

### 13.2. Reglas de negocio del flujo

- La cotización debe pertenecer al usuario autenticado, estar vigente y no haber sido utilizada.
- La clave de idempotencia evita ejecutar dos veces una misma operación. Una repetición no modifica los saldos ni genera otro correo de confirmación.
- El orden de validaciones prioriza la idempotencia sobre la expiración y el estado de uso. Por eso, un reintento del cliente puede reconocerse incluso si la cotización ya venció.
- La comisión corresponde al valor almacenado en la cotización; no se vuelve a calcular ni se cobra nuevamente al ejecutar la compra.
- El débito, el crédito, el registro de la transacción, las entradas del ledger y el marcado de la cotización forman parte de una única transacción atómica.
- Después del `COMMIT`, el controlador solicita el envío del correo de confirmación únicamente cuando la compra es nueva (`replayed = false`).

## 14. Historial de transacciones

El contrato completo del endpoint `GET /api/transactions` se encuentra documentado en la sección [9.13. Consulta del historial de transacciones](#913-consulta-del-historial-de-transacciones).

Esta sección establece las semánticas que el frontend debe respetar al consultar y presentar el historial:

- **Información del usuario autenticado:** únicamente se consultan las operaciones del usuario autenticado. El filtro parte de `w.user_id = $1`; el cliente nunca debe enviar un `walletId` ni un `userId`.

- **Tipo de información:** el historial representa las operaciones realizadas por el usuario (`DEPOSIT`, `BUY` y `WITHDRAWAL`). No corresponde a un registro de tasas de cambio ni de precios.

- **Tasa y proveedor:** los campos `exchangeRate` y `provider` provienen de la cotización asociada. En depósitos y retiros, ambos valores son `null`.

- **Paginación:** la respuesta incluye `page`, `limit`, `total` y `totalPages`. Los registros se ordenan por fecha descendente.

- **Rango de fechas:** los filtros `from` y `to` se interpretan en UTC:
  - `from`: desde el inicio del día indicado.
  - `to`: hasta el inicio del día siguiente, utilizando un límite exclusivo.

- **Consulta de saldos:** los saldos actuales se obtienen mediante `GET /api/wallet/balances`. El historial no devuelve el saldo actual de la billetera.

## 15. Confirmaciones por correo

El módulo Email prepara las confirmaciones de `BUY`, `DEPOSIT` y `WITHDRAWAL` después de completar la operación. El envío se delega a una Vercel Function del proyecto frontend, que construye el correo y utiliza Amazon SES. El backend conserva la decisión de cuándo notificar y obtiene los datos del usuario y de la operación desde PostgreSQL.

**Componentes principales:**

| Archivo o componente | Responsabilidad |
|---|---|
| `config/email.config.ts` | Valida `EMAIL_FUNCTION_URL` y `EMAIL_FUNCTION_SECRET`; fija el timeout HTTP en 5000 ms. |
| `schemas/email.schema.ts` | `operationConfirmationSchema` valida el body por operación y `emailFunctionResponseSchema` exige un `messageId` no vacío. |
| `services/email.service.ts` | `sendOperationConfirmation(input)` valida, llama a Vercel mediante `httpPost()` y devuelve `Promise<boolean>`. |
| `services/operation-notification.service.ts` | `notifyUserOperation(userId, operation)` obtiene los datos del usuario y de la cotización, y prepara el body. |
| `src/utils/httpClient.ts` | Transporte HTTP compartido: JSON, encabezados, timeout y clasificación de errores. |

Las rutas de los primeros cuatro archivos son relativas a `src/modules/email/`. Las plantillas, el cliente SES y sus credenciales pertenecen al proyecto frontend y no forman parte de este módulo.

### 15.1. Flujo de notificación

1. El servicio financiero confirma la operación mediante `COMMIT`.
2. El controlador invoca `notifyUserOperation` únicamente para operaciones nuevas (`replayed = false`). Una repetición idempotente no solicita otro correo.
3. El servicio consulta los datos públicos del usuario (`name` y `email`). Para `BUY`, recupera las condiciones completas de la cotización original, sin volver a consultar tasas ni recalcular importes.
4. Normaliza la fecha con `.toISOString()` y los importes con dos decimales. `sendOperationConfirmation` valida el objeto mediante `operationConfirmationSchema`.
5. El backend envía el body a Vercel con el secreto compartido. La función valida los datos, selecciona la plantilla y solicita el envío a SES.
6. El backend valida que la respuesta incluya un `messageId` no vacío y devuelve `true`. Si no puede confirmar el resultado, devuelve `false`.

```text
Operación nueva confirmada en PostgreSQL
    → notifyUserOperation(): datos del usuario y de la operación
    → sendOperationConfirmation(): validación y POST autenticado
    → Vercel Function: plantilla y envío mediante SES
```

### 15.2. Solicitud a la función de Vercel

La llamada es entre servidores y utiliza el endpoint configurado en `EMAIL_FUNCTION_URL`:

```http
POST <EMAIL_FUNCTION_URL>
Content-Type: application/json
Authorization: Bearer <EMAIL_FUNCTION_SECRET>
```

Se utiliza `httpPost()` con un timeout de **cinco segundos**, incluida la lectura de la respuesta, y sin reintentos automáticos. El cliente serializa el body y rechaza estados HTTP no exitosos.

La respuesta de éxito acordada con la función es HTTP `202` con:

```json
{
  "messageId": "identificador-asignado-por-ses"
}
```

El servicio exige una respuesta HTTP exitosa y un `messageId` válido para devolver `true`. Ante configuración inválida, errores HTTP, fallos de red, timeout o una respuesta inválida, registra una advertencia (`warn`) mediante `logger` y devuelve `false`. El registro incluye el identificador de operación, el tipo de error y, cuando existe, el estado HTTP; no incluye el secreto ni el contenido del correo.

La función puede responder `400 VALIDATION_ERROR`, `401 UNAUTHORIZED`, `405 METHOD_NOT_ALLOWED`, `500 INTERNAL_SERVER_ERROR` o `502 EMAIL_SEND_FAILED`. Son respuestas de la integración interna: no se trasladan como errores financieros al usuario.

**Aislamiento de las operaciones financieras:**

El envío de correo no revierte una operación financiera que ya fue confirmada mediante `COMMIT`. Por lo tanto, un fallo en la notificación no afecta la compra, el depósito o el retiro ya realizado.

Si la petición vence o falla después de que la función haya enviado el correo, el backend puede no recibir la confirmación aunque SES lo haya aceptado. No se reintenta automáticamente ni se activa un envío directo alternativo desde Railway. La configuración del SDK de SES dentro de Vercel corresponde al proyecto que ejecuta la función.

### 15.3. Contenido de las plantillas

Las plantillas HTML/texto se ejecutan en Vercel. El contrato conserva los nombres y datos del módulo original:

| Campos | Formato |
|---|---|
| Comunes a todas las operaciones | `type`, `to`, `userName`, `transactionId`, `completedAt`. Todos obligatorios; correo válido y nombre e identificador no vacíos. |
| `DEPOSIT` y `WITHDRAWAL` | `currency` y `amount`. En depósitos, el importe acreditado; en retiros, el descontado. |
| `BUY` | `quoteId` (UUID), `sourceCurrency`, `targetCurrency`, `sourceAmount`, `feePercentage`, `feeAmount`, `amountToConvert`, `exchangeRate`, `targetAmount`, `provider`. |

- Las monedas admitidas son `USD`, `EUR` y `ARS`.
- Los importes monetarios son strings con punto decimal y exactamente dos decimales.
- `feePercentage` es un número mayor o igual a cero y menor que 100; `exchangeRate` es un número positivo.
- `provider` puede ser `frankfurter` o `exchange-rate-api`.
- `completedAt` representa la confirmación de la operación. El esquema admite ISO con zona horaria y el servicio lo envía en UTC terminado en `Z`.
- Se conservan `userName` y `completedAt`; no se renombran a `name` ni `createdAt`. El body de retiro no requiere `feeAmount` ni `totalDebited`.

El contenido esperado de los comprobantes es:

| Tipo de operación | Información incluida |
|---|---|
| Compra (`BUY`) | Importes, comisión, tasa de cambio, proveedor (`Frankfurter` o `ExchangeRate-API`) y fechas. |
| Depósito (`DEPOSIT`) | Moneda, importe e identificador de la operación. |
| Retiro (`WITHDRAWAL`) | Moneda, importe e identificador de la operación. |

Las plantillas compartidas con el proyecto frontend utilizan `escapeHtml` para escapar contenido dinámico antes de incorporarlo al HTML. Su construcción y sus pruebas pertenecen a ese proyecto; el backend prueba la preparación de datos y la solicitud HTTP.

### 15.4. Consideraciones y limitaciones

- El backend no expone endpoints para enviar correos manualmente. La función de Vercel recibe únicamente las solicitudes autenticadas con el secreto compartido; el navegador no debe invocarla con ese secreto.
- No se persiste una cola de correo ni se implementa deduplicación por `transactionId` en este módulo. La omisión de notificaciones en repeticiones idempotentes la realizan los controladores.
- El `messageId` devuelto por la función identifica la aceptación por SES; no garantiza que el correo haya llegado a la bandeja de entrada.
- La entrega depende de la configuración de la cuenta (sandbox o producción), de las identidades verificadas y de los sistemas receptores.

La verificación automatizada del backend simula la llamada HTTP. La validación del envío real requiere probar el despliegue de la función con su configuración de SES.

## 16. Manejo de errores

El archivo `src/middleware/errorHandler.ts` define la clase `AppError(statusCode, message, code)` y el manejador global de errores de la aplicación.

### 16.1. Formato del manejador global

Cuando se recibe un error de tipo `AppError`, el manejador responde con la siguiente estructura:

```json
{
  "status": "error",
  "code": "ERROR_CODE",
  "message": "Descripción del error"
}
```

Cuando recibe un error no tipado, responde con código HTTP `500` y la siguiente estructura:

```json
{
  "status": "error",
  "code": "INTERNAL_SERVER_ERROR",
  "message": "Internal server error"
}
```

El manejador también registra el error recibido mediante `console.error(err)`.

### 16.2. Formatos de error por origen

La API presenta diferentes estructuras de error según el controlador, servicio o middleware que origine la respuesta.

| Origen | Formato de respuesta | Ejemplo |
|---|---|---|
| Manejador global (`AppError`) | `{ status, code, message }` | `IDEMPOTENCY_CONFLICT`, `INSUFFICIENT_FUNDS`, `QUOTE_EXPIRED` |
| Controlador de depósitos (validación) | `{ status, code, message, errors: [{ field, message }] }` | `VALIDATION_ERROR` |
| Controlador de compras (validación) | `{ status, code, message, errors: [{ field, message }] }` | `VALIDATION_ERROR` |
| Controlador de retiros (validación) | `{ message, errors }` | Datos de retiro inválidos |
| Historial (validación) | `{ status, code, message, errors: flatten }` | `VALIDATION_ERROR` |
| Rates, Quotes e historial de tasas | `{ message, code }` | `VALIDATION_ERROR`, `FX_PROVIDERS_UNAVAILABLE`, `SAME_CURRENCY` |
| Chat (validación) | `{ message, code }` | `VALIDATION_ERROR` |
| Chat (límite, contexto y disponibilidad) | `{ status, code, message }` | `RATE_LIMIT_EXCEEDED`, `CHAT_CONTEXT_UNAVAILABLE`, `CHAT_UNAVAILABLE` |
| Auth (controlador y servicio) | `{ message }` o `{ message, errors }` | Correo ya registrado, credenciales incorrectas |
| Middleware JWT | `{ message }` | Token inválido o expirado |
| Balances (404) | `{ message: "Wallet not found" }` | Billetera no encontrada |

**Implicación para el frontend:**

El frontend debe tratar cada endpoint según su contrato documentado en la sección 9. No es posible utilizar un único parser de errores para toda la API, debido a la heterogeneidad real de las respuestas.

### 16.3. Códigos de error de negocio

Los códigos observados en la implementación incluyen:

| Código | Descripción general |
|---|---|
| `VALIDATION_ERROR` | Error de validación de datos. |
| `SAME_CURRENCY` | Las monedas de origen y destino son iguales. |
| `QUOTE_AMOUNT_OUT_OF_RANGE` | Importe de cotización fuera del rango permitido. |
| `QUOTE_AMOUNT_BELOW_MINIMUM` | Importe inferior al mínimo permitido. |
| `FX_PROVIDERS_UNAVAILABLE` | Proveedores de tasas de cambio no disponibles. |
| `FX_HISTORY_UNAVAILABLE` | Historial de tasas no disponible. |
| `RATE_LIMIT_EXCEEDED` | Límite de solicitudes del chatbot superado. |
| `CHAT_UNAVAILABLE` | No se obtuvo una respuesta utilizable del chatbot. |
| `CHAT_CONTEXT_UNAVAILABLE` | No se pudo consultar el contexto personal necesario para responder. |
| `INVALID_CURRENCY` | Moneda inválida. |
| `INVALID_AMOUNT` | Importe inválido. |
| `INVALID_IDEMPOTENCY_KEY` | Clave de idempotencia inválida. |
| `INVALID_QUOTE_ID` | Identificador de cotización inválido. |
| `WALLET_NOT_FOUND` | Billetera no encontrada. |
| `QUOTE_NOT_FOUND` | Cotización no encontrada. |
| `IDEMPOTENCY_CONFLICT` | Conflicto con una clave de idempotencia existente. |
| `QUOTE_EXPIRED` | Cotización vencida. |
| `QUOTE_ALREADY_USED` | Cotización utilizada previamente. |
| `INSUFFICIENT_FUNDS` | Saldo insuficiente. |
| `BALANCE_NOT_FOUND` | Balance no encontrado. |
| `WITHDRAWAL_BELOW_MINIMUM` | Retiro inferior al mínimo permitido. |
| `INTERNAL_SERVER_ERROR` | Error interno del servidor. |

## 17. Logger

El archivo `src/utils/logger.ts` implementa el sistema de registro de eventos de la aplicación.

### 17.1. Formato y niveles de registro

El logger emite una línea en formato JSON por cada registro, con los siguientes campos:

| Campo | Descripción |
|---|---|
| `ts` | Fecha y hora del registro en formato ISO. |
| `level` | Nivel de registro. |
| `message` | Mensaje del registro. |
| `context` | Información adicional asociada al evento. |

Los niveles disponibles son:

- `debug`
- `info`
- `warn`
- `error`

La variable de entorno `LOG_LEVEL` establece el nivel mínimo de registro. Su valor por defecto es `info`.

**Comportamiento de configuración:**

- `silent` desactiva la salida del logger.
- Un valor desconocido se comporta como `info`.
- Los niveles `debug` e `info` escriben en `stdout`.
- Los niveles `warn` y `error` escriben en `stderr`.

### 17.2. Sanitización y serialización

El logger aplica medidas para evitar la exposición de información sensible:

**Sanitización de claves sensibles:**

Mediante una expresión regular, identifica las siguientes claves y reemplaza sus valores por `[REDACTED]`:

- `password`
- `token`
- `secret`
- `authorization`
- `api_key`
- `apiKey`
- `card_number`
- `cardNumber`
- `cvv`
- `iban`

**Enmascaramiento de claves en URLs:**

También enmascara la clave incluida en las URLs de ExchangeRate-API, conservando el prefijo:

```text
https://v6.exchangerate-api.com/v6/…
```

**Serialización de datos:**

El logger contempla los siguientes casos:

- Los errores se serializan con `name`, `message` y `stack`.
- Los valores `BigInt` se convierten a string.
- Las referencias circulares o repetidas se representan como `[Circular]`.
- Si la serialización falla, se emite un registro de respaldo.

### 17.3. Uso en la aplicación

El logger se utiliza, entre otros lugares, en:

- Fallback de proveedores de tasas de cambio (FX).
- Caché de tasas.
- Validación de usuarios.
- Envío de correos electrónicos.

**Consideración:** los mensajes de error producidos durante el `ROLLBACK` de los servicios financieros utilizan `console.error` directamente y no el logger. Este comportamiento fue observado en los servicios `deposit`, `withdrawal` y `buy`.

## 18. Pruebas y validaciones

El proyecto utiliza **Vitest** para ejecutar la suite de pruebas automatizadas en entorno `node`.

La configuración contempla archivos con el patrón:

```text
tests/**/*.test.ts
```

### 18.1. Resultados de la suite

La revisión de `feat/chat-product-guide` finalizó con **342 pruebas aprobadas en 41 archivos**, incluyendo 38 pruebas de FAQ y recorridos. Pasaron `npm run typecheck`, `npx tsc --project tests/tsconfig.json --noEmit` y `git diff --check`. Los proveedores de IA se simulan: el estilo de las respuestas y el rechazo de consultas ajenas también requieren comprobación manual con los proveedores reales.

**Antecedente de la migración del correo:**

La verificación local posterior a la migración del correo a Vercel, sobre `feat/email-vercel-function`, finalizó con **289 pruebas en verde**, `npm run typecheck` sin errores y la comprobación de tipos de tests mediante `npx tsc --project tests/tsconfig.json --noEmit` sin errores. Las pruebas de correo utilizan HTTP simulado; este resultado no comprueba un envío real desde Vercel.

**Antecedente de auditoría:**

```text
Test Files  37 passed (37)
Tests       252 passed (252)
Duration    ~12.45 s
```

Los resultados corresponden a la suite completa en verde al momento de la auditoría, realizada el **9 de diciembre de 2026** sobre la rama `feat/backend-wallet-routes`.

Los resultados se reconfirmaron sin cambios el **11 de diciembre de 2026**, durante la revisión documental: 37 archivos y 252 pruebas en verde.

El bloque de auditoría anterior es histórico: corresponde a la versión previa al chatbot y a la migración del correo, no al total actual de pruebas.

**Cobertura de pruebas:** este documento no declara ningún porcentaje de cobertura, ya que no se identificó una herramienta de cobertura ni un script asociado en el código revisado.

### 18.2. Organización y alcance de las pruebas

| Grupo | Archivos de prueba | Qué cubren |
|---|---|---|
| Aplicación y middleware | `app.test.ts`, `middleware/auth.middleware.test.ts`, `middleware/errorHandler.test.ts` | Express, CORS, `/health`, JWT y manejador global de errores. |
| Utils | `utils/httpClient.test.ts`, `utils/logger.test.ts` | Timeout, reintentos, errores HTTP y sanitización del logger. |
| Auth | `auth.controller/schema/service.test.ts` | Registro, login, validaciones y generación de token. |
| Rates | `frankfurterClient`, `exchangeRateApiClient`, `fx.service`, `fxCache`, `fxHistory.service`, `rates.routes`, `ratesHistory.routes`, `ratesHistory.schema` | Proveedores, fallback, caché, historial y contratos HTTP. |
| Quotes | `quote.routes`, `quote.schema`, `quote.service`, `quoteCalculator` | Cálculo decimal, comisión, mínimos, vigencia, persistencia y errores. |
| Wallet | `buy.controller`, `buy.service`, `deposit.schema/service`, `withdrawal.controller/service`, `wallet.controller/service/routes`, `transaction-history.*`, `chat-*-context` | Depósitos, retiros, compras, saldos, historial e idempotencia. |
| Email | `email.service`, `operation-notification.service` | Preparación de los datos del usuario y cotización, validación del body y configuración, POST autenticado a Vercel, respuesta con `messageId`, y manejo de errores HTTP, red y timeout. |
| Chat | `chat.schema`, `chatRateLimiter`, `faq.service`, `chat.service`, `chat.routes` | Validación estricta, límite por usuario, reconocimiento de preguntas y alias, recorridos de la aplicación, valores configurables del cotizador, consultas ambiguas, contexto personal, reintento y respaldo, cancelación global y endpoint protegido con JWT. |

Las pruebas del cliente HTTP compartido también contemplan solicitudes POST y cancelación externa. La función de correo y los proveedores de IA se simulan en las pruebas de los servicios correspondientes. Las pruebas de las plantillas y de la función de envío pertenecen al proyecto frontend.

### 18.3. Comandos disponibles

Los siguientes comandos permiten ejecutar las pruebas y validaciones del proyecto:

| Comando | Descripción |
|---|---|
| `npm test` | Ejecuta la suite completa de pruebas. |
| `npm run test:watch` | Ejecuta las pruebas en modo observación. |
| `npm run typecheck` | Ejecuta la verificación de tipos del proyecto. |
| `npx tsc --project tests/tsconfig.json --noEmit` | Verifica los tipos de los archivos de prueba sin generar archivos de salida. |

### 18.4. Consideraciones sobre las pruebas

- Las consultas a proveedores externos se simulan durante las pruebas.
- Las pruebas de timeout y vencimiento utilizan temporizadores simulados.
- Supertest se utiliza para realizar pruebas de endpoints.
- La auditoría ejecutó `npm run typecheck` sin errores de tipos.
- La auditoría ejecutó `npm test` con toda la suite en verde.
- Durante la auditoría documental no se modificó ni se añadió ninguna prueba.

## 19. Despliegue

### 19.1. Lista de verificación para el despliegue

Para desplegar EscalaPay en una plataforma compatible con Node.js, como Railway, se recomienda revisar la siguiente lista de verificación:

- [ ] Configurar las variables de entorno necesarias.
- [ ] Configurar la conexión a PostgreSQL mediante `DATABASE_URL` o las variables `DB_*`.
- [ ] Configurar `JWT_SECRET`.
- [ ] Configurar `EMAIL_FUNCTION_URL` y `EMAIL_FUNCTION_SECRET` en Railway; el secreto debe coincidir con el de Vercel.
- [ ] Confirmar que la función de correo esté desplegada en la URL configurada y tenga su remitente, región y credenciales de SES en Vercel.
- [ ] Verificar una notificación real de una operación nueva y retirar las variables antiguas de envío directo de Railway después de desplegar la migración.
- [ ] Configurar la clave de ExchangeRate-API.
- [ ] Ejecutar las migraciones mediante `npm run migrate`.
- [ ] Compilar el proyecto mediante `npm run build`.
- [ ] Iniciar la aplicación mediante `npm run start`.
- [ ] Verificar el endpoint `/health`.
- [ ] Verificar la configuración de CORS para el origen del frontend.
- [ ] Mantener los secretos fuera del repositorio.

### 19.2. Estado de la evidencia en el repositorio

La siguiente tabla distingue los elementos verificables en el código de aquellos que no cuentan con evidencia suficiente de despliegue:

| Elemento | Estado en el código revisado |
|---|---|
| Scripts `build`, `start` y `migrate` | Existen en `package.json` (verificable). |
| Compilación TypeScript a `dist/` | `tsconfig` define `outDir: "./dist"`; existe un directorio `dist/` local, generado e ignorado por Git. |
| Archivos de despliegue (`Dockerfile`, `Procfile`, `railway.json`, `railway.toml`, `.nvmrc`, `.github/workflows`) | No existen en el repositorio. No hay configuración de despliegue ni integración continua. |
| Campo `engines` en `package.json` | No existe. |
| URL de un entorno desplegado | No hay una URL de backend configurada en el código. Solo se identifican los orígenes CORS del frontend. No verificado en el código revisado. |
| Estado real del servicio, de SES y de la base de datos de producción | No verificado en el código revisado. |
| Integración de correo | El backend valida y solicita el envío mediante HTTP. La función y la configuración de SES se despliegan desde el proyecto frontend; los tests locales simulan esa llamada. |

### 19.3. Recomendaciones de despliegue

Las siguientes recomendaciones corresponden a tareas futuras y no a funcionalidades existentes en el repositorio:

- Definir el proceso de despliegue en el repositorio mediante un `Dockerfile` o el archivo de configuración de la plataforma elegida, para que sea reproducible.
- Ejecutar las migraciones de forma controlada antes de recibir tráfico y verificar `/health` después del inicio.
- Restringir CORS al origen exacto del frontend del entorno y revisar la configuración cuando cambie el dominio.
- Mantener los secretos únicamente en el gestor de variables de entorno de la plataforma. Nunca incluirlos en el repositorio ni en capturas de pantalla.

## 20. Integración Backend–Frontend

Para garantizar una integración consistente entre los equipos de backend y frontend, se deben respetar los siguientes acuerdos y contratos:

1. **Acordar los contratos antes de implementar:** definir método HTTP, ruta, headers, payload, respuesta y códigos de error. Cualquier cambio en el contrato debe coordinarse entre ambos equipos.

2. **Autenticación:** enviar el JWT mediante el header `Authorization: Bearer <token>` en todas las rutas privadas. No enviar `userId` ni `walletId`, ya que el backend los obtiene del token.

3. **Formato de importes:** tratar los montos monetarios como strings con dos decimales. Las tasas de cambio y los porcentajes se reciben como números.

4. **Idempotencia:** utilizar claves UUID de idempotencia en depósitos, retiros y compras. Ante fallos de red, realizar los reintentos con la misma clave. Una respuesta HTTP `200` indica que se reconoció una repetición de la operación.

5. **Proceso de cotización y compra:** crear primero la cotización mediante `POST /api/quotes` y ejecutar posteriormente la compra utilizando su `quoteId`. El frontend nunca debe enviar tasas ni comisiones calculadas por su cuenta.

6. **Campo obligatorio en compras:** incluir `type: "BUY"` en las solicitudes a `POST /api/transactions`, ya que es obligatorio en `buyRequestSchema`.

7. **Tasas de referencia:** tratar `GET /api/rates` y `GET /api/rates/history` como consultas de tasas de referencia. La compra utiliza las condiciones de la cotización persistida.

8. **Estados de interfaz:** gestionar los estados de carga, éxito y error para cada endpoint, respetando los formatos de error heterogéneos documentados en la sección 16.

9. **Vigencia de las cotizaciones:** considerar el tiempo de vigencia de la cotización, cuyo valor predeterminado es de 60 segundos. Si expira, se debe crear una nueva antes de reintentar la compra.

10. **Configuración CORS:** los orígenes permitidos son:
    - `http://localhost:5173`
    - `https://frontend-escalapay.vercel.app`

    Los demás orígenes serán rechazados.

11. **Chatbot:** enviar únicamente `{ message }` a `POST /api/chat` con JWT y mostrar `reply` como texto. Configurar un timeout de **20 segundos solo para Chat**, gestionar HTTP `429` y `503`, y no enviar roles ni el historial visual al backend.

12. **Confirmaciones por correo:** el backend prepara el body y llama a la función de Vercel después del `COMMIT`, solo para operaciones nuevas. La función conserva el contrato descrito en la [sección 15](#15-confirmaciones-por-correo). El secreto es exclusivamente de servidor a servidor y el navegador no debe solicitar otro envío al completar la operación.

## 21. Reglas de negocio

La siguiente tabla resume las reglas de negocio identificadas en el código y sus respectivas fuentes de implementación.

| Regla | Valor observado en el código | Fuente |
|---|---|---|
| Monedas de la billetera | USD, EUR y ARS. Los balances iniciales se crean en `0.00`. | Migraciones `002` y `003`, `auth.service`. |
| Modo de cotización | Solo `SEND`. | `quote.schema` (`z.literal`) y restricción `CHECK mode = 'SEND'`. |
| Comisión por defecto | 1 % sobre el importe de origen, descontada antes de aplicar la tasa. | `getQuoteConfig` / `QUOTE_FEE_PERCENTAGE`. |
| Spread propio | No se aplica. | `quoteCalculator`. |
| Mínimos de cotización | USD 5.00, EUR 5.00 y ARS 10000.00. Configurables por entorno. | `QUOTE_MIN_*`. |
| Mínimos de retiro | USD 2.00, EUR 2.00 y ARS 1000.00. Valores definidos directamente en el servicio. | `withdrawal.service.ts`. |
| Vigencia de la cotización | 60 segundos por defecto (`QUOTE_TTL_SECONDS`). | `getQuoteConfig`. |
| Redondeo monetario | Dos decimales, `ROUND_HALF_UP`, mediante `decimal.js` con precisión 40. | `quoteCalculator`. |
| Cotización de uso único | `used_at` se marca al ejecutar la compra. Un segundo intento de compra genera `409 QUOTE_ALREADY_USED`. | `buy.service`. |
| Idempotencia | UUID por operación. Misma clave y mismos datos = repetición reconocida (`200`); datos diferentes = `409`. | Servicios Wallet. |
| Depósito | Acredita sin comisión; registra un `CREDIT` positivo en el ledger. | `deposit.service`. |
| Retiro | Sin comisión; exige saldo suficiente y registra un `DEBIT` negativo en el ledger. | `withdrawal.service`. |
| Compra | Débito en moneda de origen y crédito en moneda destino utilizando los importes de la cotización; comisión única. | `buy.service`. |
| Saldo no negativo | Restricción `CHECK amount >= 0` y débito condicionado en SQL. | Migración `001` / servicios. |
| Estado de transacción | La base de datos admite únicamente `COMPLETED`. | Migración `005`. |
| Tasa de la compra | Se obtiene de la cotización asociada; la tabla `transactions` no almacena la tasa. | `buy.service`. |
| Token | JWT con `sub` correspondiente al usuario, vigencia de un día y sin refresh token. | `auth.service`. |
| Correo | Se solicita a Vercel únicamente para operaciones nuevas y después del `COMMIT`, con timeout HTTP de cinco segundos y sin reintentos automáticos del backend. Un fallo no revierte la operación. | Controladores, `email.config` y `email.service`. |

## 22. Alcance, limitaciones y pendientes

### 22.1. Funcionalidades implementadas

Las siguientes funcionalidades están respaldadas por el código y las pruebas del proyecto:

- Registro, inicio de sesión y consulta del perfil mediante JWT; creación automática de billetera y balances por usuario.
- Consulta de saldos, depósitos y retiros simulados con idempotencia y registro en el ledger.
- Cotizador en modo `SEND`, con comisión, mínimos, precisión decimal, vigencia y persistencia.
- Compra basada en una cotización, con bloqueos, idempotencia, registro en el ledger y marcado de uso.
- Historial de transacciones con filtros y paginación.
- Consulta de tasas actuales con fallback y caché, e historial de tasas mediante Frankfurter.
- Preparación y solicitud de confirmaciones para `BUY`, `DEPOSIT` y `WITHDRAWAL` a una Vercel Function que envía mediante AWS SES.
- Chatbot mediante `POST /api/chat`, protegido con JWT, con guía central de la aplicación, recorridos con flechas, FAQ locales, contexto personal de solo lectura, proveedores Gemini/OpenRouter y límite por usuario.
- Manejo centralizado de errores, logger con sanitización y suite de 342 pruebas en verde en 41 archivos en la revisión de la guía del chat (ver sección 18.1).

### 22.2. Funcionalidades no implementadas

Las siguientes capacidades no deben considerarse disponibles en la versión actual:

- Procesamiento real de pagos, recaudos o desembolsos. Todas las operaciones monetarias son simuladas.
- Refresh token, sesiones persistentes más allá de un día, roles o permisos.
- Moneda COP como balance almacenado. La billetera opera únicamente con USD, EUR y ARS.
- Endpoint público para enviar correos manualmente ni garantía de entrega de los correos a la bandeja de entrada.
- Historial de tasas como registro de operaciones del usuario ni historial de precios minuto a minuto.
- Endpoints independientes para los servicios de contexto de Chat. Sus funciones de lectura ya se utilizan internamente al responder consultas personales.
- Configuración de despliegue en el repositorio, integración continua y medición de cobertura.
- Lint y formateo automatizados. No hay scripts ni configuración asociados en el repositorio.

### 22.3. Pendientes y recomendaciones

Los siguientes puntos corresponden a recomendaciones y posibles mejoras futuras; no representan funcionalidades existentes:

1. **Ejemplos de compra:** mantener los ejemplos alineados con el esquema implementado. El campo `type: "BUY"` es obligatorio y su ausencia genera `400 VALIDATION_ERROR`.

2. **Contrato de errores:** evaluar la unificación de los formatos de error de validación, ya que actualmente conviven tres estructuras diferentes, como se documenta en la sección 16.1.

3. **Respuesta de depósitos:** documentar explícitamente el campo `replayed` y la diferencia entre las respuestas HTTP `201` (operación nueva) y `200` (repetición reconocida).

4. **Versión de Node.js:** declarar el campo `engines` en `package.json` y establecer la versión mínima de Node.js soportada.

5. **Cobertura de pruebas:** incorporar una herramienta de cobertura y su script asociado si se desea publicar porcentajes de cobertura.

6. **Guía y contexto de Chat:** mantener los recorridos alineados con los nombres y pasos del frontend, y documentar cualquier ampliación de los datos personales disponibles para el asistente. Los servicios actuales son internos y de solo lectura.

## 23. Glosario

| Término | Definición en el contexto de EscalaPay |
|---|---|
| **JWT** | JSON Web Token firmado con `JWT_SECRET`; identifica al usuario en la propiedad `sub` con vigencia de 1 día. |
| **Idempotencia** | Clave UUID que permite reintentar una operación sin ejecutarla dos veces (200 = repetición reconocida). |
| **Ledger** | Libro de movimientos (`ledger_entries`): cada transacción registra deltas por moneda; negativo = `DEBIT`, positivo = `CREDIT`. |
| **Cotización** | Condiciones calculadas y persistidas en `quotes` (importes, comisión, tasa, vigencia) para ejecutar una compra. |
| **Tasa de referencia** | Valor provisto por Frankfurter o ExchangeRate-API; no es una oferta de mercado vinculante. |
| **Modo SEND** | Modo único de cotización: el usuario indica cuánto entrega y el backend calcula cuánto recibe. |
| **Idempotencia (replay)** | Respuesta 200 con la operación original cuando se repite la misma clave y datos. |
| **COMPLETED** | Único estado permitido en `transactions` según la restricción de la base de datos. |
| **Fallback** | Uso de ExchangeRate-API cuando Frankfurter falla, solo en tasas actuales. |
| **Caché FX** | Map en memoria con TTL (`FX_CACHE_TTL_MS`) por par base+destinos, propia de cada instancia. |
| **SES** | Amazon Simple Email Service v2: acepta el mensaje (`MessageId`) sin garantizar la entrega final. |
| **NUMERIC(18,2)** | Columna decimal de la base de datos; en JSON se serializa como string de dos decimales. |
| **FOR UPDATE** | Bloqueo de fila en PostgreSQL para serializar operaciones concurrentes sobre billeteras/cotizaciones. |
| **Zod** | Librería de validación usada en entradas, configuraciones y respuestas de proveedores externos. |

---

## 24. Chatbot informativo

El módulo `src/modules/chat/` orienta sobre las pantallas y operaciones de EscalaPay. Las consultas personales pueden utilizar contexto autorizado del usuario autenticado. Su contrato HTTP se documenta en [POST /api/chat](#914-post-apichat) y sus variables de entorno en la [sección 5.9](#59-variables-del-chatbot).

### 24.1. Flujo de respuesta

1. Valida el mensaje e identifica mediante patrones si necesita contexto personal.
2. Para preguntas generales, busca una respuesta entre las FAQ locales. Normaliza el texto y contempla preguntas y alias. Responde localmente cuando reconoce una única FAQ; si hay varias coincidencias, continúa con la IA.
3. Para preguntas identificadas como personales, omite las FAQ y consulta los balances existentes y las últimas 10 operaciones del usuario mediante los servicios de Wallet. Si esa consulta falla, devuelve HTTP `503 CHAT_CONTEXT_UNAVAILABLE`.
4. Cuando necesita IA, consulta Gemini con la guía del producto y, si corresponde, el contexto personal. Las instrucciones de sistema se envían separadas del mensaje del usuario.
5. Gemini permite un único reintento, con espera de un segundo, ante errores de red, timeout o estados HTTP `408`, `500`, `502`, `503` y `504`.
6. Si Gemini no entrega una respuesta utilizable, intenta una vez con OpenRouter, siempre que quede presupuesto de tiempo.
7. Si no obtiene respuesta, devuelve HTTP `503 CHAT_UNAVAILABLE`.

Las respuestas de los proveedores se validan antes de devolverlas. El backend construye el objeto `{ reply, provider }`; el modelo genera únicamente el texto de respuesta. `httpPost()` no realiza reintentos automáticos: el servicio Chat controla el reintento de Gemini.

Las FAQ y la IA comparten `knowledge/chatProductGuide.ts`. La guía cubre Dashboard y saldos, navegación, depósitos, retiros, compras, cotizaciones, comisiones, mínimos, Movimientos y filtros, Tasas y períodos del gráfico, comprobantes, acceso y cierre de sesión. La comisión, la vigencia y los mínimos se obtienen de la configuración actual del cotizador.

### 24.2. Límites y tiempos

| Concepto | Comportamiento |
|---|---|
| Mensaje | Máximo de 250 unidades UTF-16 después de `trim()`. |
| Solicitudes | Cinco por usuario autenticado en cualquier ventana móvil de 60 segundos, incluidas FAQ y mensajes inválidos. |
| Contador | En memoria; se reinicia con el proceso y no se comparte entre instancias. |
| Timeout por intento externo | Hasta 4000 ms, limitado también por el tiempo global restante. |
| Presupuesto global de proveedores | 15000 ms, con deadline y cancelación mediante `AbortController`, incluida la espera del reintento. |
| Timeout acordado con frontend | 20000 ms, únicamente para Chat. |

El presupuesto global de 15 segundos corresponde a los proveedores de IA y comienza después de la consulta de contexto personal, cuando existe. Los tiempos no garantizan una duración exacta observada desde el navegador.

### 24.3. Alcance y conversaciones

- El chatbot no ejecuta compras, depósitos ni retiros, y no modifica datos.
- El backend puede consultar los balances y movimientos recientes del usuario autenticado para aportar contexto a la IA. El asistente no debe inventar datos ausentes ni presentar las últimas operaciones como todo el historial.
- Los clientes de IA reciben la guía del producto, el mensaje y, cuando corresponde, el contexto personal de solo lectura. El modelo no tiene herramientas de acceso directo a SQL, archivos u operaciones financieras.
- Las instrucciones piden una explicación breve y, para consultas de uso o navegación, un recorrido con `→` y los nombres reales de las pantallas. No se agregan botones, enlaces ni campos al contrato HTTP.
- Para tasas de cambio, la guía explica cómo utilizar la pantalla Tasas; el chat no incorpora una consulta directa de valores actuales ni crea cotizaciones.
- Cada petición es independiente: no se persisten conversaciones ni se envía al modelo el historial visual del frontend.
- El frontend debe mostrar `reply` como texto; las claves de los proveedores permanecen en el servidor.

### 24.4. Organización de la guía y mantenimiento

| Archivo dentro de `src/modules/chat/` | Responsabilidad |
|---|---|
| `knowledge/chatProductGuide.ts` | Fuente central de información del producto y recorridos verificados del frontend; utiliza la configuración actual de Quotes. |
| `services/faq.service.ts` | Relaciona preguntas y alias con las respuestas de la guía. |
| `prompts/chatSystemPrompt.ts` | Incluye la guía, las instrucciones de estilo y alcance, y el contexto personal autorizado para ambos proveedores de IA. |

Al cambiar una pantalla, actualizar la guía y las pruebas de recorridos en `tests/modules/chat/faq.service.test.ts`. Las pruebas de consultas ajenas o intentos de cambiar instrucciones comprueban que no se resuelvan como FAQ; no demuestran por sí solas el comportamiento de la IA real.

## Mantenimiento del README

Este README debe actualizarse cuando cambien rutas, esquemas de validación, contratos HTTP, reglas financieras, migraciones, variables de entorno o scripts.

Antes de publicar cambios, validar la documentación contra el código y ejecutar las comprobaciones disponibles:

```bash
npm run typecheck
npm test
npm run build
```

No se debe incluir el archivo `.env` ni credenciales reales en el repositorio. Mantener `.env.example` actualizado únicamente con nombres de variables y valores de ejemplo no sensibles.
