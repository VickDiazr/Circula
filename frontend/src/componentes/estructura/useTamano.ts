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

// Letra del sistema al 130 % o más: las filas apretadas pasan a columna
export function useLetraGrande() {
  return useWindowDimensions().fontScale >= 1.3;
}

export function useTamano() {
  const { width } = useWindowDimensions();
  const clase = claseDeAncho(width);
  // Lista y detalle lado a lado solo en tablet expandida: en la mediana no caben los dos
  return { ancho: width, clase, esTablet: clase !== 'celular', ladoALado: clase === 'expandida', columnas: columnasDe(clase) };
}
