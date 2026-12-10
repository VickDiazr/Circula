# Backend de Circula

API REST de Circula, la aplicación móvil para alquilar objetos entre personas y empresas. Está hecha con NestJS, Prisma y PostgreSQL, y sigue el contrato de API del proyecto (`/api/v1`).

Implementa las 31 rutas del contrato: cuentas y autenticación, catálogos, publicaciones con fotos, reservas, pagos con pasarela simulada y webhook, suscripción de empresas, reportes y las tareas programadas que vencen solicitudes y planes y cierran reservas. El contrato completo, con cuerpos, respuestas y errores, está en [`docs/contrato-api.md`](../docs/contrato-api.md).

## Requisitos

- Node 22 o superior.
- Una base PostgreSQL 17 con la extensión `btree_gist` (la migración la crea). Si no tienes una, mira el apartado "Base de datos local sin Docker".

## Cómo correrlo en local

1. Instala las dependencias. El `postinstall` genera el cliente de Prisma en `generated/`.

   ```bash
   cd backend
   npm install
   ```

2. Copia `.env.example` a `.env` y completa al menos `DATABASE_URL`, `JWT_SECRET` y `WEBHOOK_SECRET`.

   ```bash
   cp .env.example .env
   ```

3. Aplica las migraciones y carga los datos iniciales (categorías, zonas y planes). El seed se puede repetir sin duplicar datos.

   ```bash
   npx prisma migrate deploy
   npm run db:seed
   ```

4. Arranca el servidor.

   ```bash
   npm run start:dev
   ```

La API queda en `http://localhost:8080/api/v1` y la documentación interactiva en `http://localhost:8080/api/docs`. Para probar desde un celular o un emulador, el front se conecta a `http://<ip>:8080/api/v1`, donde `<ip>` es la dirección de tu computador en la red local.

Con `MAIL_DRIVER=console` los correos no se envían: el código de verificación aparece en el log del servidor, en una línea que dice "Tu código de verificación es ...".

### Base de datos local sin Docker

El comando `npm run db:dev` levanta un PostgreSQL embebido (PGlite) en el puerto 5433, aplica las migraciones y carga el seed. Déjalo corriendo en una terminal y usa esta cadena en `DATABASE_URL`:

```
postgresql://postgres:postgres@127.0.0.1:5433/postgres?sslmode=disable
```

La base vive en memoria, así que se pierde al detener el comando. Sirve para desarrollo y pruebas, no para producción.

## Variables de entorno

Todas están explicadas en `.env.example`. Las obligatorias son `DATABASE_URL`, `JWT_SECRET` y `WEBHOOK_SECRET`: si falta alguna, el servidor no arranca y dice cuál.

| Grupo | Variables | Valor por defecto |
|---|---|---|
| Servidor | `PORT`, `PUBLIC_BASE_URL`, `DB_POOL_MAX` | 8080, `RENDER_EXTERNAL_URL` si existe y si no `http://localhost:<PORT>`, 10 |
| Plazos de reserva | `PENDING_TTL_HOURS`, `PAYMENT_TTL_HOURS`, `AUTO_COMPLETE_AFTER_END_HOURS` | 24, 24, 48 |
| Login | `LOGIN_MAX_ATTEMPTS`, `LOGIN_LOCK_MINUTES` | 3, 15 |
| Tokens | `ACCESS_TOKEN_TTL_MINUTES`, `REFRESH_TOKEN_TTL_DAYS` | 15, 30 |
| Código de verificación | `CODE_TTL_MINUTES`, `CODE_MAX_ATTEMPTS`, `CODE_RESEND_INTERVAL_SECONDS`, `CODE_RESEND_MAX_PER_HOUR` | 15, 5, 60, 5 |
| Pagos y planes | `PAYMENT_GATEWAY_TIMEOUT_MS`, `SIGNED_URL_TTL_MINUTES`, `SUBSCRIPTION_PERIOD_DAYS` | 15000, 15, 30 |
| Montos | `COMMISSION_RATE`, `SERVICE_FEE_RATE`, `POLICY_RATE`, `SHIPPING_FLAT_FEE` | 0.08, 0.06, 0.10, 0 |
| Política de datos | `POLICY_VERSION` | 1.0 |
| Drivers | `MAIL_DRIVER`, `STORAGE_DRIVER`, `PAYMENT_DRIVER` | console, local, simulated |
| Tareas programadas | `SCHEDULER_ENABLED` | true |

