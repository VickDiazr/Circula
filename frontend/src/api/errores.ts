// Errores de la API con la forma { error: { code, message } } y el código HTTP

export type ErrorApi = Error & { estado: number; codigo: string };

export function crearError(estado: number, codigo: string, mensaje: string): ErrorApi {
  return Object.assign(new Error(mensaje), { estado, codigo });
}

export function esErrorApi(e: unknown): e is ErrorApi {
  return e instanceof Error && 'codigo' in e;
}

// Mensaje para mostrar en pantalla, sea cual sea el error
export function mensajeDeError(e: unknown) {
  if (esErrorApi(e)) return e.message;
  return 'No hay conexión con el servidor. Revisa tu internet e intenta de nuevo.';
}
