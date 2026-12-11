EscalaPay — Backend 💱
Backend de EscalaPay, una billetera digital multimoneda orientada a la consulta de tasas de cambio, cotización y gestión de operaciones financieras simuladas.

La aplicación expone una API REST construida con Node.js, Express y TypeScript. Utiliza PostgreSQL para la persistencia, JWT para la autenticación y servicios externos para consultar tasas de referencia. También incorpora validación de datos, cálculos monetarios con precisión decimal, caché en memoria, manejo de errores y pruebas automatizadas.

Las monedas contempladas en el alcance actual son USD (dólar estadounidense), EUR (euro) y ARS (peso argentino).
📌 Contenido
- Tecnologías
- Arquitectura y estructura
- Requisitos previos
- Instalación
- Variables de entorno
- Ejecución y scripts
- Base de datos y migraciones
- Autenticación
- API y módulos
  - Autenticación
  - Wallet y balances
  - Depósitos y retiros
  - Tasas de cambio
  - Historial de tasas
  - Cotizador
  - Confirmaciones por correo
- Manejo de errores
- Logger
- Pruebas
- Despliegue
- Estado del proyecto
🛠️ Tecnologías
Tecnología	Uso
Node.js	Entorno de ejecución
Express	Construcción de la API REST
TypeScript	Tipado estático
PostgreSQL	Base de datos relacional
JWT	Autenticación de usuarios
bcrypt	Hash de contraseñas
Zod	Validación de datos
decimal.js	Cálculos monetarios y redondeo decimal
Vitest	Pruebas automatizadas
Supertest	Pruebas HTTP
dotenv	Carga de variables de entorno
AWS SDK for JavaScript (SES v2)	Envío de correos electrónicos


Servicios externos
- Frankfurter API v2: proveedor principal de tasas de referencia.
- ExchangeRate-API v6: proveedor secundario para el servicio de tasas.
- Amazon Simple Email Service (SES): envío de correos de confirmación.
📁 Arquitectura y estructura
El proyecto está organizado por módulos y responsabilidades:
back-escalapay/
├── src/
│   ├── client/                 # Integraciones con proveedores externos
│   ├── config/                 # Configuración de PostgreSQL y servicios
│   ├── database/
│   │   ├── migrations/         # Migraciones SQL
│   │   ├── migrate.ts          # Ejecutor de migraciones
│   │   └── testConnection.ts   # Verificación de conexión a DB
│   ├── errors/                 # Errores de clientes y servicios
│   ├── middleware/
│   │   ├── auth.middleware.ts  # Autenticación JWT
│   │   └── errorHandler.ts     # Manejo centralizado de errores
│   ├── modules/
│   │   ├── auth/               # Registro, login y perfil
│   │   ├── email/              # Confirmaciones por correo
│   │   ├── quotes/             # Cotizador de cambios
│   │   └── wallet/             # Wallet, balances y operaciones
│   ├── schemas/                # Esquemas compartidos
│   ├── services/
│   │   └── fxService.ts        # Servicio de tasas de cambio
│   ├── types/                  # Tipos y contratos compartidos
│   ├── utils/                  # Logger, cliente HTTP y caché
│   ├── app.ts                  # Configuración de Express
│   └── server.ts               # Inicio del servidor
├── tests/
│   ├── client/
│   ├── middleware/
│   ├── modules/
│   │   ├── auth/
│   │   ├── email/
│   │   ├── quotes/
│   │   └── wallet/
│   ├── services/
│   ├── utils/
│   ├── app.test.ts
│   └── tsconfig.json
├── .env.example
├── package.json
└── README.md
Dentro de los módulos se separan, según corresponda, controladores, rutas, esquemas, repositorios y servicios. Esta organización permite mantener separadas las responsabilidades HTTP, las reglas de negocio y el acceso a datos.
📋 Requisitos previos
Antes de ejecutar el proyecto, se necesita:
- Node.js 20 o superior, en una versión compatible con las dependencias.
- npm.
- Git.
- PostgreSQL.
📦 Instalación
Clonar el repositorio:
git clone https://github.com/escalapay10/back-escalapay.git
Ingresar al directorio:
cd back-escalapay
Instalar las dependencias:
npm install
Crear un archivo .env en la raíz del proyecto tomando como referencia .env.example.
⚙️ Variables de entorno
Ejemplo de configuración:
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

