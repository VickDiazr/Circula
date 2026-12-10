// Texto y tipo de etiqueta de una solicitud según quién la mira.
// "actuar" = te toca hacer algo; "espera" = le toca a la otra parte.
import { EstadoReservation } from '@/api/tipos';
import { formatearFecha } from './formato';

export type Lado = 'enviada' | 'recibida';
type Etiqueta = { texto: string; tipo: 'bien' | 'pendiente' | 'actuar' | 'espera' | 'cerrado' | 'fallo' };

// Lado de la pantalla → parámetro de la API (as=renter|owner)
export const ladoApi = (lado: Lado) => (lado === 'enviada' ? 'renter' : 'owner');

export function etiquetaSolicitud(estado: EstadoReservation, lado: Lado): Etiqueta {
  const tuya = lado === 'enviada';
  switch (estado) {
    case 'PENDING':
      return tuya ? { texto: 'Solicitud enviada', tipo: 'espera' } : { texto: 'Por responder', tipo: 'actuar' };
    case 'ACCEPTED':
      return tuya ? { texto: 'Aceptada: falta pagar', tipo: 'actuar' } : { texto: 'Esperando el pago', tipo: 'pendiente' };
    case 'PAYMENT_PENDING':
      return { texto: 'Pago en proceso', tipo: 'pendiente' };
    case 'PAID':
      return tuya ? { texto: 'Pagada: por recibir', tipo: 'actuar' } : { texto: 'Por entregar', tipo: 'bien' };
    case 'DELIVERED':
      return tuya ? { texto: 'Entregada', tipo: 'bien' } : { texto: 'Por devolver', tipo: 'actuar' };
    case 'RETURNED':
      return { texto: 'Devuelta', tipo: 'bien' };
    case 'COMPLETED':
      return { texto: 'Completada', tipo: 'cerrado' };
    case 'REJECTED':
      return { texto: 'Rechazada', tipo: 'fallo' };
    case 'EXPIRED':
      return { texto: 'Vencida', tipo: 'fallo' };
    default:
      return { texto: 'Cancelada', tipo: 'cerrado' };
  }
}

// Las que piden algo de ti van primero; luego las más nuevas
export function ordenarSolicitudes<T extends { id: number; status: EstadoReservation }>(lista: T[], lado: Lado) {
  const urgente = (s: T) => (etiquetaSolicitud(s.status, lado).tipo === 'actuar' ? 0 : 1);
  return [...lista].sort((a, b) => urgente(a) - urgente(b) || b.id - a.id);
}

// Solicitudes que esperan algo de ti (pagar, confirmar que recibiste, responder, confirmar la devolución)
export function contarPorLado(lista: { status: EstadoReservation }[], lado: Lado) {
  return lista.filter((s) => etiquetaSolicitud(s.status, lado).tipo === 'actuar').length;
}

export function contarPendientes(enviadas: { status: EstadoReservation }[], recibidas: { status: EstadoReservation }[]) {
  return contarPorLado(enviadas, 'enviada') + contarPorLado(recibidas, 'recibida');
}

// Terminadas o cerradas van al historial; el resto está en curso
export function enHistorial(estado: EstadoReservation) {
  return ['REJECTED', 'COMPLETED', 'CANCELLED', 'EXPIRED'].includes(estado);
}

// Pasos del alquiler en el MVP (sin calificar ni coordinar entrega)
export const PASOS = ['Solicitud enviada', 'Solicitud aceptada', 'Pago confirmado', 'Entregado', 'Devuelto'];

const pasoDe: Partial<Record<EstadoReservation, number>> = {
  PENDING: 1, ACCEPTED: 2, PAYMENT_PENDING: 2, PAID: 3, DELIVERED: 4, RETURNED: 5, COMPLETED: 5,
};

// Cuántos pasos están completos (0 si se rechazó, canceló o venció)
export function pasoActual(estado: EstadoReservation) {
  return pasoDe[estado] ?? 0;
}

// Frase corta debajo del anillo y en la fila de la lista
export function siguienteAccion(s: { status: EstadoReservation; startDate: string; endDate: string }, lado: Lado) {
  const tuya = lado === 'enviada';
  switch (s.status) {
    case 'PENDING':
      return tuya ? 'Esperando que acepten tu solicitud' : 'Responde la solicitud';
    case 'ACCEPTED':
      return tuya ? 'Paga para reservar las fechas' : 'Esperando el pago';
    case 'PAYMENT_PENDING':
      return tuya ? 'Estamos esperando la respuesta del banco' : 'El pago está en proceso';
    case 'PAID':
      return tuya ? `Confirma cuando lo recibas (desde el ${formatearFecha(s.startDate)})` : `Entrégalo el ${formatearFecha(s.startDate)}`;
    case 'DELIVERED':
      return tuya ? `Devuélvelo el ${formatearFecha(s.endDate)}` : 'Confirma cuando te lo devuelvan';
    case 'RETURNED':
      return tuya ? 'Lo devolviste. Si nadie reporta un problema, el alquiler se cierra 48 horas después del día de fin' : 'Revisa el objeto: puedes reportar daños hasta 48 horas después del día de fin';
    case 'COMPLETED':
      return 'Alquiler terminado';
    case 'REJECTED':
      return tuya ? 'No pueden alquilarlo en esas fechas' : 'Rechazaste esta solicitud';
    case 'EXPIRED':
      return 'Se acabó el plazo y las fechas quedaron libres';
    default:
      return 'Esta solicitud se canceló';
  }
}
