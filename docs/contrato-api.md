# Contrato de API de Circula

Contrato entre la app móvil (React Native) y el servidor (NestJS). Los valores de los enums son exactamente los del esquema de base de datos aprobado (`schema.prisma`).

## 1. Convenciones

- **URL base:** `https://<host>/api/v1`, configurable. Todas las rutas de este documento son relativas a ella.
- **Formato:** JSON en camelCase.
- **Fechas de alquiler:** `YYYY-MM-DD`.
- **Fechas con hora:** ISO 8601 con zona, en hora de Colombia (`-05:00`), por ejemplo `2026-12-11T09:30:00-05:00`.
- **Dinero:** pesos colombianos (COP), como número entero.
- **Sesión:** cabecera `Authorization: Bearer <accessToken>`. Todas las rutas exigen sesión, salvo `/auth/register`, `/auth/verify-email`, `/auth/resend-code`, `/auth/login`, `/auth/refresh`, `/categories`, `/zones`, `/plans` y `/webhooks/payments`. Cualquier ruta con sesión puede responder `UNAUTHORIZED`, y cualquier ruta con `{id}` puede responder `NOT_FOUND`.
- **Formato de error:**

```json
{
  "code": "DATES_TAKEN",
  "message": "Las fechas elegidas ya están reservadas.",
  "details": {}
}
```

  Si llega un código que el front no conoce, muestra `message`.

- **Paginación:** solo en `GET /listings`, con `?page=1&pageSize=20` (máximo 50 por página). Respuesta:

```json
{
  "items": [],
  "page": 1,
  "pageSize": 20,
  "total": 0
}
```

- **Idempotencia:** los pagos exigen la cabecera `Idempotency-Key`, un UUID v4 que el front genera por cada intento de pago. Repetir la misma clave devuelve el mismo resultado sin cobrar otra vez. La misma clave con otro cuerpo da 422 `IDEMPOTENCY_CONFLICT`.
- **Fotos:** `multipart/form-data`, campo `images`, JPEG o PNG, máximo 1 MB cada una. El front las comprime, pero el servidor vuelve a validar el tipo real del archivo, el tamaño y la cantidad (publicación: de 1 a 8; reporte: de 0 a 8). El servidor recodifica cada imagen y le quita los metadatos EXIF antes de guardarla en R2 (RNF 11). Las respuestas traen URLs firmadas que vencen a los 15 minutos.

## 2. Parámetros del servidor

Estos valores van en la configuración del servidor, no en el código.

| Parámetro | Valor | Estado | Para qué sirve |
|---|---|---|---|
| PENDING_TTL | 24 h | Propuesta | Plazo para responder una solicitud |
| PAYMENT_TTL | 24 h | Propuesta | Plazo para pagar una solicitud aceptada |
| AUTO_COMPLETE_AFTER_END | 48 h | Propuesta | Cierre automático después de la fecha de fin |
| LOGIN_MAX_ATTEMPTS | 3 | Confirmado (RNF 9) | Intentos de login fallidos antes del bloqueo |
| LOGIN_LOCK | 15 min | Confirmado (RNF 9) | Duración del bloqueo de la cuenta |
| ACCESS_TOKEN_TTL | 15 min | Propuesta | Vida del token de acceso |
| REFRESH_TOKEN_TTL | 30 días, con rotación | Propuesta | Vida del token de renovación; reemplaza los 10 minutos de inactividad del RNF 15 |
| CODE_TTL | 15 min | Propuesta | Vigencia del código de verificación |
| CODE_MAX_ATTEMPTS | 5 | Propuesta | Intentos por código |
| CODE_RESEND_INTERVAL | 60 s | Propuesta | Espera mínima entre reenvíos |
| CODE_RESEND_MAX | 5 por hora | Propuesta | Máximo de reenvíos por hora |
| PAYMENT_GATEWAY_TIMEOUT | 15 s | Confirmado (RNF 29) | Espera máxima a la pasarela |
| SIGNED_URL_TTL | 15 min | Propuesta | Vigencia de las URLs firmadas de las fotos |
| SUBSCRIPTION_PERIOD | 30 días | Propuesta | Duración de un plan pagado |
| COMMISSION_RATE | 8 % | Confirmado (8 dic) | Comisión sobre el alquiler cuando el dueño es BUSINESS |
| SERVICE_FEE_RATE | 6 % | Confirmado (8 dic) | Tarifa de servicio sobre el alquiler; cubre el costo de la pasarela y la paga quien alquila |
| POLICY_RATE | 10 % (prototipo) | Propuesta | Costo de la póliza simulada sobre el alquiler |
| SHIPPING_FLAT_FEE | 0 mientras se define | Por definir | Costo fijo del envío simulado; el aliado logístico está fuera del MVP |

## 3. Resumen de rutas