DATABASE_URL=
JWT_SECRET=
Variable	Descripción
PORT	Puerto del servidor. Por defecto, 3000.
LOG_LEVEL	Nivel mínimo de logs: debug, info, warn, error o silent. Por defecto, info.
EXCHANGE_RATE_API_KEY	Clave de ExchangeRate-API, utilizado como proveedor secundario.
FX_CACHE_TTL_MS	Duración de la caché de tasas en milisegundos. Por defecto, 300000 (cinco minutos).
QUOTE_FEE_PERCENTAGE	Porcentaje de comisión del cotizador. Por defecto, 1 (1 %).
QUOTE_TTL_SECONDS	Vigencia de una cotización en segundos. Por defecto, 60.
QUOTE_MIN_USD	Importe mínimo de origen en USD. Por defecto, 5.00.
QUOTE_MIN_EUR	Importe mínimo de origen en EUR. Por defecto, 5.00.
QUOTE_MIN_ARS	Importe mínimo de origen en ARS. Por defecto, 10000.00.
AWS_REGION	Región de AWS donde está configurado SES.
AWS_ACCESS_KEY_ID	Identificador de la clave del usuario IAM autorizado.
AWS_SECRET_ACCESS_KEY	Clave secreta de AWS. Debe mantenerse privada.
SES_FROM_EMAIL	Dirección remitente verificada en Amazon SES.
DATABASE_URL	Cadena de conexión a PostgreSQL.
JWT_SECRET	Secreto utilizado para firmar y verificar los JWT.


Consideraciones:
- Frankfurter no requiere API key.
- La clave de ExchangeRate-API se obtiene desde la cuenta del proveedor.
- El servidor carga las variables locales mediante dotenv.
- En Railway u otro entorno de despliegue, las variables deben configurarse en el panel de configuración del servicio.
- No se deben subir archivos .env, credenciales ni secretos reales al repositorio. .env.example debe contener únicamente nombres y valores de referencia no sensibles.
🚀 Ejecución y scripts
Desarrollo
npm run dev
Ejecuta el servidor en modo desarrollo mediante tsx watch.
Compilación y ejecución
npm run build
npm run start
Scripts disponibles
Comando	Descripción
npm run dev	Inicia el servidor en modo desarrollo.
npm run build	Compila el código TypeScript.
npm run start	Ejecuta la aplicación compilada.
npm run typecheck	Verifica los tipos de TypeScript sin generar archivos.
npm run migrate	Ejecuta las migraciones pendientes.
npm test	Ejecuta las pruebas con Vitest.
npm run test:watch	Ejecuta Vitest en modo observación.


🗄️ Base de datos y migraciones
EscalaPay utiliza PostgreSQL para almacenar la información persistente. La conexión se centraliza en src/config/database.ts mediante un pool de conexiones.

Las migraciones SQL se encuentran en:
src/database/migrations/
Migraciones
Archivo	Descripción
001_create_initial_schema.sql	Crea la estructura inicial de la base de datos.
002_seed_currencies.sql	Registra las monedas iniciales.
003_seed_initial_balances.sql	Crea balances iniciales en cero para las wallets existentes.


Las monedas iniciales son:
Código	Moneda
USD	Dólar estadounidense
EUR	Euro
ARS	Peso argentino


Ejecutar migraciones
Después de configurar la conexión a PostgreSQL:
npm run migrate
El ejecutor identifica las migraciones pendientes, las ejecuta y registra cuáles fueron aplicadas. La migración de balances iniciales es idempotente para evitar duplicar balances existentes.
🔐 Autenticación
La API utiliza JSON Web Tokens (JWT) para proteger los endpoints privados.

