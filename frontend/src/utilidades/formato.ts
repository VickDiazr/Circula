// Formatos para Colombia: precios $150.000 y fechas dd/mm/aaaa en hora de Bogotá (UTC-5, sin horario de verano)

export function formatearPrecio(valor: number) {
  const entero = Math.round(valor);
  const miles = String(Math.abs(entero)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return (entero < 0 ? '-$' : '$') + miles;
}

const CINCO_HORAS = 5 * 60 * 60 * 1000;

export function formatearFecha(iso: string) {
  const f = new Date(new Date(iso).getTime() - CINCO_HORAS);
  const dd = String(f.getUTCDate()).padStart(2, '0');
  const mm = String(f.getUTCMonth() + 1).padStart(2, '0');
  return `${dd}/${mm}/${f.getUTCFullYear()}`;
}
