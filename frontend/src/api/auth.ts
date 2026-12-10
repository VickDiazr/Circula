// Rutas /auth y /me
import { pedir } from './cliente';
import { USAR_MOCK } from './config';
import * as mock from './mock/servidor';
import { actualizarPerfil, cerrarSesion, guardarSesion, obtenerSesion } from './sesion';
import { DatosPerfil, DatosRegistro, Profile, Sesion } from './tipos';

// Versión de la política de datos que la persona acepta al registrarse
export const VERSION_POLITICA = '1.0'; // la vigente en el back (POLICY_VERSION)

// POST /auth/register: crea la cuenta pendiente y envía el código
export function registrar(datos: DatosRegistro) {
  if (USAR_MOCK) return mock.registrar(datos);
  return pedir<{ id: number; email: string; status: string }>('POST', '/auth/register', { cuerpo: datos });
}

// POST /auth/verify-email: confirma el correo y entra directo (guarda la sesión)
export async function verificarCorreo(email: string, code: string) {
  const sesion = USAR_MOCK
    ? await mock.verificarCorreo(email, code)
    : await pedir<Sesion>('POST', '/auth/verify-email', { cuerpo: { email, code } });
  guardarSesion(sesion);
  return sesion.profile;
}

// POST /auth/resend-code
export function reenviarCodigo(email: string) {
  if (USAR_MOCK) return mock.reenviarCodigo(email);
  return pedir<void>('POST', '/auth/resend-code', { cuerpo: { email } });
}

// POST /auth/login (guarda la sesión)
export async function ingresar(email: string, password: string) {
  const sesion = USAR_MOCK
    ? await mock.ingresar(email, password)
    : await pedir<Sesion>('POST', '/auth/login', { cuerpo: { email, password } });
  guardarSesion(sesion);
  return sesion.profile;
}

// GET /me
export function miPerfil() {
  if (USAR_MOCK) return mock.miPerfil();
  return pedir<Profile>('GET', '/me');
}

export async function corregirPerfil(datos: DatosPerfil) {
  const perfil = USAR_MOCK ? await mock.corregirPerfil(datos) : await pedir<Profile>('PATCH', '/me', { cuerpo: datos });
  actualizarPerfil(perfil);
  return perfil;
}

// POST /auth/delete-account (cierra la sesión)
export async function eliminarCuenta(password: string) {
  if (USAR_MOCK) await mock.eliminarCuenta(password);
  else await pedir<void>('POST', '/auth/delete-account', { cuerpo: { password } });
  cerrarSesion();
}

// POST /auth/logout: revoca el refresh token. Si falla, igual se cierra la sesión en el celular.
export async function salir() {
  const refreshToken = obtenerSesion()?.refreshToken;
  cerrarSesion();
  if (USAR_MOCK || !refreshToken) return;
  await pedir<void>('POST', '/auth/logout', { cuerpo: { refreshToken } }).catch(() => {});
}

// POST /auth/refresh lo usa cliente.ts cuando el token vence
