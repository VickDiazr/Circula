// Perfil del usuario con sesión, disponible en toda la app.
// Con el backend real la sesión se guarda en el celular (SecureStore) o, en la web, en sessionStorage para no ingresar cada vez.
import * as SecureStore from 'expo-secure-store';
import { createContext, ReactNode, useContext, useEffect, useState } from 'react';
import { Platform } from 'react-native';
import { USAR_MOCK } from '@/api/config';
import { escucharSesion, guardarSesion, obtenerSesion } from '@/api/sesion';
import { Profile, Sesion } from '@/api/tipos';

const CLAVE = 'circula-sesion';
// Los datos de ejemplo se reinician al recargar, así que con el mock no se guarda la sesión
const GUARDAR = !USAR_MOCK;

type ValorSesion = { perfil: Profile | null; listo: boolean };

const SesionContexto = createContext<ValorSesion>({ perfil: null, listo: false });

async function leerGuardada(): Promise<Sesion | null> {
  if (!GUARDAR) return null;
  try {
    const texto = Platform.OS === 'web' ? window.sessionStorage.getItem(CLAVE) : await SecureStore.getItemAsync(CLAVE);
    return texto ? JSON.parse(texto) : null;
  } catch {
    return null;
  }
}

function escribirGuardada(sesion: Sesion | null) {
  if (!GUARDAR) return;
  if (Platform.OS === 'web') {
    try {
      if (sesion) window.sessionStorage.setItem(CLAVE, JSON.stringify(sesion));
      else window.sessionStorage.removeItem(CLAVE);
    } catch {}
    return;
  }
  const accion = sesion ? SecureStore.setItemAsync(CLAVE, JSON.stringify(sesion)) : SecureStore.deleteItemAsync(CLAVE);
  accion.catch(() => {});
}

export function SesionProveedor({ children }: { children: ReactNode }) {
  const [perfil, setPerfil] = useState<Profile | null>(obtenerSesion()?.profile ?? null);
  const [listo, setListo] = useState(!GUARDAR);

  // Recupera la sesión guardada al abrir la app
  useEffect(() => {
    leerGuardada().then((sesion) => {
      if (sesion) guardarSesion(sesion);
      setListo(true);
    });
  }, []);

  // Cualquier cambio de sesión (ingresar, salir, token vencido) actualiza la app
  useEffect(
    () =>
      escucharSesion((sesion) => {
        setPerfil(sesion?.profile ?? null);
        escribirGuardada(sesion);
      }),
    [],
  );

  return <SesionContexto.Provider value={{ perfil, listo }}>{children}</SesionContexto.Provider>;
}

export function useSesion() {
  return useContext(SesionContexto);
}