| # | Método | Ruta | Quién puede usarla | HU | Descripción |
|---|---|---|---|---|---|
| 1 | POST | `/auth/register` | Público | 1 | Crea una cuenta y envía el código de verificación |
| 2 | POST | `/auth/verify-email` | Público | 3 | Confirma el correo y abre sesión |
| 3 | POST | `/auth/resend-code` | Público | - | Reenvía el código de verificación |
| 4 | POST | `/auth/login` | Público | 2 | Inicia sesión |
| 5 | POST | `/auth/refresh` | Público (con refresh token) | - | Renueva los tokens |
| 6 | POST | `/auth/logout` | Con sesión | - | Revoca el refresh token |
| 7 | GET | `/me` | Con sesión | - | Devuelve el perfil propio |
| 8 | POST | `/auth/delete-account` | Con sesión | 4 | Anonimiza la cuenta |
| 9 | GET | `/categories` | Público | - | Lista las categorías |
| 10 | GET | `/zones` | Público | - | Lista las zonas |
| 11 | GET | `/plans` | Público | - | Lista los planes |
| 12 | GET | `/listings` | Con sesión | 8 | Busca publicaciones activas |
| 13 | GET | `/listings/{id}` | Con sesión | 6 | Detalle de una publicación |
| 14 | POST | `/listings` | PERSON o BUSINESS | 5 | Crea una publicación |
| 15 | GET | `/me/listings` | Con sesión | - | Publicaciones propias |
| 16 | PATCH | `/listings/{id}/pause` | Dueño | 6 | Pausa una publicación |
| 17 | PATCH | `/listings/{id}/activate` | Dueño | 48 | Reactiva una publicación pausada |
| 18 | DELETE | `/listings/{id}` | Dueño | 7 | Elimina una publicación (borrado lógico) |
| 19 | POST | `/reservations` | PERSON | 9 | Crea una solicitud de alquiler |
| 20 | GET | `/me/reservations` | Con sesión | 51 | Lista las solicitudes enviadas o recibidas |
| 21 | GET | `/reservations/{id}` | Las dos partes | - | Detalle y seguimiento de una reserva |
| 22 | POST | `/reservations/{id}/reply` | Dueño | 10 | Acepta o rechaza una solicitud |
| 23 | POST | `/reservations/{id}/payments` | Quien alquila | 11 | Paga una solicitud aceptada |
| 24 | POST | `/reservations/{id}/cancel` | Quien alquila | - | Cancela antes de pagar |
| 25 | POST | `/reservations/{id}/confirm-delivery` | Quien alquila | - | Confirma que recibió el objeto |
| 26 | POST | `/reservations/{id}/confirm-return` | Dueño | - | Confirma la devolución |
| 27 | POST | `/reservations/{id}/report` | Las dos partes, según el tipo | 34, 35, 41 | Crea un reporte |
| 28 | GET | `/me/subscription` | BUSINESS | - | Consulta el plan actual |
| 29 | POST | `/me/subscription` | BUSINESS | 33 | Cambia o renueva el plan |
| 30 | POST | `/webhooks/payments` | Pasarela de pagos | - | Recibe el resultado de un pago |
| 31 | PATCH | `/me` | Con sesión | - | Corrige el nombre y el apellido del perfil propio |

## 4. Formas de datos

### Profile

| Campo | Tipo | Notas |
|---|---|---|
| id | número | |
| role | texto | `PERSON`, `BUSINESS` o `MODERATOR` |
| name | texto | Nombre de la persona o del negocio |
| lastName | texto o null | Solo `PERSON`; si no, null |
| email | texto | En minúsculas |
| emailVerified | booleano | |
| avatarUrl | texto o null | |
| plan | objeto o null | Solo `BUSINESS`: `code`, `name`, `maxActiveListings`, `expiresAt`; si no, null |

```json
{
  "id": 12,
  "role": "BUSINESS",
  "name": "Bicicletas del Norte",
  "lastName": null,
  "email": "contacto@bicisnorte.co",
  "emailVerified": true,
  "avatarUrl": null,
  "plan": {
    "code": "FREE",
    "name": "Gratuito",
    "maxActiveListings": 1,
    "expiresAt": null
  }
}
```

### ListingCard

```json
{
  "id": 7,
  "title": "Bicicleta de ruta talla M",
  "pricePerDay": 35000,
  "category": { "id": 2, "name": "Deporte" },
  "zone": { "id": 4, "name": "Chapinero" },
  "coverImageUrl": "https://files.circula.co/listings/7/0.jpg?sig=abc123",
  "owner": { "id": 12, "name": "Bicicletas del Norte", "type": "BUSINESS" }
}
```

`coverImageUrl` es la foto con `sortOrder` 0. `owner.type` es el rol del dueño (`PERSON` o `BUSINESS`).

### ListingDetail

Incluye todo lo de ListingCard y además `description`, `status`, `images` (URLs en orden) y `busyDates`.

- `busyDates` sale de las reservas `ACCEPTED`, `PAYMENT_PENDING`, `PAID` o `DELIVERED`, igual que la restricción de la base de datos. No incluye datos de quién alquila.
- `pickupAddress` nunca se incluye, salvo para el dueño.

```json
{
  "id": 7,
  "title": "Bicicleta de ruta talla M",
  "pricePerDay": 35000,
  "category": { "id": 2, "name": "Deporte" },
  "zone": { "id": 4, "name": "Chapinero" },
  "coverImageUrl": "https://files.circula.co/listings/7/0.jpg?sig=abc123",
  "owner": { "id": 12, "name": "Bicicletas del Norte", "type": "BUSINESS" },
  "description": "Bicicleta de ruta en aluminio, con casco incluido.",
  "status": "ACTIVE",
  "images": [
    "https://files.circula.co/listings/7/0.jpg?sig=abc123",
    "https://files.circula.co/listings/7/1.jpg?sig=def456"
  ],
  "busyDates": [
    { "startDate": "2026-12-11", "endDate": "2026-12-12" }
  ]
}
```

### Reservation

| Campo | Notas |
|---|---|
| id, status | `status` es uno de los estados de la sección 6 |
| startDate, endDate | `YYYY-MM-DD` |
| deliveryMethod | `PICKUP` o `SHIPPING` |
| listing | `{ id, title, coverImageUrl }` |
| renter | `{ id, name }` |
| owner | `{ id, name, type }` |
| amounts | `{ pricePerDay, days, rentalAmount, serviceFee, shippingCost, policyCost, totalAmount }` |
| commissionAmount, payoutAmount | Solo cuando quien consulta es el dueño. `payoutAmount` es `rentalAmount` menos `commissionAmount` |
| expiresAt, deliveredAt, returnedAt, createdAt, updatedAt | Fechas con hora; las que no aplican van en null |
| pickupAddress | Solo para quien alquila y solo desde `PAID` en adelante (`PAID`, `DELIVERED`, `RETURNED`, `COMPLETED`), por el RNF 20 |

