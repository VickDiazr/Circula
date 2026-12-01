# Circula – front

App de Expo (React Native + TypeScript) para celular y tablet.

## Cómo correrlo

Requiere Node 22 o superior y la app Expo Go en el celular o la tablet.

```bash
cd frontend
npm install
npm start          # muestra un QR: escanéalo con Expo Go (misma red wifi)
npm run web        # versión web en el navegador
```

Otros comandos:

```bash
npm run tipos      # revisa los tipos de TypeScript
npm run lint       # revisa el estilo
npm test           # corre las pruebas
```

## Datos de ejemplo

Mientras el backend no esté listo, la app usa un backend de ejemplo en memoria (`src/api/mock/`). Se reinicia cada vez que se recarga la app.

- Para usar el backend real: poner `USAR_MOCK = false` en `src/api/config.ts` y definir la dirección en un archivo `.env`:
  `EXPO_PUBLIC_API_URL=http://<ip-del-backend>:8080`
- Cuentas de ejemplo (contraseña `Circula123`):
  - Persona: `persona@circula.co` y `camila@circula.co`
  - Empresa: `empresa@circula.co`
- Código para confirmar el correo: `123456`

## Carpetas

```
src/
  app/            pantallas (expo-router: cada archivo es una ruta)
  api/            toda la comunicación con el backend (una función por ruta)
    mock/         backend de ejemplo y reglas de negocio
  componentes/
    base/         Texto, Boton, Campo, Chip, Tarjeta, EtiquetaEstado, EstadoPantalla
    estructura/   Contenedor, Cuadricula, ListaDetalle y useTamano
  fotos/          selector de fotos y compresión (JPEG, ≤ 1 MB, sin EXIF)
  tema/           tokens del sistema de diseño y temas (claro y alto contraste)
  utilidades/     formatos, validaciones y carga de datos
__tests__/        pruebas
```

Celular: menos de 600 px de ancho. Tablet: 600 px o más (2 columnas hasta 839 px y 3 desde 840 px).
