// Formatos para Colombia: precios $150.000 y fechas dd/mm/aaaa en hora de Bogotá (UTC-5, sin horario de verano)

export function formatearPrecio(valor: number) {
  const entero = Math.round(valor);
  const miles = String(Math.abs(entero)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return (entero < 0 ? '-$' : '$') + miles;
}

const CINCO_HORAS = 5 * 60 * 60 * 1000;

// Acepta "aaaa-mm-dd" (fecha de alquiler) o una fecha con hora (ISO 8601)
export function formatearFecha(iso: string) {
  if (iso.length === 10) return iso.split('-').reverse().join('/');
  const f = new Date(new Date(iso).getTime() - CINCO_HORAS);
  const dd = String(f.getUTCDate()).padStart(2, '0');
  const mm = String(f.getUTCMonth() + 1).padStart(2, '0');
  return `${dd}/${mm}/${f.getUTCFullYear()}`;
}

// "dd/mm/aaaa a las hh:mm" en hora de Bogotá (para plazos como "vence el...")
export function formatearFechaHora(iso: string) {
  const f = new Date(new Date(iso).getTime() - CINCO_HORAS);
  const hh = String(f.getUTCHours()).padStart(2, '0');
  const mi = String(f.getUTCMinutes()).padStart(2, '0');
  return `${formatearFecha(iso)} a las ${hh}:${mi}`;
}
