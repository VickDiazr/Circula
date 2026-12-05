// Backend de ejemplo en memoria: una función por ruta del Mapa de API.
// Responde con los mismos objetos y errores que el backend real. Se reinicia al recargar la app.
import { MAX_FOTOS, MIN_FOTOS_PUBLICACION } from '../config';
import { crearError } from '../errores';
import { obtenerSesion } from '../sesion';
import {
  DatosPublicacion, DatosRegistro, FiltrosBusqueda, Foto, Listing, Pagina, Plan, Profile, Report,
  Reservation, Sesion, Suscripcion, TipoReporte,
} from '../tipos';
import {
  categorias, CODIGO_VERIFICACION, LIMITE_PERSONA, ListingMock, planes, publicacionesIniciales,
  ReservationMock, reservasIniciales, UsuarioMock, usuariosIniciales,
} from './datos';
import { calcularCostos, dentroDelLimite, estadoPorFechas, seCruzan } from './reglas';

// Opciones para probar pantallas: demora de red y forzar un error
export const configMock = { demora: 400, forzarError: false };

let usuarios: UsuarioMock[] = [];
let publicaciones: ListingMock[] = [];
let reservas: ReservationMock[] = [];
let reportes: Report[] = [];
let siguienteId = 100;

export function reiniciarMock() {
  usuarios = usuariosIniciales();
  publicaciones = publicacionesIniciales();
  reservas = reservasIniciales();
  reportes = [];
  siguienteId = 100;
}
reiniciarMock();

// ---------- utilidades ----------

async function responder<T>(datos: T): Promise<T> {
  if (configMock.demora > 0) await new Promise((r) => setTimeout(r, configMock.demora));
  if (configMock.forzarError) throw crearError(500, 'SERVER_ERROR', 'El servidor no respondió. Intenta de nuevo.');
  return datos;
}

const error = crearError;

function usuarioActual() {
  const id = obtenerSesion()?.profile.id;
  const usuario = usuarios.find((u) => u.id === id);
  if (!usuario) throw error(401, 'UNAUTHORIZED', 'Tu sesión terminó. Ingresa de nuevo.');
  return usuario;
}

function aPerfil(u: UsuarioMock): Profile {
  const { password, ...perfil } = u;
  return perfil;
}

// Solicitudes que ocupan las fechas de una publicación
const ESTADOS_OCUPADOS: ReservationMock['status'][] = ['ACCEPTED', 'PAID', 'DELIVERED'];

function aListing(l: ListingMock, verUbicacion: boolean): Listing {
  const { categoryId, preciseLocation, ...resto } = l;
  const dueno = usuarios.find((u) => u.id === l.ownerId);
  return {
    ...resto,
    category: categorias.find((c) => c.id === categoryId) ?? categorias[0],
    preciseLocation: verUbicacion ? preciseLocation : undefined,
    owner: dueno ? { name: dueno.name } : undefined,
  };
}

function aReservation(r: ReservationMock): Reservation {
  const l = publicaciones.find((p) => p.id === r.listingId);
  const quien = usuarios.find((u) => u.id === r.renterId);
  return {
    ...r,
    renterName: quien ? [quien.name, quien.lastName].filter(Boolean).join(' ') : undefined,
    status: estadoPorFechas(r.status, r.startDate, r.endDate),
    listing: { id: r.listingId, name: l?.name ?? 'Publicación eliminada', images: l?.images ?? [] },
    ownerId: l?.ownerId ?? 0,
    total: r.price + r.shippingCost + r.policyCost,
    isDelivered: ['DELIVERED', 'RETURNED'].includes(estadoPorFechas(r.status, r.startDate, r.endDate)),
  };
}

function buscarPublicacion(id: number) {
  const l = publicaciones.find((p) => p.id === id);
  if (!l) throw error(404, 'NOT_FOUND', 'Esta publicación ya no existe.');
  return l;
}

function buscarReserva(id: number) {
  const r = reservas.find((x) => x.id === id);
  if (!r) throw error(404, 'NOT_FOUND', 'Esta solicitud ya no existe.');
  return r;
}

function limiteDe(u: UsuarioMock) {
  if (u.role === 'PERSON') return LIMITE_PERSONA;
  return planes.find((p) => p.id === u.subscription)?.listingLimit ?? 1;
}

