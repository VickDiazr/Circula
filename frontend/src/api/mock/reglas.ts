// Reglas de negocio puras (sin estado) que usa el backend de ejemplo. Se prueban en __tests__.
import { EstadoReservation } from '../tipos';

const DIA = 24 * 60 * 60 * 1000;

// Días de alquiler contando el primero y el último
export function diasEntre(inicio: string, fin: string) {
  return Math.round((new Date(fin).getTime() - new Date(inicio).getTime()) / DIA) + 1;
}

// Costos de un alquiler. Póliza de ejemplo: 10 % del precio. Sin envío en el MVP.
export function calcularCostos(precioDia: number, inicio: string, fin: string) {
  const price = precioDia * diasEntre(inicio, fin);
  const policyCost = Math.round(price * 0.1);
  const shippingCost = 0;
  return { price, policyCost, shippingCost, total: price + policyCost + shippingCost };
}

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
