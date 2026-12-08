// Interruptor: con datos de ejemplo en memoria (por defecto) o con el backend real.
// Para el real, en .env: EXPO_PUBLIC_USAR_MOCK=false y EXPO_PUBLIC_API_URL=https://.../api/v1
export const USAR_MOCK = process.env.EXPO_PUBLIC_USAR_MOCK !== 'false';

// Dirección del backend, incluye /api/v1
export const URL_API = process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:8080/api/v1';

// Reglas que también aplica el servidor
export const MAX_FOTOS = 8;
export const MIN_FOTOS_PUBLICACION = 1;
export const MAX_BYTES_FOTO = 1024 * 1024;
