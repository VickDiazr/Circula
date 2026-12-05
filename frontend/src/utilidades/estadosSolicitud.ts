// Texto y tipo de etiqueta de una solicitud según quién la mira.
// "actuar" = te toca hacer algo; "espera" = le toca a la otra parte.
import { EstadoReservation } from '@/api/tipos';
import { formatearFecha } from './formato';

export type Lado = 'enviada' | 'recibida';
type Etiqueta = { texto: string; tipo: 'bien' | 'pendiente' | 'actuar' | 'espera' | 'cerrado' | 'fallo' };

export function etiquetaSolicitud(estado: EstadoReservation, lado: Lado): Etiqueta {
  switch (estado) {
    case 'PENDING':
      return lado === 'recibida' ? { texto: 'Por responder', tipo: 'actuar' } : { texto: 'Solicitud enviada', tipo: 'espera' };
    case 'ACCEPTED':
      return lado === 'enviada' ? { texto: 'Aceptada: falta pagar', tipo: 'actuar' } : { texto: 'Esperando el pago', tipo: 'pendiente' };
    case 'REJECTED':
      return { texto: 'Rechazada', tipo: 'fallo' };
    case 'PAID':
      return { texto: 'Por entregar', tipo: 'bien' };
    case 'DELIVERED':
      return { texto: 'Entregada', tipo: 'bien' };
    case 'RETURNED':
      return { texto: 'Completada', tipo: 'cerrado' };
    default:
      return { texto: 'Cancelada', tipo: 'cerrado' };
  }
}

// Las que piden algo de ti van primero; luego las más nuevas
export function ordenarSolicitudes<T extends { id: number; status: EstadoReservation }>(lista: T[], lado: Lado) {
  const urgente = (s: T) => (etiquetaSolicitud(s.status, lado).tipo === 'actuar' ? 0 : 1);
  return [...lista].sort((a, b) => urgente(a) - urgente(b) || b.id - a.id);
}

// Solicitudes que esperan algo de ti: pagar las que te aceptaron y responder las que recibiste
export function contarPendientes(enviadas: { status: EstadoReservation }[], recibidas: { status: EstadoReservation }[]) {
  return enviadas.filter((s) => s.status === 'ACCEPTED').length + recibidas.filter((s) => s.status === 'PENDING').length;
}

// Terminadas o cerradas van al historial; el resto está en curso
export function enHistorial(estado: EstadoReservation) {
  return ['REJECTED', 'RETURNED', 'CANCELLED'].includes(estado);
}

// Pasos del alquiler en el MVP (sin calificar ni coordinar entrega)
export const PASOS = ['Solicitud enviada', 'Solicitud aceptada', 'Pago confirmado', 'Entregado', 'Devuelto'];

const pasoDe: Partial<Record<EstadoReservation, number>> = { PENDING: 1, ACCEPTED: 2, PAID: 3, DELIVERED: 4, RETURNED: 5 };

// Cuántos pasos están completos (0 si se rechazó o canceló)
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
    case 'PAID':
      return tuya ? `Lo recibes el ${formatearFecha(s.startDate)}` : `Entrégalo el ${formatearFecha(s.startDate)}`;
    case 'DELIVERED':
      return tuya ? 'Devuélvelo en la fecha acordada' : `Te lo devuelven el ${formatearFecha(s.endDate)}`;
    case 'RETURNED':
      return 'Alquiler terminado';
    case 'REJECTED':
      return tuya ? 'No pueden alquilarlo en esas fechas' : 'Rechazaste esta solicitud';
    default:
      return 'Esta solicitud se canceló';
  }
}