Las rutas protegidas reciben el token mediante el encabezado:
Authorization: Bearer <token>
El token tiene una duración de un día. Actualmente no se implementa refresh token.

Las contraseñas se almacenan utilizando bcrypt y no se incluyen en las respuestas de la API.

El identificador del usuario se obtiene del token autenticado en los endpoints protegidos; el Frontend no debe enviar un userId para actuar en nombre de un usuario.
🔌 API y módulos
La API utiliza el prefijo /api. Los ejemplos de respuesta incluidos en este documento son ilustrativos; los valores reales dependen de los datos y de la configuración del entorno.
1. Módulo de autenticación
Permite registrar usuarios, iniciar sesión y consultar el perfil del usuario autenticado.
Método	Endpoint	Descripción	Autenticación
POST	/api/auth/register	Registro de usuario	No
POST	/api/auth/login	Inicio de sesión	No
GET	/api/auth/me	Consulta del perfil autenticado	Sí


Registro
POST /api/auth/register
Content-Type: application/json
Solicitud:
{
  "name": "Usuario Prueba",
  "email": "wallet.test@example.com",
  "password": "WalletTest123"
}
Respuesta exitosa ilustrativa:
{
  "message": "Usuario registrado exitosamente",
  "user": {
    "id": "uuid",
    "name": "Usuario Prueba",
    "email": "wallet.test@example.com"
  },
  "token": "jwt"
}
El registro crea el usuario y su wallet asociada.
Inicio de sesión
POST /api/auth/login
Content-Type: application/json
Solicitud:
{
  "email": "wallet.test@example.com",
  "password": "WalletTest123"
}
Respuesta exitosa ilustrativa:
{
  "message": "Inicio de sesión exitoso",
  "user": {
    "id": "uuid",
    "name": "Usuario Prueba",
    "email": "wallet.test@example.com"
  },
  "token": "jwt"
}
Consulta del perfil
GET /api/auth/me
Authorization: Bearer <token>
Requiere un JWT válido.
2. Módulo Wallet y balances
Cada usuario tiene una wallet asociada, con balances en las monedas contempladas por la aplicación.
Consultar balances
GET /api/wallet/balances
Authorization: Bearer <token>
El usuario se identifica mediante el JWT. El Frontend no necesita enviar un walletId, lo que evita que un usuario consulte la wallet de otro mediante identificadores enviados en la solicitud.

Respuesta exitosa ilustrativa:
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
Funcionamiento:
- La ruta está protegida mediante JWT.
- La wallet se obtiene a partir del usuario autenticado.
- Se consultan los balances asociados a la wallet.
- Se contemplan USD, EUR y ARS.
- Si falta un balance inicial, el servicio puede crearlo con valor cero.
- La creación utiliza una operación idempotente para evitar duplicados.
- Los montos se devuelven como strings para conservar su representación decimal.
3. Depósitos y retiros
El backend permite registrar depósitos y retiros simulados en USD, EUR y ARS. Ambas operaciones requieren autenticación y utilizan claves de idempotencia para evitar duplicar movimientos.
Método	Endpoint	Descripción	Autenticación
POST	/api/deposits	Registra un depósito simulado y acredita el balance.	Sí
POST	/api/withdrawals	Registra un retiro simulado y descuenta el balance.	Sí


Solicitud
Los endpoints reciben una estructura con la moneda, el importe y una clave UUID de idempotencia.
POST /api/deposits
Authorization: Bearer <token>
Content-Type: application/json
Ejemplo de body:
{
  "currency": "USD",
  "amount": "100.00",
  "idempotencyKey": "550e8400-e29b-41d4-a716-446655440000"
}
Para un retiro se utiliza la misma estructura en /api/withdrawals.

