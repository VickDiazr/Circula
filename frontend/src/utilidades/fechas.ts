// Fechas para el calendario. Se trabaja con días locales y se envían al mediodía
// para que el cambio de zona horaria no mueva el día.

const DIA = 24 * 60 * 60 * 1000;

export const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto',
  'septiembre', 'octubre', 'noviembre', 'diciembre'];
export const DIAS_SEMANA = ['L', 'M', 'M', 'J', 'V', 'S', 'D'];

export function hoy() {
  const f = new Date();
  f.setHours(0, 0, 0, 0);
  return f;
}

// Clave "aaaa-mm-dd" para comparar días
export function claveDia(f: Date) {
  return `${f.getFullYear()}-${String(f.getMonth() + 1).padStart(2, '0')}-${String(f.getDate()).padStart(2, '0')}`;
}

// Fecha que se envía a la API (ISO 8601, mediodía local)
export function aIso(f: Date) {
  return new Date(f.getFullYear(), f.getMonth(), f.getDate(), 12).toISOString();
}

// Días de alquiler contando el primero y el último
export function diasEntre(inicio: string, fin: string) {
  return Math.round((new Date(fin).getTime() - new Date(inicio).getTime()) / DIA) + 1;
}

// Semanas del mes (lunes a domingo); null en los huecos
export function semanasDelMes(anio: number, mes: number) {
  const primero = new Date(anio, mes, 1);
  const total = new Date(anio, mes + 1, 0).getDate();
  const celdas: (Date | null)[] = Array((primero.getDay() + 6) % 7).fill(null);
  for (let d = 1; d <= total; d++) celdas.push(new Date(anio, mes, d));
  while (celdas.length % 7) celdas.push(null);
  const semanas: (Date | null)[][] = [];
  for (let i = 0; i < celdas.length; i += 7) semanas.push(celdas.slice(i, i + 7));
  return semanas;
}
