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

Por defecto la app usa un backend de ejemplo en memoria (`src/api/mock/`) con las mismas reglas del contrato v2. Se reinicia cada vez que se recarga la app. La versión web publicada (https://circula.expo.app) usa estos datos.

- Para usar el backend real, crear `frontend/.env.local` con:
  ```
  EXPO_PUBLIC_USAR_MOCK=false
  EXPO_PUBLIC_API_URL=https://circula-api-o6yf.onrender.com/api/v1
  ```
  (o `http://<ip-del-computador>:8080/api/v1` si el back corre en local). El servidor de Render se apaga tras 15 min sin uso y tarda cerca de 1 min en despertar.
- Cuentas de ejemplo (contraseña `Circula123`), con los negocios y personas del prototipo:
  - Persona: `persona@circula.co` (Valentina Ríos), `camila@circula.co` (Camila Torres)
  - Empresa: `empresa@circula.co` (Alquileres El Roble)
  - Otras que solo publican: `lumen@circula.co`, `montana@circula.co`, `andres@circula.co`, `laura@circula.co`, `camilo@circula.co`
- Código para confirmar el correo: `123456`
- Tarjeta de prueba: `4242 4242 4242 4242`, vence `12/30`, código `123`. Si termina en `0000` el pago se rechaza y si termina en `1111` el banco no responde (queda en proceso).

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
__tests__/        pruebas de reglas y de pantallas (pantallas-test.tsx recorre un caso por flujo)
```

Celular: menos de 600 px de ancho. Tablet: 600 px o más (2 columnas hasta 839 px y 3 desde 840 px).

## Créditos de las fotos de ejemplo

Las fotos de `assets/ejemplos/` son de [Unsplash](https://unsplash.com) y se usan bajo la [licencia de Unsplash](https://unsplash.com/license) (uso libre, también comercial; el crédito no es obligatorio, pero lo dejamos). Se recortaron a 800 × 600 px. Solo sirven para los datos de ejemplo.

| Objeto | Foto | Autor |
|---|---|---|
| Taladro percutor | [MXeDE_yCdHQ](https://unsplash.com/photos/MXeDE_yCdHQ) | [Syed Hussaini](https://unsplash.com/@syhussaini) |
| Mezcladora de concreto | [EMUlmyPceWg](https://unsplash.com/photos/EMUlmyPceWg) | [Roger Starnes Sr](https://unsplash.com/@rstar50) |
| Mesas y sillas | [Lm9j0YTd2zE](https://unsplash.com/photos/Lm9j0YTd2zE) | [Phuong Nguyen](https://unsplash.com/@phuongtography) |
| Kit de luces | [n5HvPPKK4Jk](https://unsplash.com/photos/n5HvPPKK4Jk) | [dlxmedia.hu](https://unsplash.com/@dlxmedia) |
| Carpa de camping | [wTVr4HR4SBI](https://unsplash.com/photos/wTVr4HR4SBI) | [Jesse Gardner](https://unsplash.com/@plasticmind) |
| Coche de bebé | [VwcQugHISd0](https://unsplash.com/photos/VwcQugHISd0) | [Kyaw Zay Ya](https://unsplash.com/@kyaw_zay_ya) |
| Bicicleta de ruta | [yjAFnkLtKY0](https://unsplash.com/photos/yjAFnkLtKY0) | [Mikkel Bech](https://unsplash.com/@bechbox) |
| Proyector portátil | [WU4ek4KCyjw](https://unsplash.com/photos/WU4ek4KCyjw) | [Dylan Calluy](https://unsplash.com/@dylancalluy) |

Los mismos créditos se ven dentro de la app en Perfil → Créditos de las fotos.