Consideraciones:
- El usuario se identifica a partir del JWT.
- Las monedas admitidas son USD, EUR y ARS.
- El importe se envía como string decimal positivo, con hasta dos posiciones decimales.
- idempotencyKey debe ser un UUID.
- Reutilizar una clave con los mismos datos permite reconocer una solicitud repetida; reutilizarla con datos diferentes genera un conflicto.
- Las operaciones se registran en la tabla de transacciones y en el ledger.
- Los retiros validan los mínimos configurados para cada moneda.
- Los depósitos son simulados: no representan un cobro real ni se conectan con un proveedor de pagos.
- Las notificaciones por correo se ejecutan después de confirmar la operación financiera. Un fallo de correo no debe revertir una operación ya confirmada.
Los contratos de solicitud, respuesta, códigos de error y reglas específicas de cada operación deben mantenerse alineados con la documentación API acordada entre Backend y Frontend.
4. Servicio de tasas de cambio
El servicio getFxRates(base, targets) coordina dos proveedores y devuelve las tasas mediante un formato compartido.

Proveedores:
- Frankfurter v2: proveedor principal.
- ExchangeRate-API v6: proveedor secundario.
Flujo de consulta
1. Valida y normaliza la moneda base y las monedas de destino.
2. Elimina destinos duplicados y consulta la caché.
3. Si no hay una respuesta vigente, consulta Frankfurter.
4. Ante errores HTTP, de red, timeout o validación de la respuesta principal, intenta con ExchangeRate-API.
5. Guarda los resultados exitosos en la caché y los devuelve.
6. Si también falla el proveedor secundario, registra el fallo y lanza FxServiceError.
La moneda base no puede aparecer entre los destinos. Las solicitudes inválidas se rechazan antes de consultar la caché o los proveedores.

Las respuestas externas se validan con Zod. Cada cliente verifica que la moneda base y los destinos recibidos correspondan a la solicitud.
Cliente HTTP
El cliente reutilizable httpGet() utiliza fetch nativo y permite realizar peticiones GET con encabezados adicionales y timeout configurable.
- Timeout predeterminado de cuatro segundos por petición, incluida la lectura de la respuesta.
- Distingue errores HTTP, de red o transferencia, timeout y JSON inválido mediante HttpClientError.
- Devuelve unknown para que cada integración valide la estructura recibida.
- Permite un reintento por proveedor, después de esperar 500 ms, ante errores de red, timeout o estados HTTP 408, 500, 502, 503 y 504.
Caché en memoria
La caché utiliza un Map dentro del proceso de Node.js. No requiere PostgreSQL ni servicios adicionales.
- Duración predeterminada de cinco minutos, configurable mediante FX_CACHE_TTL_MS.
- Identifica cada consulta por moneda base y combinación completa de destinos, independientemente del orden.
- Guarda resultados exitosos de cualquiera de los proveedores, conservando su origen y fecha.
- Elimina entradas vencidas al consultarlas y limpia las vencidas al guardar nuevos resultados.
- No genera consultas automáticas al vencer una entrada; la siguiente solicitud obtiene los datos nuevos.
- Se vacía al reiniciar el servidor. Cada instancia mantiene su propia caché.
Una entrada para EUR → USD, ARS no se reutiliza para una consulta de EUR → USD.
Contrato interno
Cada tasa utiliza el contrato FxRate:
interface FxRate {
  base: string;
  quote: string;
  rate: number;
  date: string;
  provider: "frankfurter" | "exchange-rate-api";
}
date representa la fecha de referencia o actualización informada por el proveedor, no el momento en que el backend realizó la consulta.

Estos proveedores ofrecen tasas de referencia. Una petición nueva no garantiza una cotización de mercado en tiempo real ni fija las condiciones de una operación financiera.
Consultar una tasa
GET /api/rates?from=USD&to=ARS
Authorization: Bearer <token>
Parámetros:
Parámetro	Tipo	Descripción
from	string	Moneda de origen. Obligatoria.
to	string	Moneda de destino. Obligatoria y distinta de la moneda de origen.


Los códigos deben tener tres letras. Se eliminan espacios al inicio y al final y se convierten a mayúsculas.