const activasDe = (idDueno: number) =>
  publicaciones.filter((p) => p.ownerId === idDueno && p.status === 'ACTIVE').length;

function validarFotos(fotos: Foto[], minimo: number) {
  if (fotos.length < minimo) throw error(400, 'VALIDATION', 'Agrega al menos una foto.');
  if (fotos.length > MAX_FOTOS) throw error(400, 'VALIDATION', `Puedes subir máximo ${MAX_FOTOS} fotos.`);
  if (fotos.some((f) => f.tipo !== 'image/jpeg' && f.tipo !== 'image/png')) {
    throw error(400, 'VALIDATION', 'Las fotos deben ser JPEG o PNG.');
  }
}

// ---------- /auth ----------

export async function registrar(d: DatosRegistro) {
  if (usuarios.some((u) => u.email.toLowerCase() === d.email.toLowerCase())) {
    throw error(409, 'EMAIL_TAKEN', 'Ya existe una cuenta con ese correo.');
  }
  const nuevo: UsuarioMock = {
    id: siguienteId++, ...d, emailVerified: false,
    subscription: d.role === 'BUSINESS' ? 'gratuito' : undefined,
  };
  usuarios.push(nuevo);
  return responder(aPerfil(nuevo));
}

export async function verificarCorreo(email: string, code: string) {
  const u = usuarios.find((x) => x.email.toLowerCase() === email.toLowerCase());
  if (!u) throw error(404, 'NOT_FOUND', 'No encontramos una cuenta con ese correo.');
  if (code !== CODIGO_VERIFICACION) throw error(400, 'INVALID_CODE', 'El código no es correcto.');
  u.emailVerified = true;
  return responder({ verified: true });
}

export async function ingresar(email: string, password: string): Promise<Sesion> {
  const u = usuarios.find((x) => x.email.toLowerCase() === email.toLowerCase());
  if (!u || u.password !== password) throw error(401, 'INVALID_CREDENTIALS', 'Correo o contraseña incorrectos.');
  if (!u.emailVerified) throw error(403, 'EMAIL_NOT_VERIFIED', 'Confirma tu correo antes de ingresar.');
  return responder({ accessToken: 'mock-access-' + u.id, refreshToken: 'mock-refresh-' + u.id, profile: aPerfil(u) });
}

export async function renovar() {
  const u = usuarioActual();
  return responder({ accessToken: 'mock-access-' + u.id + '-' + Date.now() });
}

export async function eliminarCuenta(password: string) {
  const u = usuarioActual();
  if (u.password !== password) throw error(400, 'INVALID_PASSWORD', 'La contraseña no es correcta.');
  usuarios = usuarios.filter((x) => x.id !== u.id);
  publicaciones = publicaciones.filter((p) => p.ownerId !== u.id);
  return responder(undefined);
}

// ---------- /listings ----------

export async function buscarPublicaciones(f: FiltrosBusqueda): Promise<Pagina<Listing>> {
  const q = f.q?.trim().toLowerCase();
  const lugar = f.location?.trim().toLowerCase();
  const resultado = publicaciones.filter(
    (p) =>
      p.status === 'ACTIVE' &&
      (!f.categoryId || p.categoryId === f.categoryId) &&
      (!lugar || p.generalLocation.toLowerCase().includes(lugar)) &&
      (!q || p.name.toLowerCase().includes(q) || p.description.toLowerCase().includes(q)),
  );
  const page = f.page ?? 1;
  const items = resultado.slice((page - 1) * 20, page * 20).map((p) => aListing(p, false));
  return responder({ items, page, total: resultado.length });
}

export async function verPublicacion(id: number) {
  const l = buscarPublicacion(id);
  const idActual = obtenerSesion()?.profile.id;
  // Ubicación exacta: solo el dueño o quien tenga una solicitud aceptada
  const verUbicacion =
    l.ownerId === idActual ||
    reservas.some((r) => r.listingId === id && r.renterId === idActual && !['PENDING', 'REJECTED', 'CANCELLED'].includes(r.status));
  // Días ocupados, sin decir quién alquila
  const busyDates = reservas
    .filter((r) => r.listingId === id && ESTADOS_OCUPADOS.includes(r.status))
    .map((r) => ({ startDate: r.startDate, endDate: r.endDate }));
  return responder({ ...aListing(l, verUbicacion), busyDates });
}

