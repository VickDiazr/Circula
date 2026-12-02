// Carga datos de la API al abrir la pantalla y maneja cargando / error / recargar.
// Con alVolver, también recarga cuando se regresa a la pantalla (por ejemplo, después de crear algo).
import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { mensajeDeError } from '@/api/errores';

export function useCarga<T>(pedir: () => Promise<T>, alVolver = false) {
  const [datos, setDatos] = useState<T | null>(null);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState('');
  const [vuelta, setVuelta] = useState(0);
  const primeraVez = useRef(true);

  useEffect(() => {
    let vigente = true; // evita actualizar si la pantalla ya se cerró
    pedir()
      .then((d) => vigente && (setDatos(d), setError('')))
      .catch((e) => vigente && setError(mensajeDeError(e)))
      .finally(() => vigente && setCargando(false));
    return () => {
      vigente = false;
    };
  }, [pedir, vuelta]);

  const recargar = useCallback(() => {
    setCargando(true);
    setError('');
    setVuelta((v) => v + 1);
  }, []);

  useFocusEffect(
    useCallback(() => {
      if (primeraVez.current) primeraVez.current = false;
      else if (alVolver) recargar();
    }, [alVolver, recargar]),
  );

  return { datos, cargando, error, recargar };
}