Respuesta exitosa ilustrativa — HTTP 200:
{
  "from": "USD",
  "to": "ARS",
  "rate": 1050.25,
  "provider": "frankfurter",
  "respondedAt": "2026-11-26T16:30:00.000Z"
}
- La respuesta es un objeto directo, sin una propiedad contenedora data.
- rate es un número que indica cuántas unidades de to equivalen a una unidad de from.
- provider identifica el proveedor utilizado.
- respondedAt indica cuándo respondió EscalaPay. No representa la fecha de publicación de la tasa ni necesariamente una consulta nueva al proveedor.
Errores conocidos:
Estado HTTP	Código	Situación
400	VALIDATION_ERROR	Parámetros faltantes, formato inválido o monedas iguales.
503	FX_PROVIDERS_UNAVAILABLE	No se pudieron obtener tasas de ninguno de los proveedores.


Los errores conocidos de Rates utilizan el formato { message, code }. Los errores inesperados se derivan al middleware general.
5. Historial de tasas
El historial consulta Frankfurter v2 y devuelve los puntos disponibles del par de monedas y período solicitados, ordenados por fecha, junto con un resumen de su evolución.
Endpoint
GET /api/rates/history?from=USD&to=EUR&startDate=2026-11-23&endDate=2026-11-26
Authorization: Bearer <token>
Requiere autenticación JWT. Los parámetros se envían en la URL; la petición no lleva body.
Parámetro	Tipo	Descripción
from	string	Moneda de origen.
to	string	Moneda de destino, distinta de la moneda de origen.
startDate	string	Fecha inicial en formato YYYY-MM-DD.
endDate	string	Fecha final en formato YYYY-MM-DD.


Todos los parámetros son obligatorios.

Reglas del período:
- Solo se permiten fechas comprendidas entre el día actual y un año calendario atrás, con ambos límites incluidos.
- La fecha inicial no puede ser posterior a la final.
- No se admiten fechas futuras.
- Los límites se calculan utilizando UTC.
- Los filtros de 7, 30 y 90 días y el período personalizado utilizan este mismo endpoint.
- Para un filtro de N días que incluya hoy, la fecha inicial corresponde a hoy menos N − 1 días.
Respuesta exitosa — HTTP 200
Ejemplo ilustrativo:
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
Campo	Descripción
from / to	Códigos normalizados de las monedas.
startDate / endDate	Período solicitado; no necesariamente coinciden con la fecha del primer y último punto disponible.
provider	Proveedor utilizado; actualmente frankfurter.
points	Puntos disponibles ordenados de la fecha más antigua a la más reciente.
summary	Resumen calculado con los puntos devueltos; es null cuando no hay datos.


El resumen contiene:
- initialRate: primera tasa disponible.
- finalRate: última tasa disponible.
- minRate: menor tasa del período.
- maxRate: mayor tasa del período.
- variationPercentage: variación porcentual entre la tasa inicial y la final, redondeada a dos decimales.
Disponibilidad de datos:
- No se inventan puntos ni se completan fechas faltantes.
- Sin datos, se devuelve HTTP 200 con points: [] y summary: null.
- Con un solo punto, los valores inicial, final, mínimo y máximo coinciden y la variación es cero.
- Son tasas de referencia por fecha, no una serie de movimientos minuto a minuto.
- Esta consulta utiliza Frankfurter y no tiene fallback histórico con el plan gratuito de ExchangeRate-API.
- No utiliza la caché de consultas recientes ni requiere PostgreSQL para obtener los datos.
Errores:
Estado HTTP	Código	Situación
400	VALIDATION_ERROR	Parámetros inválidos, monedas iguales o fechas fuera del período permitido.
503	FX_HISTORY_UNAVAILABLE	Fallo de consulta o respuesta histórica inválida del proveedor.


Este endpoint no representa el historial de operaciones del usuario ni el registro persistente de tasas utilizadas en transacciones.
6. Cotizador de cambios
El módulo Quotes calcula las condiciones de un cambio de moneda y las guarda asociadas al usuario autenticado. Devuelve un quoteId para identificar la cotización al confirmar una operación.