```json
{
  "id": 4,
  "status": "PAID",
  "startDate": "2026-12-11",
  "endDate": "2026-12-12",
  "deliveryMethod": "PICKUP",
  "listing": {
    "id": 7,
    "title": "Bicicleta de ruta talla M",
    "coverImageUrl": "https://files.circula.co/listings/7/0.jpg?sig=abc123"
  },
  "renter": { "id": 3, "name": "Camila Torres" },
  "owner": { "id": 12, "name": "Bicicletas del Norte", "type": "BUSINESS" },
  "amounts": {
    "pricePerDay": 35000,
    "days": 2,
    "rentalAmount": 70000,
    "serviceFee": 4200,
    "shippingCost": 0,
    "policyCost": 0,
    "totalAmount": 74200
  },
  "pickupAddress": "Calle 60 # 10-20, Bogotá",
  "expiresAt": null,
  "deliveredAt": null,
  "returnedAt": null,
  "createdAt": "2026-12-08T09:30:00-05:00",
  "updatedAt": "2026-12-09T14:05:00-05:00"
}
```

Cuando consulta el dueño, la respuesta agrega `commissionAmount` y `payoutAmount` y no incluye `pickupAddress`, que el dueño ya conoce por su publicación.

### Montos

Se calculan al crear la solicitud, para que quien alquila vea el total antes de confirmar (RNF 22). Si el dueño cambia el precio después, la solicitud no cambia.

- `days`: cantidad de días, contando el de inicio y el de fin.
- `rentalAmount` = `pricePerDay` × `days`.
- `commissionAmount` = `rentalAmount` × COMMISSION_RATE, redondeado, si el dueño es BUSINESS; 0 entre personas (RNF 25).
- `serviceFee` = `rentalAmount` × SERVICE_FEE_RATE.
- `policyCost` = `rentalAmount` × POLICY_RATE.
- `shippingCost` = SHIPPING_FLAT_FEE si `deliveryMethod` es `SHIPPING`; 0 si es `PICKUP`.
- `totalAmount` = `rentalAmount` + `serviceFee` + `shippingCost` + `policyCost`.

## 5. Detalle de cada ruta

### Cuentas y autenticación

#### 1. `POST /auth/register` (HU 1)

Sin sesión. Crea la cuenta y envía el código de 6 dígitos al correo. El servidor guarda el email en minúsculas y guarda el consentimiento con versión y fecha (RNF 17).

Cuerpo:

```json
{
  "accountType": "PERSON",
  "name": "Camila",
  "lastName": "Torres",
  "email": "camila@correo.co",
  "password": "ClaveSegura123",
  "policyVersion": "1.0",
  "acceptsPolicy": true,
  "isAdult": true
}
```

- `accountType`: `PERSON` o `BUSINESS`.
- `name`: nombre de la persona o del negocio.
- `lastName`: obligatorio si `accountType` es `PERSON`.
- `policyVersion` debe coincidir con la versión vigente de la política, configurada en el servidor.
- `acceptsPolicy` e `isAdult` deben ser `true`.

Respuesta 201:

```json
{
  "id": 3,
  "email": "camila@correo.co",
  "status": "PENDING_VERIFICATION"
}
```

Errores: `VALIDATION`, `EMAIL_TAKEN`.
Efectos: envía el correo del código de verificación.

#### 2. `POST /auth/verify-email` (HU 3)

Sin sesión. Confirma el correo y entra directo, sin otro login.

Cuerpo:

```json
{ "email": "camila@correo.co", "code": "483920" }
```

Respuesta 200:

```json
{
  "accessToken": "eyJhbGciOiJIUzI1NiJ9.acceso",
  "refreshToken": "eyJhbGciOiJIUzI1NiJ9.renovacion",
  "profile": {
    "id": 3,
    "role": "PERSON",
    "name": "Camila",
    "lastName": "Torres",
    "email": "camila@correo.co",
    "emailVerified": true,
    "avatarUrl": null,
    "plan": null
  }
}
```

Errores:

- `INVALID_CODE` (400) con `details.attemptsLeft`:

```json
{
  "code": "INVALID_CODE",
  "message": "El código no es correcto.",
  "details": { "attemptsLeft": 4 }
}
```

- `CODE_EXPIRED` (400): el código venció o se agotaron los intentos; hay que pedir otro con `/auth/resend-code`.

Efectos: la cuenta pasa de `PENDING_VERIFICATION` a `ACTIVE`.

#### 3. `POST /auth/resend-code`

Sin sesión. Cuerpo:

```json
{ "email": "camila@correo.co" }
```

Respuesta 204 siempre, exista o no la cuenta, para no revelar qué correos están registrados.

Error: `TOO_MANY_REQUESTS` (429), con `details.retryAfter` en segundos y la cabecera `Retry-After`:

```json
{
  "code": "TOO_MANY_REQUESTS",
  "message": "Espera antes de pedir otro código.",
  "details": { "retryAfter": 45 }
}
```

Efectos: envía el correo del código de verificación cuando la cuenta existe y está pendiente de verificar.

#### 4. `POST /auth/login` (HU 2)

Sin sesión. Cuerpo:

```json
{ "email": "camila@correo.co", "password": "ClaveSegura123" }
```

Respuesta 200: igual que `/auth/verify-email`, `{ accessToken, refreshToken, profile }`.

Errores:

- `INVALID_CREDENTIALS` (401), con `details.attemptsLeft`.
- `ACCOUNT_LOCKED` (429), con `details.retryAfter` en segundos y la cabecera `Retry-After`.
- `EMAIL_NOT_VERIFIED` (403).

