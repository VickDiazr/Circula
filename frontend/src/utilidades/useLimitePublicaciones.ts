import * as planes from '@/api/planes';
import * as publicaciones from '@/api/publicaciones';
import { MiListing, Suscripcion } from '@/api/tipos';
import { useSesion } from '@/sesion/SesionContexto';

export async function cargarPublicacionesYPlan() {
  const [lista, suscripcion] = await Promise.all([publicaciones.mias(), planes.miSuscripcion().catch(() => null)]);
  return { lista, suscripcion };
}

export function useLimitePublicaciones(lista?: MiListing[], suscripcion?: Suscripcion | null) {
  const { perfil } = useSesion();
  const limite = perfil?.role === 'BUSINESS' ? (suscripcion?.plan.maxActiveListings ?? null) : 1;
  const activasLista = (lista ?? []).filter((p) => p.status === 'ACTIVE');
  const activas = activasLista.length;
  return { limite, activas, activasLista, lleno: limite !== null && activas >= limite };
}
