// Sesión actual en memoria (tokens y perfil). Se pierde al cerrar la app.
import { Profile, Sesion } from './tipos';

let actual: Sesion | null = null;

export function obtenerSesion() {
  return actual;
}

export function guardarSesion(sesion: Sesion) {
  actual = sesion;
}

export function actualizarToken(accessToken: string) {
  if (actual) actual = { ...actual, accessToken };
}

export function actualizarPerfil(profile: Profile) {
  if (actual) actual = { ...actual, profile };
}

export function cerrarSesion() {
  actual = null;
}