```json
{
  "code": "INVALID_CREDENTIALS",
  "message": "Correo o contraseña incorrectos.",
  "details": { "attemptsLeft": 2 }
}
```

Nota: `attemptsLeft` revela que la cuenta existe. Se acepta porque el prototipo muestra los intentos restantes.

#### 5. `POST /auth/refresh`

Sin sesión; usa el refresh token. Cuerpo:

```json
{ "refreshToken": "eyJhbGciOiJIUzI1NiJ9.renovacion" }
```

Respuesta 200:

```json
{
  "accessToken": "eyJhbGciOiJIUzI1NiJ9.acceso2",
  "refreshToken": "eyJhbGciOiJIUzI1NiJ9.renovacion2"
}
```

Error: `UNAUTHORIZED`.
Efectos: el refresh token anterior queda revocado (rotación).

#### 6. `POST /auth/logout`

Cuerpo:

```json
{ "refreshToken": "eyJhbGciOiJIUzI1NiJ9.renovacion2" }
```

Respuesta 204, sin cuerpo. Revoca ese refresh token.

#### 7. `GET /me`

Respuesta 200: un Profile (ver sección 4).

#### 8. `POST /auth/delete-account` (HU 4)

Cuerpo:

```json
{ "password": "ClaveSegura123" }
```

Respuesta 204, sin cuerpo.

Errores:

- `INVALID_PASSWORD` (400).
- `ACTIVE_RENTAL` (409): tiene reservas en `ACCEPTED`, `PAYMENT_PENDING`, `PAID` o `DELIVERED`, como quien alquila o como dueño.

Efectos: anonimiza la cuenta (nombre, correo, cédula, foto), revoca todos los refresh tokens y conserva reservas, pagos y reportes.

### Catálogos (sin sesión)

#### 9. `GET /categories`

```json
[
  { "id": 1, "name": "Herramientas" },
  { "id": 2, "name": "Deporte" }
]
```

#### 10. `GET /zones`

Las zonas son las 20 localidades de Bogotá (propuesta).

```json
[
  { "id": 4, "name": "Chapinero", "city": "Bogotá" }
]
```

#### 11. `GET /plans`

`maxActiveListings` en null significa ilimitado.

```json
[
  { "id": 1, "code": "FREE", "name": "Gratuito", "priceMonthly": 0, "maxActiveListings": 1 },
  { "id": 2, "code": "INICIAL", "name": "Inicial", "priceMonthly": 76900, "maxActiveListings": 5 },
  { "id": 3, "code": "AVANZADO", "name": "Avanzado", "priceMonthly": 172900, "maxActiveListings": null }
]
```

Precios y cupos del prototipo; el equipo debe confirmarlos.

### Publicaciones

#### 12. `GET /listings?q=&categoryId=&zoneId=&page=&pageSize=` (HU 8)

Respuesta 200: paginada, con items de tipo ListingCard. Solo publicaciones `ACTIVE`. `q` busca en el título, sin distinguir mayúsculas ni tildes: cada palabra de `q` (hasta 8) debe aparecer en el título, en cualquier orden.

```json
{
  "items": [
    {
      "id": 7,
      "title": "Bicicleta de ruta talla M",
      "pricePerDay": 35000,
      "category": { "id": 2, "name": "Deporte" },
      "zone": { "id": 4, "name": "Chapinero" },
      "coverImageUrl": "https://files.circula.co/listings/7/0.jpg?sig=abc123",
      "owner": { "id": 12, "name": "Bicicletas del Norte", "type": "BUSINESS" }
    }
  ],
  "page": 1,
  "pageSize": 20,
  "total": 1
}
```

#### 13. `GET /listings/{id}`

Respuesta 200: un ListingDetail. Se pueden ver las publicaciones `ACTIVE` y `PAUSED` (HU 6: se ve, pero no se puede solicitar). Las `DELETED` y `WITHDRAWN` dan `NOT_FOUND`, salvo para el dueño. El dueño además recibe `pickupAddress`.

Error: `NOT_FOUND`.

#### 14. `POST /listings` (HU 5)

Solo `PERSON` o `BUSINESS`. Es `multipart/form-data` con los campos `title`, `description`, `pricePerDay`, `categoryId`, `zoneId`, `pickupAddress` e `images` (de 1 a 8).

Respuesta 201: un ListingDetail más `pickupAddress`.

```json
{
  "id": 21,
  "title": "Taladro percutor",
  "pricePerDay": 20000,
  "category": { "id": 1, "name": "Herramientas" },
  "zone": { "id": 4, "name": "Chapinero" },
  "coverImageUrl": "https://files.circula.co/listings/21/0.jpg?sig=ghi789",
  "owner": { "id": 3, "name": "Camila", "type": "PERSON" },
  "description": "Taladro de 750 W con juego de brocas.",
  "status": "ACTIVE",
  "images": ["https://files.circula.co/listings/21/0.jpg?sig=ghi789"],
  "busyDates": [],
  "pickupAddress": "Carrera 13 # 50-10, Bogotá"
}
```

Errores:

- `VALIDATION`.
- `PLAN_LIMIT` (409): una persona tiene máximo 1 publicación activa; una empresa, el `maxActiveListings` de su plan.

#### 15. `GET /me/listings`

Sin las `DELETED`.

```json
[
  {
    "id": 21,
    "title": "Taladro percutor",
    "pricePerDay": 20000,
    "status": "ACTIVE",
    "coverImageUrl": "https://files.circula.co/listings/21/0.jpg?sig=ghi789",
    "createdAt": "2026-12-08T09:30:00-05:00"
  }
]
```

