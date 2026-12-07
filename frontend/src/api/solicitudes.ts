// Rutas /reservations y /me/reservations
import { armarFormulario, nuevaClavePago, pedir } from './cliente';
import { USAR_MOCK } from './config';
import * as mock from './mock/servidor';
import { Foto, MetodoEntrega, Pago, Report, Reservation, ResultadoSimulado, TipoReporte } from './tipos';

export type Lado = 'renter' | 'owner';

// POST /reservations: solicitar un alquiler (HU 9)
export function solicitar(listingId: number, startDate: string, endDate: string, deliveryMethod: MetodoEntrega) {
  const cuerpo = { listingId, startDate, endDate, deliveryMethod };
  if (USAR_MOCK) return mock.solicitarAlquiler(cuerpo);
  return pedir<Reservation>('POST', '/reservations', { cuerpo });
}

// GET /me/reservations?as=renter|owner (enviadas o recibidas)
export function mias(lado: Lado) {
  if (USAR_MOCK) return mock.misSolicitudes(lado);
  return pedir<Reservation[]>('GET', '/me/reservations', { consulta: { as: lado } });
}

// GET /reservations/{id}
export function ver(id: number) {
  if (USAR_MOCK) return mock.verSolicitud(id);
  return pedir<Reservation>('GET', `/reservations/${id}`);
}

// POST /reservations/{id}/reply (HU 10)
export function responder(id: number, aceptar: boolean) {
  const decision = aceptar ? 'ACCEPT' : 'REJECT';
  if (USAR_MOCK) return mock.responderSolicitud(id, decision);
  return pedir<Reservation>('POST', `/reservations/${id}/reply`, { cuerpo: { decision } });
}

// POST /reservations/{id}/payments (HU 11). Pago simulado; cada intento lleva una clave nueva.
export function pagar(id: number, resultado: ResultadoSimulado) {
  const clave = nuevaClavePago();
  if (USAR_MOCK) return mock.pagar(id, resultado, clave);
  return pedir<{ payment: Pago; reservation: Reservation }>('POST', `/reservations/${id}/payments`, {
    cuerpo: { simulateResult: resultado },
    encabezados: { 'Idempotency-Key': clave },
  });
}

// POST /reservations/{id}/cancel (HU 52)
export function cancelar(id: number) {
  if (USAR_MOCK) return mock.cancelarSolicitud(id);
  return pedir<Reservation>('POST', `/reservations/${id}/cancel`);
}

// POST /reservations/{id}/confirm-delivery: quien alquila confirma que lo recibió (HU 53)
export function confirmarEntrega(id: number) {
  if (USAR_MOCK) return mock.confirmarEntrega(id);
  return pedir<Reservation>('POST', `/reservations/${id}/confirm-delivery`);
}

// POST /reservations/{id}/confirm-return: el dueño confirma la devolución (HU 54)
export function confirmarDevolucion(id: number) {
  if (USAR_MOCK) return mock.confirmarDevolucion(id);
  return pedir<Reservation>('POST', `/reservations/${id}/confirm-return`);
}

// POST /reservations/{id}/report (multipart, fotos opcionales en "images")
export async function reportar(id: number, tipo: TipoReporte, descripcion: string, fotos: Foto[]) {
  if (USAR_MOCK) return mock.reportar(id, tipo, descripcion, fotos);
  const formulario = await armarFormulario({ type: tipo, description: descripcion }, fotos);
  return pedir<Report>('POST', `/reservations/${id}/report`, { formulario });
}
