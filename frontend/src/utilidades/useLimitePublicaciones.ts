import * as planes from '@/api/planes';
import * as publicaciones from '@/api/publicaciones';
import { MiListing, Suscripcion } from '@/api/tipos';

export async function cargarPublicacionesYPlan() {
  const [lista, suscripcion] = await Promise.all([publicaciones.mias(), planes.miSuscripcion().catch(() => null)]);
  return { lista, suscripcion };
}

export function useLimitePublicaciones(lista?: MiListing[], suscripcion?: Suscripcion | null) {
  const limite = suscripcion ? suscripcion.plan.maxActiveListings : 1;
  const activasLista = (lista ?? []).filter((p) => p.status === 'ACTIVE');
  const activas = activasLista.length;
  return { limite, activas, activasLista, lleno: limite !== null && activas >= limite };
}
