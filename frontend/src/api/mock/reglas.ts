// Reglas de negocio puras (sin estado) que usa el backend de ejemplo. Se prueban en __tests__.
import { EstadoReservation } from '../tipos';

export { diasEntre, yaPaso } from '@/utilidades/fechas';
export { calcularComision, calcularMontos } from '@/utilidades/costos';

const HORA = 60 * 60 * 1000;

// Plazos del contrato (propuesta del back, por confirmar)
export const PLAZOS = { responder: 24 * HORA, pagar: 24 * HORA, cierre: 48 * HORA };

// Estados que ocupan las fechas de una publicación (igual que la restricción de la base de datos)
export const ESTADOS_OCUPADOS: EstadoReservation[] = ['ACCEPTED', 'PAYMENT_PENDING', 'PAID', 'DELIVERED'];

// Lo que el servidor hace solo con el paso del tiempo (tareas programadas):
// vencer solicitudes sin respuesta o sin pago, y cerrar el alquiler 48 h después de la fecha de fin
export function estadoPorTiempo(
  r: { status: EstadoReservation; endDate: string; expiresAt: string | null },
  reporteAbierto: boolean,
  ahora = new Date(),
): EstadoReservation {
  const vencio = r.expiresAt !== null && ahora.getTime() > new Date(r.expiresAt).getTime();
  if ((r.status === 'PENDING' || r.status === 'ACCEPTED') && vencio) return 'EXPIRED';
  const finMasCierre = new Date(r.endDate + 'T23:59:59-05:00').getTime() + PLAZOS.cierre;
  if (['PAID', 'DELIVERED', 'RETURNED'].includes(r.status) && !reporteAbierto && ahora.getTime() > finMasCierre) {
    return 'COMPLETED';
  }
  return r.status;
}

// ¿Se cruzan dos rangos de fechas "aaaa-mm-dd"? (se comparan como texto)
export function seCruzan(inicioA: string, finA: string, inicioB: string, finB: string) {
  return inicioA <= finB && inicioB <= finA;
}

// ¿Puede tener otra publicación activa con este límite? (null = sin límite)
export function dentroDelLimite(activas: number, limite: number | null) {
  return limite === null || activas < limite;
}