Crear una cotización no reserva ni modifica saldos. La ejecución de la operación se gestiona desde el módulo de operaciones utilizando las condiciones guardadas.
Endpoint
POST /api/quotes
Authorization: Bearer <token>
Content-Type: application/json
El usuario se obtiene del JWT. No se reciben userId, tasas ni comisiones calculadas por el Frontend.
Solicitud
{
  "sourceCurrency": "USD",
  "targetCurrency": "EUR",
  "amount": "100.00",
  "mode": "SEND"
}
Campo	Tipo	Descripción
sourceCurrency	string	Moneda que entrega el usuario: USD, EUR o ARS.
targetCurrency	string	Moneda que recibe, distinta de la moneda de origen.
amount	string	Importe total de origen, incluida la comisión. Positivo, con hasta 16 dígitos enteros y dos decimales como máximo.
mode	string	Actualmente solo se admite SEND: el usuario indica cuánto entrega y el backend calcula cuánto recibe.


Los códigos se normalizan eliminando espacios al inicio y al final y convirtiéndolos a mayúsculas.
Comisión, mínimos y redondeo
- Comisión predeterminada del 1 %, configurable mediante QUOTE_FEE_PERCENTAGE.
- La comisión se descuenta del importe ingresado en la moneda de origen.
- No se aplica un spread comercial propio sobre la tasa de referencia.
- Los cálculos utilizan decimal.js.
- El redondeo monetario se realiza a dos decimales con ROUND_HALF_UP.
Comisión = redondear(importe de origen × porcentaje / 100, 2)
Importe a convertir = importe de origen − comisión
Importe recibido = redondear(importe a convertir × tasa, 2)
Los mínimos se aplican sobre el importe total de origen, antes de descontar la comisión:
Moneda de origen	Mínimo predeterminado
USD	5.00
EUR	5.00
ARS	10000.00


El cotizador reutiliza el servicio FX, incluida su caché vigente, reintentos y fallback entre proveedores.
Respuesta exitosa — HTTP 201
Ejemplo ilustrativo:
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
Los importes monetarios se devuelven como strings con dos decimales. La tasa y el porcentaje son valores numéricos.

La vigencia predeterminada es de 60 segundos, contados después de obtener la tasa y calcular los importes.
Persistencia
El servicio prepara y calcula la cotización; el repositorio la guarda en PostgreSQL asociada al usuario autenticado. Se conservan las condiciones calculadas y el registro se crea sin marcarlo como utilizado.
Errores conocidos
Estado HTTP	Código	Situación
400	SAME_CURRENCY	Las monedas de origen y destino son iguales.
400	QUOTE_AMOUNT_OUT_OF_RANGE	El importe es inválido o el resultado convertido queda fuera del rango permitido.
400	QUOTE_AMOUNT_BELOW_MINIMUM	El importe es inferior al mínimo configurado.
400	VALIDATION_ERROR	Faltan campos o existen datos inválidos.
503	FX_PROVIDERS_UNAVAILABLE	No se pudo obtener una tasa válida.


Los errores conocidos del controlador utilizan el formato { message, code }. Los errores inesperados se derivan al middleware general.
7. Confirmaciones por correo
El módulo Email prepara confirmaciones para operaciones BUY, DEPOSIT y WITHDRAWAL y las envía mediante Amazon SES v2.

