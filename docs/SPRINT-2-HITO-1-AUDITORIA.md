# Sprint 2 - Backend 1
## Hito 1: Auditoría y preparación de la estructura de backend

### 1. Objetivo

Revisar la estructura existente del backend y la base de datos de EscalaPay, verificar la integridad del modelo de datos y preparar las bases para desarrollar las operaciones del Sprint 2.

### 2. Revisión de la infraestructura

Se revisaron los siguientes componentes:

- Conexión a PostgreSQL mediante el pool de conexiones.
- Sistema de migraciones y registro de migraciones ejecutadas.
- Configuración de Express y rutas principales.
- Middleware de autenticación JWT.
- Middleware centralizado de manejo de errores.
- Controladores y servicios de autenticación, wallet, tasas y cotizaciones.

### 3. Revisión del modelo de datos

Se revisaron las tablas y relaciones principales:

- users: información de los usuarios.
- wallets: billetera asociada a cada usuario.
- currencies: monedas soportadas (USD, EUR y ARS).
- balances: saldos por billetera y moneda.
- quotes: cotizaciones generadas para operaciones de cambio.
- transactions: registro general de operaciones.
- ledger_entries: movimientos contables asociados a cada transacción.

Se verificó que cada usuario tenga una wallet y que exista una restricción de unicidad para evitar balances duplicados por wallet y moneda.

### 4. Migraciones revisadas

- 001: creación del esquema inicial.
- 002: registro de monedas soportadas.
- 003: creación de saldos iniciales para wallets existentes al ejecutar la migración.
- 004: creación de la tabla de cotizaciones.
- 005: creación de transactions y ledger_entries.
- 006: incorporación del tipo de movimiento CREDIT/DEBIT mediante una columna generada.
- 007: fortalecimiento de la integridad entre transactions y ledger_entries mediante una restricción de relación compuesta.

La migración 007 fue ejecutada y se verificó la integridad de las relaciones correspondientes.

### 5. Integración con Quotes

Se revisó la estructura de la tabla quotes y su correspondencia con el contrato acordado con Backend 2.

Se verificó que la cotización almacena, entre otros datos:

- Usuario propietario.
- Moneda de origen y destino.
- Monto de origen.
- Porcentaje y valor de comisión.
- Monto sujeto a conversión.
- Tasa de cambio.
- Monto de destino.
- Proveedor de la tasa.
- Fecha de creación y expiración.
- Fecha de utilización (used_at).

La cotización tiene una vigencia de 60 segundos. Su creación no modifica ni reserva los saldos del usuario.

La futura confirmación de una compra deberá validar la propiedad, vigencia y utilización de la cotización, y ejecutar los cambios de saldo y el registro de la operación dentro de una misma transacción de PostgreSQL.

### 6. Preparación de operaciones

Se avanzó en la preparación de la operación DEPOSIT, incluyendo validaciones, control de idempotencia, actualización del balance y registro del movimiento en el ledger.

También se incorporaron pruebas para verificar escenarios exitosos y manejo de errores.

Las operaciones BUY y WITHDRAWAL quedan para sus respectivos desarrollos dentro del Sprint 2.

### 7. Pruebas y verificaciones

Se ejecutaron las siguientes verificaciones:

- npm run typecheck
- npm test
- npm run build

Resultado registrado: compilación y verificación de tipos exitosas; suite completa de pruebas aprobada (24 archivos y 152 pruebas).

También se realizaron pruebas específicas del servicio de depósitos y verificaciones de integridad de las migraciones.

### 8. Resultado del Hito 1

La estructura de base de datos y backend fue revisada y preparada para continuar con el desarrollo de las operaciones del Sprint 2.

Se cuenta con:

- Modelo de datos revisado.
- Migraciones versionadas.
- Integridad entre transacciones y movimientos del ledger fortalecida.
- Estructura de cotizaciones revisada y alineada con Backend 2.
- Fundamentos de autenticación, validación y manejo de errores revisados.
- Preparación y pruebas del servicio de depósitos.

### 9. Continuidad del desarrollo

Los siguientes desarrollos corresponden a los hitos posteriores del Sprint 2:

- Implementación de BUY y consumo de cotizaciones.
- Implementación de WITHDRAWAL.
- Consolidación del historial de transacciones.
- Integración y pruebas funcionales entre módulos.

Este documento registra el alcance de revisión y preparación realizado en el Hito 1. No representa la finalización de todas las operaciones del Sprint 2.