#### 16. `PATCH /listings/{id}/pause` (HU 6)

Pasa la publicación de `ACTIVE` a `PAUSED`. Las reservas existentes no cambian; solo se bloquean las solicitudes nuevas. Respuesta 200: el ListingDetail actualizado, con `pickupAddress` porque quien llama es el dueño.

Errores: `FORBIDDEN`, `NOT_FOUND`, `INVALID_STATUS`.

#### 17. `PATCH /listings/{id}/activate` (HU 48)

Pasa la publicación de `PAUSED` a `ACTIVE`. Respuesta 200: el ListingDetail actualizado.

Errores: `PLAN_LIMIT`, `INVALID_STATUS`.

#### 18. `DELETE /listings/{id}` (HU 7)

Respuesta 204, sin cuerpo. Borrado lógico (`status` pasa a `DELETED`).

Error: `ACTIVE_RENTAL` (409): hay reservas `ACCEPTED`, `PAYMENT_PENDING`, `PAID` o `DELIVERED`.
Efectos: las solicitudes `PENDING` de esa publicación pasan a `REJECTED`.

### Reservas

#### 19. `POST /reservations` (HU 9)

Solo `PERSON` (RNF 10), y nunca sobre una publicación propia. Cuerpo:

```json
{
  "listingId": 7,
  "startDate": "2026-12-11",
  "endDate": "2026-12-12",
  "deliveryMethod": "PICKUP"
}
```

Respuesta 201: una Reservation en `PENDING`, con `expiresAt` igual a ahora más PENDING_TTL.

```json
{
  "id": 4,
  "status": "PENDING",
  "startDate": "2026-12-11",
  "endDate": "2026-12-12",
  "deliveryMethod": "PICKUP",
  "listing": {
    "id": 7,
    "title": "Bicicleta de ruta talla M",
    "coverImageUrl": "https://files.circula.co/listings/7/0.jpg?sig=abc123"
  },
  "renter": { "id": 3, "name": "Camila Torres" },
  "owner": { "id": 12, "name": "Bicicletas del Norte", "type": "BUSINESS" },
  "amounts": {
    "pricePerDay": 35000,
    "days": 2,
    "rentalAmount": 70000,
    "serviceFee": 4200,
    "shippingCost": 0,
    "policyCost": 0,
    "totalAmount": 74200
  },
  "expiresAt": "2026-12-09T09:30:00-05:00",
  "deliveredAt": null,
  "returnedAt": null,
  "createdAt": "2026-12-08T09:30:00-05:00",
  "updatedAt": "2026-12-08T09:30:00-05:00"
}
```

Errores:

- `VALIDATION`: fechas pasadas, o fin antes del inicio.
- `FORBIDDEN`.
- `LISTING_PAUSED`.
- `DATES_TAKEN`.

Efectos: avisa por correo al dueño. En el MVP el envío es simulado: `SHIPPING` usa SHIPPING_FLAT_FEE.

#### 20. `GET /me/reservations?as=renter|owner&status=` (HU 51)

`as=renter` son las solicitudes enviadas; `as=owner`, las recibidas. `status` filtra por estado. Respuesta 200: lista de Reservation.

```json
[
  {
    "id": 4,
    "status": "PENDING",
    "startDate": "2026-12-11",
    "endDate": "2026-12-12",
    "deliveryMethod": "PICKUP",
    "listing": {
      "id": 7,
      "title": "Bicicleta de ruta talla M",
      "coverImageUrl": "https://files.circula.co/listings/7/0.jpg?sig=abc123"
    },
    "renter": { "id": 3, "name": "Camila Torres" },
    "owner": { "id": 12, "name": "Bicicletas del Norte", "type": "BUSINESS" },
    "amounts": {
      "pricePerDay": 35000,
      "days": 2,
      "rentalAmount": 70000,
      "serviceFee": 4200,
      "shippingCost": 0,
      "policyCost": 0,
      "totalAmount": 74200
    },
    "commissionAmount": 5600,
    "payoutAmount": 64400,
    "expiresAt": "2026-12-09T09:30:00-05:00",
    "deliveredAt": null,
    "returnedAt": null,
    "createdAt": "2026-12-08T09:30:00-05:00",
    "updatedAt": "2026-12-08T09:30:00-05:00"
  }
]
```

El ejemplo es de `as=owner`; supone una comisión del 8 % solo para ilustrar. Con `as=renter` no vienen `commissionAmount` ni `payoutAmount`.

#### 21. `GET /reservations/{id}`

Respuesta 200: una Reservation (pantalla Seguimiento). Solo las dos partes; para cualquier otro usuario, `FORBIDDEN`.

Errores: `FORBIDDEN`, `NOT_FOUND`.

#### 22. `POST /reservations/{id}/reply` (HU 10)

Solo el dueño y solo en `PENDING`. Cuerpo:

```json
{ "decision": "ACCEPT" }
```

`decision` es `ACCEPT` o `REJECT`. Respuesta 200: la Reservation actualizada.

- `ACCEPT` pasa a `ACCEPTED`, con `expiresAt` igual a ahora más PAYMENT_TTL.
- `REJECT` pasa a `REJECTED`.

Errores:

- `INVALID_STATUS`.
- `DATES_TAKEN`: al aceptar, ya hay otra reserva en esas fechas (la base de datos lo impide).

Efectos: avisa por correo a quien alquila.

#### 23. `POST /reservations/{id}/payments` (HU 11)

Solo quien alquila. La cabecera `Idempotency-Key` es obligatoria. Cuerpo:

```json
{ "simulateResult": "APPROVE" }
```

`simulateResult` es `APPROVE`, `FAIL` o `TIMEOUT`, y solo existe mientras la pasarela sea simulada.

**APPROVE:** 200, con el pago aprobado y la reserva en `PAID`.

