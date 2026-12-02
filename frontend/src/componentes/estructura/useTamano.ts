// Tamaño de pantalla: celular < 600, tablet mediana 600-839, tablet expandida >= 840
import { useWindowDimensions } from 'react-native';

export type ClaseTamano = 'celular' | 'mediana' | 'expandida';

export function claseDeAncho(ancho: number): ClaseTamano {
  if (ancho < 600) return 'celular';
  if (ancho < 840) return 'mediana';
  return 'expandida';
}

// Columnas de la cuadrícula según el prototipo de tablet (1, 2 y 3)
export function columnasDe(clase: ClaseTamano) {
  if (clase === 'celular') return 1;
  if (clase === 'mediana') return 2;
  return 3;
}

export function useTamano() {
  const { width } = useWindowDimensions();
  const clase = claseDeAncho(width);
  return { ancho: width, clase, esTablet: clase !== 'celular', columnas: columnasDe(clase) };
}