export async function crearPublicacion(d: DatosPublicacion) {
  const u = usuarioActual();
  if (!d.name.trim() || !d.description.trim() || !d.generalLocation.trim() || !d.preciseLocation.trim()) {
    throw error(400, 'VALIDATION', 'Completa todos los campos.');
  }
  if (!Number.isInteger(d.price) || d.price <= 0) throw error(400, 'VALIDATION', 'El precio debe ser mayor a cero.');
  validarFotos(d.images, MIN_FOTOS_PUBLICACION);
  if (!dentroDelLimite(activasDe(u.id), limiteDe(u))) {
    throw error(409, 'PLAN_LIMIT', 'Alcanzaste el límite de publicaciones activas de tu plan.');
  }
  const nueva: ListingMock = {
    id: siguienteId++, ownerId: u.id, name: d.name.trim(), description: d.description.trim(), price: d.price,
    categoryId: d.categoryId, status: 'ACTIVE', generalLocation: d.generalLocation.trim(),
    preciseLocation: d.preciseLocation.trim(), images: d.images.map((f) => f.uri),
  };
  publicaciones.push(nueva);
  return responder(aListing(nueva, true));
}

function publicacionPropia(id: number) {
  const u = usuarioActual();
  const l = buscarPublicacion(id);
  if (l.ownerId !== u.id) throw error(403, 'FORBIDDEN', 'Esta publicación no es tuya.');
  return { u, l };
}

export async function pausarPublicacion(id: number) {
  const { l } = publicacionPropia(id);
  l.status = 'PAUSED';
  return responder(aListing(l, true));
}

export async function activarPublicacion(id: number) {
  const { u, l } = publicacionPropia(id);
  if (l.status !== 'ACTIVE' && !dentroDelLimite(activasDe(u.id), limiteDe(u))) {
    throw error(409, 'PLAN_LIMIT', 'Alcanzaste el límite de publicaciones activas de tu plan.');
  }
  l.status = 'ACTIVE';
  return responder(aListing(l, true));
}

export async function eliminarPublicacion(id: number) {
  publicacionPropia(id);
  const enCurso = reservas.some(
    (r) => r.listingId === id && ['ACCEPTED', 'PAID', 'DELIVERED'].includes(estadoPorFechas(r.status, r.startDate, r.endDate)),
  );
  if (enCurso) throw error(409, 'ACTIVE_RENTAL', 'No puedes eliminarla: tiene un alquiler en curso.');
  publicaciones = publicaciones.filter((p) => p.id !== id);
  return responder(undefined);
}

export async function solicitarAlquiler(id: number, startDate: string, endDate: string) {
  const u = usuarioActual();
  const l = buscarPublicacion(id);
  if (u.role !== 'PERSON') throw error(403, 'FORBIDDEN', 'Solo las personas pueden solicitar alquileres.');
  if (l.ownerId === u.id) throw error(403, 'FORBIDDEN', 'No puedes alquilar tu propia publicación.');
  if (l.status !== 'ACTIVE') throw error(409, 'LISTING_PAUSED', 'Esta publicación está pausada.');
  const hoy = new Date();
  hoy.setHours(0, 0, 0, 0);
  if (new Date(startDate) < hoy || new Date(endDate) < new Date(startDate)) {
    throw error(400, 'VALIDATION', 'Revisa las fechas: deben ser desde hoy y la final después de la inicial.');
  }
  const ocupada = reservas.some(
    (r) => r.listingId === id && ESTADOS_OCUPADOS.includes(r.status) &&
      seCruzan(startDate, endDate, r.startDate, r.endDate),
  );
  if (ocupada) throw error(409, 'DATES_TAKEN', 'Esas fechas ya están ocupadas.');
  const { price, policyCost, shippingCost } = calcularCostos(l.price, startDate, endDate);
  const nueva: ReservationMock = {
    id: siguienteId++, listingId: id, renterId: u.id, status: 'PENDING', startDate, endDate,
    price, policyCost, shippingCost,
  };
  reservas.push(nueva);
  return responder(aReservation(nueva));
}

// ---------- /me ----------

export async function misPublicaciones() {
  const u = usuarioActual();
  return responder(publicaciones.filter((p) => p.ownerId === u.id).map((p) => aListing(p, true)));
}

export async function misSolicitudes(tipo: 'sent' | 'received') {
  const u = usuarioActual();
  const mias = publicaciones.filter((p) => p.ownerId === u.id).map((p) => p.id);
  const lista = reservas.filter((r) => (tipo === 'sent' ? r.renterId === u.id : mias.includes(r.listingId)));
  return responder(lista.map(aReservation));
}