```json
{
  "payment": { "id": 31, "status": "APPROVED", "amount": 74200 },
  "reservation": {
    "id": 4,
    "status": "PAID",
    "startDate": "2026-12-11",
    "endDate": "2026-12-12",
    "deliveryMethod": "PICKUP",
    "listing": {
      "id": 7,
      "title": "Bicicleta de ruta talla M",
      "coverImageUrl": "https://files.circula.co/listings/7/0.jpg?sig=abc123"
    },
    "renter": { "id": 3, "name": "Camila Torres" },
    "owner": { "id": 12, "name": "Bicicletas del Norte", "type": "BUSINESS" },
    "amounts": {
      "pricePerDay": 35000,
      "days": 2,
      "rentalAmount": 70000,
      "serviceFee": 4200,
      "shippingCost": 0,
      "policyCost": 0,
      "totalAmount": 74200
    },
    "pickupAddress": "Calle 60 # 10-20, Bogotá",
    "expiresAt": null,
    "deliveredAt": null,
    "returnedAt": null,
    "createdAt": "2026-12-08T09:30:00-05:00",
    "updatedAt": "2026-12-09T14:05:00-05:00"
  }
}
```

**FAIL:** 402 `PAYMENT_FAILED`. La reserva sigue en `ACCEPTED` y se puede reintentar con una clave nueva.

```json
{
  "code": "PAYMENT_FAILED",
  "message": "El pago fue rechazado.",
  "details": {}
}
```

**TIMEOUT:** pasados PAYMENT_GATEWAY_TIMEOUT, 202 con el pago en `PENDING` y la reserva en `PAYMENT_PENDING`.

```json
{
  "payment": { "id": 32, "status": "PENDING", "amount": 74200 },
  "reservation": {
    "id": 4,
    "status": "PAYMENT_PENDING",
    "startDate": "2026-12-11",
    "endDate": "2026-12-12",
    "deliveryMethod": "PICKUP",
    "listing": {
      "id": 7,
      "title": "Bicicleta de ruta talla M",
      "coverImageUrl": "https://files.circula.co/listings/7/0.jpg?sig=abc123"
    },
    "renter": { "id": 3, "name": "Camila Torres" },
    "owner": { "id": 12, "name": "Bicicletas del Norte", "type": "BUSINESS" },
    "amounts": {
      "pricePerDay": 35000,
      "days": 2,
      "rentalAmount": 70000,
      "serviceFee": 4200,
      "shippingCost": 0,
      "policyCost": 0,
      "totalAmount": 74200
    },
    "expiresAt": null,
    "deliveredAt": null,
    "returnedAt": null,
    "createdAt": "2026-12-08T09:30:00-05:00",
    "updatedAt": "2026-12-09T14:05:15-05:00"
  }
}
```

**Reintento en `PAYMENT_PENDING`:** un intento nuevo primero consulta el pago pendiente en la pasarela. Si ya se aprobó, devuelve ese resultado sin cobrar otra vez. Si sigue sin respuesta o falló, lo marca `TIMEOUT` o `DECLINED` y crea el intento nuevo.

Errores:

- `INVALID_STATUS`: la reserva no está en `ACCEPTED` ni en `PAYMENT_PENDING`, o ya venció.
- `FORBIDDEN`: quien llama no es quien alquila.
- `IDEMPOTENCY_CONFLICT` (422).
- `PAYMENT_FAILED` (402).

Efectos: al aprobarse, avisa por correo a las dos partes.

#### 24. `POST /reservations/{id}/cancel`

Solo quien alquila, y solo en `PENDING` o `ACCEPTED`. Sin cuerpo. Respuesta 200: la Reservation en `CANCELLED`.

Después de pagar no se puede cancelar en el MVP (`INVALID_STATUS`); la política de cancelación con pago queda pendiente.

Errores: `FORBIDDEN`, `INVALID_STATUS`.

#### 25. `POST /reservations/{id}/confirm-delivery`

Quien alquila confirma que recibió el objeto. Sin cuerpo. Pasa de `PAID` a `DELIVERED` y guarda `deliveredAt`. Respuesta 200: la Reservation actualizada.

Nota: en el prototipo la entrega la marca el dueño. Aquí la confirma quien recibe, porque es quien sabe si de verdad le entregaron.

Errores: `FORBIDDEN`, `INVALID_STATUS`.

#### 26. `POST /reservations/{id}/confirm-return`

El dueño confirma la devolución. Sin cuerpo. Pasa de `DELIVERED` a `RETURNED` y guarda `returnedAt`. Respuesta 200: la Reservation actualizada.

Errores: `FORBIDDEN`, `INVALID_STATUS`.

#### 27. `POST /reservations/{id}/report` (HU 34, 35 y 41)

`multipart/form-data` con los campos `type`, `description` e `images` (de 0 a 8).

| Tipo | Quién lo crea | Cuándo |
|---|---|---|
| `DAMAGE` | El dueño | Reserva en `RETURNED` |
| `NOT_RETURNED` | El dueño | Reserva en `PAID` o `DELIVERED` con la fecha de fin ya pasada |
| `NOT_DELIVERED` | Quien alquila | Reserva en `PAID` con la fecha de inicio ya pasada |
| `NOT_AS_DESCRIBED` | Quien alquila | Reserva en `DELIVERED` |

`NOT_RETURNED` también se acepta en `PAID` porque quien alquila podría no confirmar la entrega. Si una parte dice que entregó y la otra que no recibió, el reporte abierto frena el cierre automático hasta que se resuelva.

`reportedId` es siempre la otra parte. Respuesta 201:

```json
{
  "id": 9,
  "type": "DAMAGE",
  "status": "OPEN",
  "createdAt": "2026-12-14T10:00:00-05:00"
}
```

