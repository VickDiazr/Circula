// Rutas /auth
import { pedir } from './cliente';
import { USAR_MOCK } from './config';
import * as mock from './mock/servidor';
import { cerrarSesion, guardarSesion } from './sesion';
import { DatosRegistro, Profile, Sesion } from './tipos';

// POST /auth/register
export function registrar(datos: DatosRegistro) {
  if (USAR_MOCK) return mock.registrar(datos);
  return pedir<Profile>('POST', '/auth/register', { cuerpo: datos });
}

// POST /auth/verify-email
export function verificarCorreo(email: string, code: string) {
  if (USAR_MOCK) return mock.verificarCorreo(email, code);
  return pedir<{ verified: boolean }>('POST', '/auth/verify-email', { cuerpo: { email, code } });
}

// POST /auth/login (guarda la sesión)
export async function ingresar(email: string, password: string) {
  const sesion = USAR_MOCK
    ? await mock.ingresar(email, password)
    : await pedir<Sesion>('POST', '/auth/login', { cuerpo: { email, password } });
  guardarSesion(sesion);
  return sesion.profile;
}

// DELETE /auth/delete-account (cierra la sesión)
export async function eliminarCuenta(password: string) {
  if (USAR_MOCK) await mock.eliminarCuenta(password);
  else await pedir<void>('DELETE', '/auth/delete-account', { cuerpo: { password } });
  cerrarSesion();
}

export function salir() {
  cerrarSesion();
}

// POST /auth/refresh lo usa cliente.ts cuando el token vence
