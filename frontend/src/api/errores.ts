// Errores de la API con la forma { code, message, details } y el código HTTP

export type ErrorApi = Error & { estado: number; codigo: string; detalles: Record<string, unknown> };

export function crearError(estado: number, codigo: string, mensaje: string, detalles: Record<string, unknown> = {}): ErrorApi {
  return Object.assign(new Error(mensaje), { estado, codigo, detalles });
}

export function esErrorApi(e: unknown): e is ErrorApi {
  return e instanceof Error && 'codigo' in e;
}

// Mensaje para mostrar en pantalla, sea cual sea el error (si el código es nuevo, se muestra el message)
export function mensajeDeError(e: unknown) {
  if (esErrorApi(e)) return e.message;
  return 'No hay conexión con el servidor. Revisa tu internet e intenta de nuevo.';
}