Errores:

- `VALIDATION`.
- `FORBIDDEN`.
- `INVALID_STATUS`.
- `REPORT_EXISTS` (409): ya hay un reporte abierto de ese tipo en la reserva.

Efectos: avisa por correo a la parte reportada. Mientras haya un reporte abierto, la reserva no se cierra sola. La moderación de reportes está fuera del MVP.

### Suscripción (solo BUSINESS; si no, `FORBIDDEN`)

#### 28. `GET /me/subscription`

Respuesta 200:

```json
{
  "plan": { "id": 3, "code": "AVANZADO", "name": "Avanzado", "priceMonthly": 172900, "maxActiveListings": null },
  "expiresAt": "2027-01-05T10:00:00-05:00",
  "activeListings": 4
}
```

Error: `FORBIDDEN`.

#### 29. `POST /me/subscription` (HU 33)

La cabecera `Idempotency-Key` es obligatoria. Cuerpo:

```json
{ "planId": 3, "simulateResult": "APPROVE" }
```

Las respuestas siguen el mismo patrón de la ruta 23:

- **APPROVE:** 200 con `{ payment, subscription }`, donde `subscription` tiene la forma de la ruta 28.
- **FAIL:** 402 `PAYMENT_FAILED`; el plan no cambia.
- **TIMEOUT:** 202 con el pago en `PENDING`; el plan no cambia hasta que llegue el resultado.

```json
{
  "payment": { "id": 40, "status": "APPROVED", "amount": 172900 },
  "subscription": {
    "plan": { "id": 3, "code": "AVANZADO", "name": "Avanzado", "priceMonthly": 172900, "maxActiveListings": null },
    "expiresAt": "2027-01-05T10:00:00-05:00",
    "activeListings": 4
  }
}
```

Al pasar al plan gratuito no hay cobro: la respuesta es 200 con `payment` en null y `expiresAt` en null.

```json
{
  "payment": null,
  "subscription": {
    "plan": { "id": 1, "code": "FREE", "name": "Gratuito", "priceMonthly": 0, "maxActiveListings": 1 },
    "expiresAt": null,
    "activeListings": 1
  }
}
```

Un plan pagado dura SUBSCRIPTION_PERIOD.

Errores:

- `FORBIDDEN`.
- `PLAN_LIMIT` (409): baja a un plan con menos cupo que sus publicaciones activas.
- `PAYMENT_FAILED` (402).
- `IDEMPOTENCY_CONFLICT` (422).

Efectos: al vencer el plan sin renovar, la empresa pasa al plan gratuito y se pausan las publicaciones que excedan el cupo, empezando por las más recientes (Propuesta).

### Pasarela

#### 30. `POST /webhooks/payments`

La llama la pasarela, no la app. Sin sesión. El servidor:

1. Verifica la firma del evento.
2. Busca el pago por la referencia propia de Circula que se le envió a la pasarela.
3. Guarda `gatewayRef`.
4. Aplica el resultado.

Es idempotente: un evento repetido no cambia nada. El formato del evento lo define la pasarela elegida y no forma parte de este contrato.

Efectos: si el pago de una reserva se aprueba, `PAYMENT_PENDING` pasa a `PAID` y se avisa a las dos partes; si se rechaza, vuelve a `ACCEPTED`. Si el pago es de una suscripción y se aprueba, se activa el plan con `expiresAt` igual a ahora más SUBSCRIPTION_PERIOD; si se rechaza, el plan no cambia.

### Corrección de datos personales

#### 31. `PATCH /me`

Permite al titular corregir sus datos desde su perfil (Ley 1581 de 2012, art. 8, literal a; RNF 18).

Cuerpo (al menos un campo):

```json
{ "name": "Valentina", "lastName": "Ríos" }
```

- `name`: texto de 1 a 100 caracteres, sin espacios al inicio ni al final.
- `lastName`: igual que `name`; solo para cuentas `PERSON`.
- El correo no se puede cambiar en esta ruta: cualquier otro campo se rechaza.

Respuesta 200: un Profile (ver sección 4), igual que `GET /me`.

Errores:

- `VALIDATION` (400): no se envía ningún campo, un valor está vacío o tiene más de 100 caracteres, se envía un campo no permitido, o una cuenta `BUSINESS` envía `lastName` (`details.fields.lastName`: "Una empresa no tiene apellido.").
- `UNAUTHORIZED` (401): sin sesión.

## 6. Estados de la reserva

| Desde | Evento | Quién | Hacia |
|---|---|---|---|
| `PENDING` | `reply` con `ACCEPT` | Dueño | `ACCEPTED` |
| `PENDING` | `reply` con `REJECT`, o publicación eliminada | Dueño | `REJECTED` |
| `PENDING` | `cancel` | Quien alquila | `CANCELLED` |
| `PENDING` | PENDING_TTL sin respuesta | Sistema | `EXPIRED` |
| `ACCEPTED` | Pago aprobado | Quien alquila | `PAID` |
| `ACCEPTED` | La pasarela no responde | Sistema | `PAYMENT_PENDING` |
| `ACCEPTED` | `cancel` | Quien alquila | `CANCELLED` |
| `ACCEPTED` | PAYMENT_TTL sin pago (no aplica mientras haya un pago pendiente) | Sistema | `EXPIRED` |
| `PAYMENT_PENDING` | Webhook aprobado, o reintento que encuentra el pago aprobado | Pasarela o quien alquila | `PAID` |
| `PAYMENT_PENDING` | Webhook rechazado | Pasarela | `ACCEPTED` |
| `PAID` | `confirm-delivery` | Quien alquila | `DELIVERED` |
| `DELIVERED` | `confirm-return` | Dueño | `RETURNED` |
| `PAID`, `DELIVERED` o `RETURNED` | AUTO_COMPLETE_AFTER_END después de la fecha de fin, si no hay un reporte abierto | Sistema | `COMPLETED` |

