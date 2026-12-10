// Cliente HTTP para el backend real: JSON o multipart (con fotos), token y renovación
import { Platform } from 'react-native';
import { URL_API } from './config';
import { crearError, MENSAJE_SERVIDOR } from './errores';
import { actualizarToken, cerrarSesion, obtenerSesion } from './sesion';
import { Foto } from './tipos';

type Opciones = {
  cuerpo?: object;
  formulario?: FormData;
  consulta?: Record<string, string | number | undefined>;
  encabezados?: Record<string, string>;
};

function armarUrl(ruta: string, consulta?: Opciones['consulta']) {
  const params = Object.entries(consulta ?? {})
    .filter(([, v]) => v !== undefined && v !== '')
    .map(([k, v]) => `${k}=${encodeURIComponent(String(v))}`);
  return URL_API + ruta + (params.length ? '?' + params.join('&') : '');
}

async function enviar(metodo: string, ruta: string, op: Opciones) {
  const token = obtenerSesion()?.accessToken;
  const encabezados: Record<string, string> = { ...op.encabezados };
  if (token) encabezados.Authorization = 'Bearer ' + token;
  if (op.cuerpo) encabezados['Content-Type'] = 'application/json';

  return fetch(armarUrl(ruta, op.consulta), {
    method: metodo,
    headers: encabezados,
    body: op.formulario ?? (op.cuerpo ? JSON.stringify(op.cuerpo) : undefined),
  });
}

// Pide un token nuevo con el refreshToken; devuelve false si no se pudo
async function renovar() {
  const refreshToken = obtenerSesion()?.refreshToken;
  if (!refreshToken) return false;
  const res = await fetch(URL_API + '/auth/refresh', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ refreshToken }),
  });
  if (!res.ok) return false;
  const datos = await res.json();
  actualizarToken(datos.accessToken, datos.refreshToken);
  return true;
}

let renovando: Promise<boolean> | null = null;

function renovarToken() {
  renovando ??= renovar().finally(() => {
    renovando = null;
  });
  return renovando;
}

export async function pedir<T>(metodo: string, ruta: string, op: Opciones = {}): Promise<T> {
  let res = await enviar(metodo, ruta, op);

  // Token vencido: se renueva una vez y se repite la petición
  if (res.status === 401 && ruta !== '/auth/login' && (await renovarToken())) {
    res = await enviar(metodo, ruta, op);
  }

  if (res.status === 204) return undefined as T;
  const datos = await res.json().catch(() => null);

  if (!res.ok) {
    // 401 del login es contraseña mala, no sesión vencida
    if (res.status === 401 && ruta !== '/auth/login') cerrarSesion();
    if (res.status >= 500 || datos == null) throw crearError(res.status, 'SERVER_ERROR', MENSAJE_SERVIDOR);
    throw crearError(res.status, datos?.code ?? 'ERROR', datos?.message ?? 'Algo salió mal. Intenta de nuevo.', datos?.details);
  }
  return datos as T;
}

// Clave única por intento de pago (UUID v4), para que el servidor no cobre dos veces
export function nuevaClavePago() {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = Math.floor(Math.random() * 16);
    return (c === 'x' ? r : (r % 4) + 8).toString(16);
  });
}

// Arma el multipart con los campos de texto y las fotos en "images"
export async function armarFormulario(campos: Record<string, string | number>, fotos: Foto[]) {
  const formulario = new FormData();
  for (const [clave, valor] of Object.entries(campos)) formulario.append(clave, String(valor));

  for (const foto of fotos) {
    if (Platform.OS === 'web') {
      // En web la foto es un blob local
      const blob = await (await fetch(foto.uri)).blob();
      formulario.append('images', blob, foto.nombre);
    } else {
      // En celular React Native acepta { uri, name, type }
      formulario.append('images', { uri: foto.uri, name: foto.nombre, type: foto.tipo } as unknown as Blob);
    }
  }
  return formulario;
}
