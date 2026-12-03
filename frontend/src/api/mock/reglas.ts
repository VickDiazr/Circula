// Reglas de negocio puras (sin estado) que usa el backend de ejemplo. Se prueban en __tests__.
import { EstadoReservation } from '../tipos';

// Las mismas reglas de fechas y costos que usa el front
export { diasEntre } from '@/utilidades/fechas';
export { calcularCostos } from '@/utilidades/costos';

// Entregado y devuelto cambian solos según las fechas (acordado en el Hito 2)
export function estadoPorFechas(estado: EstadoReservation, inicio: string, fin: string, ahora = new Date()) {
  if (estado !== 'PAID' && estado !== 'DELIVERED') return estado;
  if (ahora.getTime() > new Date(fin).getTime()) return 'RETURNED';
  if (ahora.getTime() >= new Date(inicio).getTime()) return 'DELIVERED';
  return estado;
}

// ¿Se cruzan dos rangos de fechas?
export function seCruzan(inicioA: string, finA: string, inicioB: string, finB: string) {
  return new Date(inicioA) <= new Date(finB) && new Date(inicioB) <= new Date(finA);
}

// ¿Puede crear otra publicación activa con este límite? (null = sin límite)
export function dentroDelLimite(activas: number, limite: number | null) {
  return limite === null || activas < limite;
}