Esas 48 horas son la ventana para reportar daño o no devolución. Todas las transiciones hechas por el sistema las ejecuta el módulo de Tareas programadas.

## 7. Avisos por correo

| Aviso | Destinatario | Cuándo |
|---|---|---|
| Código de verificación | Quien se registra o pide reenvío | Rutas 1 y 3 |
| Solicitud recibida | Dueño | Ruta 19 |
| Solicitud aceptada o rechazada (HU 10) | Quien alquila | Ruta 22 |
| Pago confirmado | Las dos partes | Pago aprobado (rutas 23 y 30) |
| Solicitud vencida | Las dos partes | Paso a `EXPIRED` |
| Reporte recibido | La parte reportada | Ruta 27 |

## 8. Códigos de error

| Código | HTTP | Cuándo |
|---|---|---|
| `VALIDATION` | 400 | Datos inválidos o incompletos |
| `INVALID_CODE` | 400 | Código de verificación incorrecto |
| `CODE_EXPIRED` | 400 | Código vencido o sin intentos; hay que pedir otro |
| `INVALID_PASSWORD` | 400 | Contraseña incorrecta al eliminar la cuenta |
| `INVALID_CREDENTIALS` | 401 | Correo o contraseña incorrectos en el login |
| `UNAUTHORIZED` | 401 | Sin sesión o token vencido; el front cierra la sesión si el refresh también falla |
| `PAYMENT_FAILED` | 402 | Pago rechazado (`simulateResult: "FAIL"`) |
| `EMAIL_NOT_VERIFIED` | 403 | Login con el correo sin confirmar |
| `FORBIDDEN` | 403 | La acción no le corresponde al usuario |
| `NOT_FOUND` | 404 | El recurso no existe o no es visible para el usuario |
| `EMAIL_TAKEN` | 409 | Registro con un correo ya usado |
| `PLAN_LIMIT` | 409 | Publicar o activar más de lo que permite el plan, o bajar de plan con más publicaciones activas |
| `ACTIVE_RENTAL` | 409 | Eliminar una cuenta o una publicación con reservas en curso |
| `LISTING_PAUSED` | 409 | Solicitar una publicación pausada |
| `DATES_TAKEN` | 409 | Fechas que se cruzan con otra reserva activa |
| `INVALID_STATUS` | 409 | Acción que no aplica al estado actual |
| `REPORT_EXISTS` | 409 | Ya hay un reporte abierto de ese tipo en la reserva |
| `IDEMPOTENCY_CONFLICT` | 422 | La misma `Idempotency-Key` con otro cuerpo |
| `ACCOUNT_LOCKED` | 429 | Cuenta bloqueada por intentos fallidos de login |
| `TOO_MANY_REQUESTS` | 429 | Demasiados reenvíos de código |

## 9. Cambios frente al contrato anterior

| Cambio | Por qué |
|---|---|
| Se aceptan las 6 propuestas de la otra IA: `renter { id, name }`, `busyDates`, `GET /me`, `emailVerified` con `EMAIL_NOT_VERIFIED`, eliminar cuenta con POST en lugar de DELETE con cuerpo, y `GET /categories` | Quien ofrece necesita saber a quién acepta, el calendario necesita los días ocupados, y algunos clientes y proxies ignoran el cuerpo de un DELETE |
| `GET /categories` sube a prioridad media | La tabla existe, y una lista fija en el front sería una segunda fuente de verdad |
| `POST /listings/{id}` pasa a `POST /reservations` | Un POST sobre la publicación parecía una edición |
| `PATCH /listings/{id}/active` pasa a `/activate` | Para que sea un verbo, como `/pause` |
| Rutas nuevas: `resend-code`, `logout`, `GET /zones`, `GET /reservations/{id}`, `cancel`, `confirm-delivery`, `confirm-return` y el webhook | Cubren el flujo completo de verificación, seguimiento, cierre del alquiler y pagos asíncronos |
| `attemptsLeft` y `ACCOUNT_LOCKED` | El prototipo muestra los intentos restantes y el bloqueo |
| `simulateResult` `TIMEOUT` y estado `PAYMENT_PENDING` | La pasarela puede no responder a tiempo (RNF 29) |
| `Idempotency-Key` en los pagos | Evita cobrar dos veces ante reintentos (RNF 24) |
| El EXIF lo quita el servidor, no solo el front | Si el front falla o la petición viene de otro cliente, una foto con GPS revelaría el domicilio (RNF 11) |
| `busyDates` incluye `PAYMENT_PENDING` y `DELIVERED`, no solo `ACCEPTED` y `PAID` | Para coincidir con la restricción de la base de datos |
| Desglose de montos en la reserva; la comisión solo la ve el dueño | El cliente ve el total antes de confirmar (RNF 22) y la comisión es asunto del dueño |
| `pickupAddress` solo después del pago | Protege el domicilio hasta que hay un pago (RNF 20) |
| La entrega la confirma quien alquila, no el dueño | Quien recibe es quien sabe si de verdad le entregaron |

## 10. Pendiente de definir con el equipo

- Valores de POLICY_RATE y SHIPPING_FLAT_FEE.
- Confirmar los plazos propuestos (24 h, 24 h y 48 h).
- Política de cancelación después de pagar.
- Rutas del moderador (fuera del MVP).
- Si `q` también busca en la descripción.
- Confirmar precios y cupos de los planes (hoy, los del prototipo).
- Confirmar las zonas (hoy, las 20 localidades de Bogotá).
- Forma de la respuesta al pasar al plan gratuito (propuesta en la ruta 29).
