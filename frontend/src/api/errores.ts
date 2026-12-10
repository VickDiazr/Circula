// Errores de la API con la forma { code, message, details } y el código HTTP

export type ErrorApi = Error & { estado: number; codigo: string; detalles: Record<string, unknown> };

export const MENSAJE_SERVIDOR = 'El servidor tuvo un problema. Intenta de nuevo en un momento.';

export function crearError(estado: number, codigo: string, mensaje: string, detalles: Record<string, unknown> = {}): ErrorApi {
  return Object.assign(new Error(mensaje), { estado, codigo, detalles });
}

export function esErrorApi(e: unknown): e is ErrorApi {
  return e instanceof Error && 'codigo' in e;
}

// Mensaje para mostrar en pantalla, sea cual sea el error (si el código es nuevo, se muestra el message)
export function mensajeDeError(e: unknown) {
  if (esErrorApi(e)) {
    // Si el servidor dice qué campos fallaron, se agregan sus motivos
    const campos = (e.detalles as { fields?: Record<string, string[]> }).fields;
    const motivos = campos ? Object.values(campos).flat() : [];
    return motivos.length ? `${e.message} ${motivos.join(' ')}` : e.message;
  }
  return 'No hay conexión con el servidor. Revisa tu internet e intenta de nuevo.';
}