Utiliza la función interna sendOperationConfirmation(), que valida los datos y selecciona la plantilla correspondiente. No expone un endpoint público de envío, no calcula tasas o comisiones y no ejecuta operaciones financieras.
Configuración de Amazon SES
1. Configurar SES en la región indicada por AWS_REGION.
2. Verificar la dirección remitente configurada en SES_FROM_EMAIL.
3. Configurar credenciales IAM con permiso ses:SendEmail, restringido al remitente autorizado.
4. Cargar las variables en el entorno local o en Railway.
Las identidades verificadas y el acceso de sandbox o producción pertenecen a cada región. Mientras SES esté en sandbox, los destinatarios también deben estar verificados, salvo los destinos del simulador de SES. Para enviar a usuarios con direcciones no verificadas se debe obtener acceso de producción en esa región.
Función de integración
import { sendOperationConfirmation } from "./modules/email/services/email.service.js";
La ruta del import se adapta a la ubicación del módulo consumidor. La función recibe un objeto, valida su estructura con Zod y devuelve Promise<boolean>.
Resultado	Significado
true	SES aceptó el mensaje y devolvió un identificador. No garantiza que llegue a la bandeja de entrada.
false	Los datos eran inválidos o no se pudo confirmar el envío. El servicio registra el problema sin propagarlo al consumidor.


El destinatario y el nombre deben obtenerse del usuario registrado. Los importes, monedas y fechas deben provenir de la operación confirmada.
Datos comunes
Campo	Tipo	Descripción
type	string	Tipo de operación: BUY, DEPOSIT o WITHDRAWAL.
to	string	Dirección del destinatario.
userName	string	Nombre del usuario.
transactionId	string	Identificador de la operación registrada.
completedAt	string ISO	Fecha de confirmación de la operación, con zona horaria.


Los importes se reciben como strings con punto decimal y exactamente dos decimales. Las monedas admitidas son USD, EUR y ARS.
Confirmación de BUY
La confirmación de compra utiliza las condiciones de la cotización consumida: quoteId, monedas de origen y destino, importes, comisión, tasa y proveedor. El correo no consulta nuevamente FX ni recalcula los importes.
Confirmación de DEPOSIT y WITHDRAWAL
Para depósitos y retiros se utiliza una moneda y un importe:
await sendOperationConfirmation({
  type: "WITHDRAWAL",
  to: "usuario@example.com",
  userName: "Usuario de prueba",
  transactionId: "550e8400-e29b-41d4-a716-446655440002",
  completedAt: "2026-12-05T16:30:00.000Z",
  currency: "USD",
  amount: "100.00"
});
Para un depósito se utiliza type: "DEPOSIT" con la misma estructura. amount representa el importe acreditado en un depósito o descontado en un retiro.
Integración con operaciones
La función debe invocarse después del COMMIT exitoso y fuera de la transacción que modifica saldos. Un fallo del correo no debe deshacer la operación ni convertir su respuesta en un error de negocio.

Cuando una operación se devuelve como resultado de una repetición idempotente, no debe enviarse nuevamente la notificación.
⚠️ Manejo de errores
La aplicación cuenta con un middleware centralizado de errores en src/middleware/errorHandler.ts.

Los errores de negocio representados mediante AppError incluyen un código, un mensaje y un estado HTTP. El manejador centralizado responde con una estructura como la siguiente:
{
  "status": "error",
  "code": "ERROR_CODE",
  "message": "Descripción del error"
}
Los errores inesperados se responden como HTTP 500:
{
  "status": "error",
  "code": "INTERNAL_SERVER_ERROR",
  "message": "Internal server error"
}
Importante: algunos controladores y el middleware de autenticación pueden utilizar respuestas de error específicas. Por eso, el formato { status, code, message } no debe asumirse como uniforme para absolutamente todos los endpoints. Los contratos de cada módulo indican sus respuestas conocidas.
📝 Logger
El logger centralizado genera registros JSON con fecha ISO, nivel, mensaje y contexto adicional. Se utiliza, entre otros lugares, para registrar fallos del servicio FX y el uso del proveedor de respaldo.
- debug e info escriben en stdout.
- warn y error escriben en stderr.
- El nivel mínimo se configura mediante LOG_LEVEL.
- Sanitiza propiedades sensibles como password, token y apiKey.
- Oculta la clave incluida en el formato de URL de ExchangeRate-API utilizado por la integración.
- Contempla la serialización de errores, valores BigInt y referencias circulares o repetidas.
La sanitización es una protección adicional. No se deben registrar credenciales, datos bancarios, información completa de tarjetas ni respuestas externas completas.
🧪 Pruebas
Las pruebas automatizadas utilizan Vitest y se encuentran en tests/.

