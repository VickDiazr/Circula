// Interruptor: true usa los datos de ejemplo en memoria; false llama al backend real
export const USAR_MOCK = true;

// Dirección del backend (se define en .env con EXPO_PUBLIC_API_URL)
export const URL_API = process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:8080';

// Reglas que también aplica el servidor
export const MAX_FOTOS = 8;
export const MIN_FOTOS_PUBLICACION = 1;
export const MAX_BYTES_FOTO = 1024 * 1024;