Las tareas programadas corren cada minuto: vencen las solicitudes pendientes y las aceptadas sin pago, pasan al plan gratuito a las empresas con el plan vencido (y pausan las publicaciones que excedan el cupo, empezando por las más recientes), y cierran las reservas pagadas, entregadas o devueltas cuando pasa el plazo posterior a la fecha de fin y no hay reportes abiertos. Las pruebas las apagan con `SCHEDULER_ENABLED=false` y llaman los métodos directamente.

El registro exige que `policyVersion` sea igual a `POLICY_VERSION`; de lo contrario responde `VALIDATION`.

## Rutas

Todas cuelgan de `/api/v1`. Salvo las marcadas como públicas, exigen `Authorization: Bearer <accessToken>`.

| # | Método y ruta | Quién |
|---|---|---|
| 1 | `POST /auth/register` | Público |
| 2 | `POST /auth/verify-email` | Público |
| 3 | `POST /auth/resend-code` | Público |
| 4 | `POST /auth/login` | Público |
| 5 | `POST /auth/refresh` | Público |
| 6 | `POST /auth/logout` | Con sesión |
| 7 | `GET /me` | Con sesión |
| 8 | `POST /auth/delete-account` | Con sesión |
| 9 a 11 | `GET /categories`, `GET /zones`, `GET /plans` | Público |
| 12 | `GET /listings` | Con sesión |
| 13 | `GET /listings/{id}` | Con sesión |
| 14 | `POST /listings` (multipart) | Persona o empresa |
| 15 | `GET /me/listings` | Con sesión |
| 16 y 17 | `PATCH /listings/{id}/pause` y `/activate` | Dueño |
| 18 | `DELETE /listings/{id}` | Dueño |
| 19 | `POST /reservations` | Persona |
| 20 | `GET /me/reservations?as=renter\|owner` | Con sesión |
| 21 | `GET /reservations/{id}` | Las dos partes |
| 22 | `POST /reservations/{id}/reply` | Dueño |
| 23 | `POST /reservations/{id}/payments` | Quien alquila |
| 24 | `POST /reservations/{id}/cancel` | Quien alquila |
| 25 | `POST /reservations/{id}/confirm-delivery` | Quien alquila |
| 26 | `POST /reservations/{id}/confirm-return` | Dueño |
| 27 | `POST /reservations/{id}/report` (multipart) | Las dos partes, según el tipo |
| 28 y 29 | `GET /me/subscription` y `POST /me/subscription` | Empresa |
| 30 | `POST /webhooks/payments` | Pasarela (firma HMAC) |

Swagger lista las 31 rutas en `/api/docs`.

### Pagos y webhook simulado

Los pagos (rutas 23 y 29) exigen la cabecera `Idempotency-Key` con un UUID v4. Con la pasarela simulada, el cuerpo lleva `simulateResult`:

- `APPROVE`: el pago queda aprobado y la reserva pasa a `PAID`.
- `FAIL`: responde 402 `PAYMENT_FAILED` y la reserva sigue en `ACCEPTED`.
- `TIMEOUT`: la pasarela no responde. Pasado `PAYMENT_GATEWAY_TIMEOUT_MS`, la API devuelve 202 con el pago en `PENDING` y la reserva en `PAYMENT_PENDING`.

Para resolver un pago pendiente, la pasarela llama a `POST /api/v1/webhooks/payments` con este cuerpo:

```json
{ "reference": "31", "status": "APPROVED", "gatewayRef": "GW-123" }
```