La suite incluye pruebas para:
- Aplicación Express y middleware de errores.
- Logger.
- Cliente HTTP.
- Clientes de proveedores externos.
- Servicio FX y caché.
- Registro, autenticación y middleware JWT.
- Servicios y controladores de Wallet.
- Endpoint de Rates: respuesta exitosa, validación y fallos de proveedores.
- Cotizador: cálculos decimales, redondeo, validaciones, mínimos, vigencia, persistencia simulada y errores.
- Endpoint de Quotes: autenticación, asociación al usuario del JWT y respuestas de error.
- Historial de tasas: límites de fechas, ordenamiento, resumen, períodos sin datos y protección JWT.
- Correo: envío HTML y texto con SES simulado, selección de plantillas, validaciones, escape HTML y manejo de fallos.
Las consultas externas se simulan. Las pruebas de timeout y vencimiento utilizan temporizadores simulados para evitar esperar los tiempos reales.
Ejecutar todos los tests
npm test
Comprobar tipos de TypeScript
npm run typecheck
Comprobar los tipos de los tests
npx tsc --project tests/tsconfig.json --noEmit
🚀 Despliegue
El backend puede desplegarse en un servicio compatible con Node.js, como Railway.

Antes de desplegar:
1. Configurar las variables de entorno requeridas en el servicio.
2. Configurar DATABASE_URL para conectar con PostgreSQL.
3. Configurar JWT_SECRET.
4. Configurar las credenciales y la región de Amazon SES si se utilizarán confirmaciones por correo.
5. Configurar las variables de los proveedores de tasas.
6. Ejecutar las migraciones de base de datos mediante npm run migrate.
7. Verificar la compilación con npm run build.
8. Confirmar que el servicio inicia correctamente con npm run start.
9. Verificar las rutas y la comunicación con el Frontend desde el entorno desplegado.
La disponibilidad efectiva del servicio y el estado de cada integración deben verificarse en el entorno de despliegue; la documentación de configuración no implica por sí sola que el despliegue esté activo.
📍 Estado del proyecto
El backend contempla los siguientes componentes y funcionalidades dentro del alcance documentado:
- Configuración de Express y TypeScript.
- Configuración de variables de entorno.
- Conexión a PostgreSQL y sistema de migraciones.
- Registro, inicio de sesión y autenticación JWT.
- Creación de wallet asociada al usuario y balances iniciales en USD, EUR y ARS.
- Consulta autenticada de balances.
- Depósitos y retiros simulados con validaciones, idempotencia y registro de movimientos.
- Servicio de tasas con Frankfurter y ExchangeRate-API, fallback y caché en memoria.
- Consulta de tasas mediante GET /api/rates.
- Historial de tasas mediante GET /api/rates/history.
- Cotizador mediante POST /api/quotes, con comisión, mínimos, precisión decimal, vigencia y persistencia.
- Servicio interno de confirmaciones por correo mediante Amazon SES para BUY, DEPOSIT y WITHDRAWAL.
- Manejo centralizado de errores y logger con sanitización.
- Pruebas automatizadas de los módulos documentados.
Los contratos de integración entre Backend y Frontend deben mantenerse sincronizados con la implementación y con los documentos de API acordados por el equipo. Cualquier cambio en rutas, campos, validaciones o respuestas debe coordinarse antes de modificar el contrato compartido.
👥 Equipo
Proyecto desarrollado como parte del proceso formativo de Soy Henry, con trabajo colaborativo entre los equipos de Backend y Frontend.

Repositorio: back-escalapay
Nota: Los ejemplos de solicitudes y respuestas de este README son ilustrativos. Para integrar un módulo desde el Frontend, se debe tomar como referencia el contrato API vigente y la implementación correspondiente.