export async function verPlanes(): Promise<Plan[]> {
  return responder(planes);
}

function empresaActual() {
  const u = usuarioActual();
  if (u.role !== 'BUSINESS') throw error(403, 'FORBIDDEN', 'Los planes son solo para empresas.');
  return u;
}

export async function verSuscripcion(): Promise<Suscripcion> {
  const u = empresaActual();
  const plan = planes.find((p) => p.id === u.subscription) ?? planes[0];
  return responder({ plan, endDate: u.subscriptionEndDate ?? null, listingsUsed: activasDe(u.id) });
}

export async function cambiarPlan(planId: string) {
  const u = empresaActual();
  const plan = planes.find((p) => p.id === planId);
  if (!plan) throw error(404, 'NOT_FOUND', 'Ese plan no existe.');
  if (plan.listingLimit !== null && activasDe(u.id) > plan.listingLimit) {
    throw error(409, 'PLAN_LIMIT', `Pausa publicaciones antes: este plan permite ${plan.listingLimit} activas.`);
  }
  // Pago simulado del plan: siempre aprobado
  u.subscription = plan.id;
  const fin = new Date();
  fin.setMonth(fin.getMonth() + 1);
  u.subscriptionEndDate = plan.price > 0 ? fin.toISOString() : undefined;
  return responder({ plan, endDate: u.subscriptionEndDate ?? null });
}

// ---------- /reservations ----------

export async function responderSolicitud(id: number, aceptar: boolean) {
  const u = usuarioActual();
  const r = buscarReserva(id);
  if (buscarPublicacion(r.listingId).ownerId !== u.id) throw error(403, 'FORBIDDEN', 'Esta solicitud no es para ti.');
  if (r.status !== 'PENDING') throw error(409, 'INVALID_STATUS', 'Esta solicitud ya fue respondida.');
  if (aceptar) {
    const ocupada = reservas.some(
      (x) => x.id !== id && x.listingId === r.listingId && ESTADOS_OCUPADOS.includes(x.status) &&
        seCruzan(r.startDate, r.endDate, x.startDate, x.endDate),
    );
    if (ocupada) throw error(409, 'DATES_TAKEN', 'Ya aceptaste otra solicitud en esas fechas.');
  }
  r.status = aceptar ? 'ACCEPTED' : 'REJECTED';
  return responder(aReservation(r));
}

export async function pagar(id: number, resultado: 'SUCCESS' | 'FAIL') {
  const u = usuarioActual();
  const r = buscarReserva(id);
  if (r.renterId !== u.id) throw error(403, 'FORBIDDEN', 'Esta solicitud no es tuya.');
  if (r.status === 'PAID') return responder(aReservation(r)); // pagar dos veces no cobra doble
  if (r.status !== 'ACCEPTED') throw error(409, 'INVALID_STATUS', 'Solo puedes pagar una solicitud aceptada.');
  if (resultado === 'FAIL') {
    await responder(null);
    throw error(402, 'PAYMENT_FAILED', 'El pago no se aprobó. No se hizo ningún cobro; intenta de nuevo.');
  }
  r.status = 'PAID';
  r.paymentRef = 'SIM-' + String(r.id).padStart(4, '0');
  return responder(aReservation(r));
}

export async function reportar(id: number, type: TipoReporte, description: string, fotos: Foto[]) {
  const u = usuarioActual();
  const r = buscarReserva(id);
  if (buscarPublicacion(r.listingId).ownerId !== u.id) throw error(403, 'FORBIDDEN', 'Solo quien ofrece puede reportar.');
  const estado = estadoPorFechas(r.status, r.startDate, r.endDate);
  if (estado !== 'RETURNED') throw error(409, 'INVALID_STATUS', 'Puedes reportar cuando termine el alquiler.');
  if (!description.trim()) throw error(400, 'VALIDATION', 'Cuéntanos qué pasó.');
  validarFotos(fotos, 0);
  const nuevo: Report = {
    id: siguienteId++, reservationId: id, type, description: description.trim(), status: 'OPEN',
    createdAt: new Date().toISOString(), images: fotos.map((f) => f.uri),
  };
  reportes.push(nuevo);
  return responder(nuevo);
}
