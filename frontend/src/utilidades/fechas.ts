// Fechas para el calendario. Se trabaja con días locales; las fechas de alquiler
// viajan como "aaaa-mm-dd" (sin hora), así la zona horaria no mueve el día.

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

// "aaaa-mm-dd" a fecha local (new Date("aaaa-mm-dd") la toma en UTC y puede correr el día)
export function desdeClave(clave: string) {
  const [a, m, d] = clave.slice(0, 10).split('-').map(Number);
  return new Date(a, m - 1, d);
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

// ¿Ya terminó ese día ("aaaa-mm-dd", hora de Colombia)?
export function yaPaso(dia: string, ahora = new Date()) {
  return ahora.getTime() > new Date(dia + 'T23:59:59-05:00').getTime();
}
