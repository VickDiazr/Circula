# Circula

Aplicación para alquilar objetos entre personas y pequeñas empresas de Bogotá: quien tiene algo que no usa todos los días lo publica, y quien lo necesita lo busca por zona, lo solicita por fechas y paga dentro de la app. Proyecto del curso Sistemas de Información, Universidad Nacional de Colombia, 2026-2.

## Integrantes

- Victor Daniel Diaz Reyes ([vidiazr@unal.edu.co](mailto:vidiazr@unal.edu.co))
- Cristofer Damian Ordoñez Osa ([crordonezo@unal.edu.co](mailto:crordonezo@unal.edu.co))
- Mauro Alejandro Suesca López ([msuesca@unal.edu.co](mailto:msuesca@unal.edu.co))
- Victor Tellène ([vtellene@unal.edu.co](mailto:vtellene@unal.edu.co))
- Juan Camilo Vergara Tao ([juvergarat@unal.edu.co](mailto:juvergarat@unal.edu.co))
- Clara Vanessa Viveros Torres ([cviveros@unal.edu.co](mailto:cviveros@unal.edu.co))

Profesor: Ph. D. Jhon Alexander Garcia Camargo.

## Cómo probarla

La app se abre desde el celular en **https://circula.expo.app** y se ingresa con `persona@circula.co` / `Circula123` (o con `empresa@circula.co` para ver el lado de una empresa). Esta versión usa datos de ejemplo: nada se guarda y todo vuelve a empezar al recargar. Para pagar se usa la tarjeta de prueba `4242 4242 4242 4242`, con vencimiento `12/30` y código `123`. El pago es simulado.

La versión conectada al servidor está en **https://circula--servidor.expo.app**. Allí los cambios sí se guardan y el acceso es con cuentas de demostración privadas. La primera carga puede tardar cerca de un minuto si el servidor estaba inactivo. Cada usuario de prueba usa un par de cuentas (`persona1` con `empresa1`, `persona2` con `empresa2`, y así sucesivamente) para ver las dos puntas del mismo alquiler.

## Cómo está hecha

```
frontend/   app para Android, iOS y web (Expo, React Native y TypeScript)
backend/    API REST (NestJS, Prisma y PostgreSQL)
docs/       contrato de la API
```

- **Front:** una sola base de código para celular, tablet y web, con [Expo](https://docs.expo.dev) y expo-router. Toda la comunicación con el servidor está en `frontend/src/api/`. Trae un backend de ejemplo en memoria (`src/api/mock/`) con las mismas reglas, para probar la app sin servidor.
- **Back:** API REST con [NestJS](https://docs.nestjs.com), [Prisma](https://www.prisma.io/docs) y PostgreSQL. Las fotos se guardan en Cloudflare R2 y los pagos usan una pasarela simulada. Detalles en [`backend/README.md`](backend/README.md) y el contrato en [`docs/contrato-api.md`](docs/contrato-api.md).
- **Despliegue:** la web se publica en EAS Hosting (Expo) y la API en Render. La app corre en el celular o el navegador y llama directamente a la API.
- **Calidad:** GitHub Actions revisa tipos, estilo y pruebas en cada pull request.

## Cómo correrla

Requiere Node 22 o superior.

### Front

```bash
cd frontend
npm install
npm start        # muestra un código QR para abrir la app en Expo Go (misma red wifi)
npm run web      # versión web en el navegador
npm test         # pruebas
npm run tipos    # revisa los tipos de TypeScript
npm run lint     # revisa el estilo
```

Por defecto usa el backend de ejemplo, con las mismas cuentas de arriba. Para usar el back real se crea `frontend/.env.local` con:

```
EXPO_PUBLIC_USAR_MOCK=false
EXPO_PUBLIC_API_URL=https://circula-api-o6yf.onrender.com/api/v1
```

o con `http://<ip-del-computador>:8080/api/v1` si el back corre en el mismo computador. El servidor de Render se apaga tras 15 minutos sin uso y tarda cerca de un minuto en volver.

### Back

```bash
cd backend
npm install
cp .env.example .env     # con DATABASE_URL, JWT_SECRET y WEBHOOK_SECRET
npm run db:dev           # opcional: PostgreSQL en memoria, en otra terminal
npx prisma migrate deploy
npm run db:seed
npm run db:demo          # opcional: cuentas y datos de demostración (contraseña en DEMO_PASSWORD)
npm run start:dev        # API en http://localhost:8080/api/v1, documentación en /api/docs
```

## Cómo publicarla

Desde `frontend/`, con una cuenta de [Expo](https://expo.dev) con acceso al proyecto:

```bash
npx expo export -p web && npx eas-cli deploy --prod                # web con datos de ejemplo
npx eas-cli build -p android --profile ejemplo                     # APK con datos de ejemplo
npx eas-cli build -p android --profile real                        # APK conectado a la API
```

La web conectada al servidor se publica con las variables del back real:

```bash
EXPO_PUBLIC_USAR_MOCK=false EXPO_PUBLIC_API_URL=https://circula-api-o6yf.onrender.com/api/v1 npx expo export -p web
npx eas-cli deploy --alias servidor
```

La API se despliega en Render a partir de [`render.yaml`](render.yaml) con cada commit en la rama `back`.

## Licencia

[Boost Software License 1.0](LICENSE). Las fotos de los datos de ejemplo son de [Unsplash](https://unsplash.com) y se usan bajo su [licencia](https://unsplash.com/license).

## Uso de IA

El [prototipo visual](https://claude.ai/artifact/VuyrJAagtvagxL9T3PcS4q#page-03174c151310) de la app se realizó con Claude Design, a partir del sistema de diseño y las historias de usuario del equipo. El desarrollo se apoyó en [Claude Code](https://claude.com/claude-code), el asistente de programación de Anthropic. En el front fue clave: con él se construyeron las pantallas responsivas para celular, tablet y web, los componentes a partir de los tokens del sistema de diseño, la capa de API con su backend de ejemplo, las pruebas, la integración continua, la integración con el back y la publicación en Expo. En el back también se usó como apoyo para programar y probar. Trabajar así permitió llegar a una versión funcional y probada en el tiempo del curso.

El alcance, las reglas de negocio, las decisiones de diseño y la revisión de cada cambio antes de unirlo fueron del equipo.
