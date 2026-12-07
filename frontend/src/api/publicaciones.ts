// Rutas /listings y /me/listings
import { armarFormulario, pedir } from './cliente';
import { USAR_MOCK } from './config';
import * as mock from './mock/servidor';
import { DatosPublicacion, FiltrosBusqueda, ListingCard, ListingDetail, MiListing, Pagina } from './tipos';

// GET /listings (solo activas)
export function buscar(filtros: FiltrosBusqueda) {
  if (USAR_MOCK) return mock.buscarPublicaciones(filtros);
  return pedir<Pagina<ListingCard>>('GET', '/listings', { consulta: { ...filtros } });
}

// GET /listings/{id}
export function ver(id: number) {
  if (USAR_MOCK) return mock.verPublicacion(id);
  return pedir<ListingDetail>('GET', `/listings/${id}`);
}

// POST /listings (multipart, fotos en "images")
export async function crear(datos: DatosPublicacion) {
  if (USAR_MOCK) return mock.crearPublicacion(datos);
  const { images, ...campos } = datos;
  const formulario = await armarFormulario(campos, images);
  return pedir<ListingDetail>('POST', '/listings', { formulario });
}

// PATCH /listings/{id}/pause
export function pausar(id: number) {
  if (USAR_MOCK) return mock.pausarPublicacion(id);
  return pedir<ListingDetail>('PATCH', `/listings/${id}/pause`);
}

// PATCH /listings/{id}/activate
export function activar(id: number) {
  if (USAR_MOCK) return mock.activarPublicacion(id);
  return pedir<ListingDetail>('PATCH', `/listings/${id}/activate`);
}

// DELETE /listings/{id}
export function eliminar(id: number) {
  if (USAR_MOCK) return mock.eliminarPublicacion(id);
  return pedir<void>('DELETE', `/listings/${id}`);
}

// GET /me/listings
export function mias() {
  if (USAR_MOCK) return mock.misPublicaciones();
  return pedir<MiListing[]>('GET', '/me/listings');
}
