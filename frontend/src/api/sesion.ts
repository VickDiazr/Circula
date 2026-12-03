// Sesión actual (tokens y perfil). Las pantallas se enteran de los cambios con escucharSesion.
import { Profile, Sesion } from './tipos';

let actual: Sesion | null = null;
const oyentes = new Set<(sesion: Sesion | null) => void>();

function avisar() {
  oyentes.forEach((oyente) => oyente(actual));
}

export function escucharSesion(oyente: (sesion: Sesion | null) => void) {
  oyentes.add(oyente);
  return () => {
    oyentes.delete(oyente);
  };
}

export function obtenerSesion() {
  return actual;
}

export function guardarSesion(sesion: Sesion) {
  actual = sesion;
  avisar();
}

export function actualizarToken(accessToken: string) {
  if (actual) actual = { ...actual, accessToken };
  avisar();
}

export function actualizarPerfil(profile: Profile) {
  if (actual) actual = { ...actual, profile };
  avisar();
}

export function cerrarSesion() {
  actual = null;
  avisar();
}
