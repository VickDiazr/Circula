// Carga datos de la API al abrir la pantalla y maneja cargando / error / recargar
import { useCallback, useEffect, useState } from 'react';
import { mensajeDeError } from '@/api/errores';

export function useCarga<T>(pedir: () => Promise<T>) {
  const [datos, setDatos] = useState<T | null>(null);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState('');
  const [vuelta, setVuelta] = useState(0);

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

  return { datos, cargando, error, recargar };
}