`reference` es el id del pago como texto (viene en `payment.id` de la respuesta 202). `status` es `APPROVED` o `DECLINED`, y `gatewayRef` es obligatorio al aprobar. La cabecera `x-signature` lleva el HMAC-SHA256 en hexadecimal del cuerpo exacto, calculado con `WEBHOOK_SECRET`. Una firma ausente o inválida da 401. El evento es idempotente: si el pago ya estaba aprobado, rechazado o reembolsado, no cambia nada, y responde 204.

Ejemplo con curl:

```bash
BODY='{"reference":"31","status":"APPROVED","gatewayRef":"GW-123"}'
SIG=$(printf '%s' "$BODY" | openssl dgst -sha256 -hmac "$WEBHOOK_SECRET" -hex | sed 's/^.* //')
curl -i -X POST http://localhost:8080/api/v1/webhooks/payments \
  -H "Content-Type: application/json" -H "x-signature: $SIG" -d "$BODY"
```

Si se aprueba un pago cuando la reserva ya estaba pagada o ya no admite pago, el pago queda `REFUNDED` y se llama a `refund` en la pasarela.

## Despliegue en Render

El archivo `render.yaml`, en la raíz del repositorio, describe el servicio web y la base de datos.

1. En el panel de Render, elige New y luego Blueprint.
2. Conecta tu cuenta de GitHub y elige el repositorio y la rama `back`.
3. Pulsa Apply.

Render crea dos recursos en la región Virginia: el servicio web `circula-api` y la base PostgreSQL 17 `circula-db`. Al arrancar, el servicio aplica las migraciones y el seed, que es idempotente, y después inicia la API. `JWT_SECRET` y `WEBHOOK_SECRET` se generan solos. `PUBLIC_BASE_URL` queda fija en la URL del servicio, `https://circula-api-o6yf.onrender.com`.

Las fotos se guardan en Cloudflare R2 (`STORAGE_DRIVER=r2`). En un servicio que ya existe, Render no toma del Blueprint los valores de `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY` y `R2_BUCKET`: hay que escribirlos a mano en Environment y elegir Save, rebuild, and deploy. Mientras falten, la versión nueva no arranca y Render sigue sirviendo la anterior.

`DEMO_DESDE` (fecha `AAAA-MM-DD`) sirve para recrear los datos de demostración en Render, que no tiene consola: pon la fecha del día de la sesión de pruebas y despliega, y el arranque borra y vuelve a crear las cuentas de demostración si se crearon antes de las 00:00 de ese día (hora de Colombia). Una fecha futura se ignora, así que no borra nada. Cada usuario de prueba debe usar el par `personaN` con `empresaN` (por ejemplo `persona2@circula.co` con `empresa2@circula.co`) para ver las dos puntas del mismo alquiler.

El correo usa el driver `console`, así que no se envía nada. Para obtener el código de verificación de una cuenta nueva, abre el servicio en Render, entra a Logs y busca el mensaje con el código.

El front debe usar esta URL base: `https://<servicio>.onrender.com/api/v1`, donde `<servicio>` es el nombre que Render asigna al servicio (por defecto, `circula-api`).

Límites del plan gratuito:

- El servicio se duerme tras 15 minutos sin tráfico y tarda cerca de un minuto en despertar.
- Las tareas programadas no corren mientras el servicio duerme.
- El disco es temporal. Con el driver `local`, las fotos se pierden en cada reinicio, redespliegue o suspensión; por eso el Blueprint usa `r2`.
- La base gratuita tiene 1 GB y vence 30 días después de crearse. Render la borra tras 14 días de gracia.

## Pruebas

Las pruebas usan Jest y Supertest contra una base de datos real. No necesitas Docker:

```bash
npm test
```

