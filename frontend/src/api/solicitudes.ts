// Rutas /me/reservations y /reservations
import { armarFormulario, pedir } from './cliente';
import { USAR_MOCK } from './config';
import * as mock from './mock/servidor';
import { Foto, Report, Reservation, TipoReporte } from './tipos';

// GET /me/reservations?type=sent|received
export function mias(tipo: 'sent' | 'received') {
  if (USAR_MOCK) return mock.misSolicitudes(tipo);
  return pedir<Reservation[]>('GET', '/me/reservations', { consulta: { type: tipo } });
}

// POST /reservations/{id}/reply
export function responder(id: number, aceptar: boolean) {
  if (USAR_MOCK) return mock.responderSolicitud(id, aceptar);
  return pedir<Reservation>('POST', `/reservations/${id}/reply`, { cuerpo: { accept: aceptar } });
}

// POST /reservations/{id}/payments (pago simulado: éxito o fallo)
export function pagar(id: number, resultado: 'SUCCESS' | 'FAIL') {
  if (USAR_MOCK) return mock.pagar(id, resultado);
  return pedir<Reservation>('POST', `/reservations/${id}/payments`, { cuerpo: { simulateResult: resultado } });
}

// POST /reservations/{id}/report (multipart, fotos opcionales en "images")
export async function reportar(id: number, tipo: TipoReporte, descripcion: string, fotos: Foto[]) {
  if (USAR_MOCK) return mock.reportar(id, tipo, descripcion, fotos);
  const formulario = await armarFormulario({ type: tipo, description: descripcion }, fotos);
  return pedir<Report>('POST', `/reservations/${id}/report`, { formulario });
}
