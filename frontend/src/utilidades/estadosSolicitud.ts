// Texto y tipo de etiqueta de una solicitud según quién la mira.
// "actuar" = te toca hacer algo; "espera" = le toca a la otra parte.
import { EstadoReservation } from '@/api/tipos';

export type Lado = 'enviada' | 'recibida';
type Etiqueta = { texto: string; tipo: 'bien' | 'pendiente' | 'actuar' | 'espera' | 'cerrado' | 'fallo' };

export function etiquetaSolicitud(estado: EstadoReservation, lado: Lado): Etiqueta {
  switch (estado) {
    case 'PENDING':
      return lado === 'recibida' ? { texto: 'Por responder', tipo: 'actuar' } : { texto: 'Esperando respuesta', tipo: 'espera' };
    case 'ACCEPTED':
      return lado === 'enviada' ? { texto: 'Aceptada: falta pagar', tipo: 'actuar' } : { texto: 'Esperando el pago', tipo: 'pendiente' };
    case 'REJECTED':
      return { texto: 'Rechazada', tipo: 'fallo' };
    case 'PAID':
      return { texto: 'Pagada', tipo: 'bien' };
    case 'DELIVERED':
      return { texto: 'En curso', tipo: 'bien' };
    case 'RETURNED':
      return { texto: 'Terminada', tipo: 'cerrado' };
    default:
      return { texto: 'Cancelada', tipo: 'cerrado' };
  }
}

// Las que piden algo de ti van primero; luego las más nuevas
export function ordenarSolicitudes<T extends { id: number; status: EstadoReservation }>(lista: T[], lado: Lado) {
  const urgente = (s: T) => (etiquetaSolicitud(s.status, lado).tipo === 'actuar' ? 0 : 1);
  return [...lista].sort((a, b) => urgente(a) - urgente(b) || b.id - a.id);
}
