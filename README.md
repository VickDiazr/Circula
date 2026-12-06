# Circula

Aplicación móvil para alquilar objetos entre personas y pequeñas empresas de un mismo barrio. Quien tiene algo que no usa todos los días lo publica; quien lo necesita lo encuentra cerca, lo solicita por fechas y paga dentro de la app, con una póliza que respalda el objeto.

Proyecto del curso Sistemas de Información, Universidad Nacional de Colombia, 2026-2.

## Qué hace la versión 1

Cubre las 16 historias de usuario Must para dos roles: persona y empresa.

| Flujo | Historias |
|---|---|
| Cuenta: registrarse, confirmar el correo, ingresar y eliminar la cuenta | HU 1 a 4 |
| Publicaciones: crear con fotos, pausar, reanudar y eliminar | HU 5, 6, 7 y 48 |
| Buscar por texto, categoría y barrio, y solicitar por fechas | HU 8 y 9 |
| Ver y responder solicitudes | HU 10 y 51 |
| Pagar el alquiler (pago simulado) | HU 11 |
| Cambiar el plan de la empresa | HU 33 |
| Reportar daños o que no devolvieron el objeto | HU 34 y 35 |

Fuera de esta versión: préstamo y donación, calificaciones, coordinación de entregas y moderación.

## Estructura del repositorio

```
frontend/   app para celular y tablet (Expo, React Native y TypeScript)
backend/    API y base de datos (por agregar)
```

Cada carpeta tiene su propio README con los detalles para correrla.

## Cómo probarla rápido

Requiere Node 22 o superior y la app Expo Go en el celular.

```bash
cd frontend
npm install
npm start      # muestra un código QR para abrir la app en Expo Go
```

Mientras el backend no esté conectado, la app usa datos de ejemplo. Las cuentas y la tarjeta de prueba están en `frontend/README.md`.

## Tecnologías

- **Front:** Expo (React Native) con TypeScript y expo-router. Componentes propios con los tokens del sistema de diseño del proyecto, con tema claro y de alto contraste.
- **Back:** PostgreSQL para la base relacional y MongoDB para la NoSQL. Lenguaje y framework: por completar.
- **Calidad:** GitHub Actions revisa tipos, estilo y pruebas en cada pull request.

## Cómo trabajamos

- Una rama por flujo (`front-<flujo>`), que se une a `front` por pull request revisado por otro integrante. De `front` pasa a `main`.
- Commits cortos en español con el formato `<tipo>(<rama>): mensaje`.

## Equipo

- Clara Vanessa Viveros Torres
- Cristofer Damian Ordoñez Osa
- Mauro Alejandro Suesca López
- Victor Daniel Diaz Reyes
- Victor Tellène
- Juan Camilo Vergara Tao

Profesor: Ph. D. Jhon Alexander Garcia Camargo.

## Licencia

Boost Software License 1.0. Ver `LICENSE`.