Si no defines `DATABASE_URL`, Jest levanta un PostgreSQL embebido con PGlite y su extensión `btree_gist`, aplica las migraciones con `prisma migrate deploy`, carga el seed y lo apaga al terminar. Como PGlite atiende pocas conexiones, las pruebas usan un pool de una sola conexión y corren una suite a la vez.

Si defines `DATABASE_URL` (por ejemplo, en CI con un servicio `postgres:17`), Jest usa esa base tal como está: debe tener las migraciones aplicadas y el seed cargado.

Otros comandos de calidad:

```bash
npx tsc --noEmit
npm run lint
```

Las pruebas corren en modo ESM, por eso `npm test` define `NODE_OPTIONS=--experimental-vm-modules`. Si ejecutas `npx jest` directamente, define esa variable antes.

## Drivers de correo, almacenamiento y pagos

La API habla con el exterior a través de puertos, y el adaptador se elige por variable de entorno.

Para pasar a los drivers reales no hace falta tocar el código de negocio. En correo, usa `MAIL_DRIVER=resend` con `RESEND_API_KEY` y `MAIL_FROM`. En fotos, usa `STORAGE_DRIVER=r2` con las cuatro variables `R2_*`. En pagos, hay que escribir un adaptador nuevo: implementa `PaymentGatewayPort` (`charge`, `getStatus` y `refund`) en `src/payments`, añade su valor a `PAYMENT_DRIVER` en `src/config/config.ts` y selecciónalo en `payments.module.ts`. La pasarela real debe enviar el webhook con el formato de arriba, o el controlador debe traducir el suyo.

| Puerto | Variable | Opciones |
|---|---|---|
| Correo | `MAIL_DRIVER` | `console` escribe el correo en el log (desarrollo). `resend` envía con la API de Resend; pide `RESEND_API_KEY` y `MAIL_FROM`. |
| Almacenamiento de fotos | `STORAGE_DRIVER` | `local` guarda en `backend/.storage` y firma las URLs con HMAC y vencimiento; una ruta de desarrollo (`/api/v1/dev-files/...`) las sirve y solo existe con este driver. `r2` usa Cloudflare R2 con URLs firmadas; pide `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY` y `R2_BUCKET`. `memory` guarda en memoria y es para pruebas. |
| Pagos | `PAYMENT_DRIVER` | `simulated`, el único por ahora: aprueba, rechaza o no responde según el campo `simulateResult` de la petición. |

Las fotos se validan y recodifican en el servidor: solo JPEG o PNG, máximo 1 MB cada una, con la orientación aplicada y sin metadatos EXIF.

## Estructura de carpetas

```
backend/
  prisma/              esquema, migraciones aprobadas y seed
  src/
    main.ts            arranque (prefijo /api/v1, CORS, Swagger, rawBody)
    app.module.ts      módulos, filtro de errores, validación y guard global
    config/            lectura y validación de las variables de entorno
    common/            errores de dominio, filtro, guard JWT, fechas de Colombia
    prisma/            cliente de Prisma con el adaptador de pg
    auth/              rutas 1 a 8: registro, verificación, login, tokens, perfil
    catalogs/          rutas 9 a 11: categorías, zonas y planes
    listings/          rutas 12 a 18: publicaciones, fotos y límite del plan
    reservations/      rutas 19 a 22 y 24 a 26: reservas y cálculo de montos
    payments/          ruta 23 y webhook (ruta 30), puerto y adaptador de la pasarela
    subscriptions/     rutas 28 y 29: plan de las empresas
    reports/           ruta 27: reportes con fotos
    tasks/             tareas programadas de vencimiento y cierre
    audit/             escritura en event_log
    mail/              puerto de correo y drivers console y resend
    storage/           puerto de almacenamiento, drivers e imágenes con sharp
  test/                pruebas E2E, preparación de la base y utilidades
  scripts/             base local con PGlite
  generated/           cliente de Prisma (no se sube a git)
```

Los errores salen siempre como `{ code, message, details }`, las fechas de alquiler como `YYYY-MM-DD` y las demás en ISO 8601 con `-05:00`.
