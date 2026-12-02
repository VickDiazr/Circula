// Rutas /listings y /me/listings
import { armarFormulario, pedir } from './cliente';
import { USAR_MOCK } from './config';
import * as mock from './mock/servidor';
import { DatosPublicacion, FiltrosBusqueda, Listing, Pagina, Reservation } from './tipos';

export { categorias } from './mock/datos'; // fijas en el front y en el seed del back

// GET /listings
export function buscar(filtros: FiltrosBusqueda) {
  if (USAR_MOCK) return mock.buscarPublicaciones(filtros);
  return pedir<Pagina<Listing>>('GET', '/listings', { consulta: { ...filtros } });
}

// GET /listings/{id}
export function ver(id: number) {
  if (USAR_MOCK) return mock.verPublicacion(id);
  return pedir<Listing>('GET', `/listings/${id}`);
}

// POST /listings (multipart, fotos en "images")
export async function crear(datos: DatosPublicacion) {
  if (USAR_MOCK) return mock.crearPublicacion(datos);
  const { images, ...campos } = datos;
  const formulario = await armarFormulario(campos, images);
  return pedir<Listing>('POST', '/listings', { formulario });
}

// PATCH /listings/{id}/pause
export function pausar(id: number) {
  if (USAR_MOCK) return mock.pausarPublicacion(id);
  return pedir<Listing>('PATCH', `/listings/${id}/pause`);
}

// PATCH /listings/{id}/active
export function activar(id: number) {
  if (USAR_MOCK) return mock.activarPublicacion(id);
  return pedir<Listing>('PATCH', `/listings/${id}/active`);
}

// DELETE /listings/{id}
export function eliminar(id: number) {
  if (USAR_MOCK) return mock.eliminarPublicacion(id);
  return pedir<void>('DELETE', `/listings/${id}`);
}

// POST /listings/{id}: solicitar alquiler
export function solicitar(id: number, startDate: string, endDate: string) {
  if (USAR_MOCK) return mock.solicitarAlquiler(id, startDate, endDate);
  return pedir<Reservation>('POST', `/listings/${id}`, { cuerpo: { startDate, endDate } });
}

// GET /me/listings
export function mias() {
  if (USAR_MOCK) return mock.misPublicaciones();
  return pedir<Listing[]>('GET', '/me/listings');
}
