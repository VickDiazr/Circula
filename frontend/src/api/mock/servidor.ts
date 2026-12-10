// Backend de ejemplo en memoria: una función por ruta del contrato de API v2.
// Responde con los mismos objetos y errores que el backend real. Se reinicia al recargar la app.
import { MAX_FOTOS, MIN_FOTOS_PUBLICACION } from '../config';
import { crearError } from '../errores';
import { obtenerSesion } from '../sesion';
import {
  DatosPerfil, DatosPublicacion, DatosRegistro, FiltrosBusqueda, Foto, ListingCard, ListingDetail, MetodoEntrega, MiListing,
  Pagina, Pago, Profile, Report, Reservation, ResultadoSimulado, Sesion, Suscripcion, TipoReporte,
} from '../tipos';
import {
  categorias, CODIGO_VERIFICACION, LIMITE_PERSONA, ListingMock, montosDe, planes, publicacionesIniciales,
  ReservationMock, reservasIniciales, UsuarioMock, usuariosIniciales, zonas,
} from './datos';
import {
  calcularComision, dentroDelLimite, ESTADOS_OCUPADOS, estadoPorTiempo, PLAZOS, seCruzan, yaPaso,
} from './reglas';

// Opciones para probar pantallas: demora de red y forzar un error
export const configMock = { demora: 400, forzarError: false };

type ReporteMock = Report & { reservationId: number };
type PagoMock = Pago & { clave: string; cuerpo: string };

let usuarios: UsuarioMock[] = [];
let publicaciones: ListingMock[] = [];
let reservas: ReservationMock[] = [];
let reportes: ReporteMock[] = [];
let pagos: PagoMock[] = [];
let intentosCodigo: Record<string, number> = {};
let siguienteId = 100;

export function reiniciarMock() {
  usuarios = usuariosIniciales();
  publicaciones = publicacionesIniciales();
  reservas = reservasIniciales();
  reportes = [];
  pagos = [];
  intentosCodigo = {};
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
const sinTildes = (t: string) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const ahora = () => new Date().toISOString();
const LOGIN_INTENTOS = 3;
const LOGIN_BLOQUEO = 15 * 60 * 1000;
const CODIGO_INTENTOS = 5;

function usuarioActual() {
  const id = obtenerSesion()?.profile.id;
  const usuario = usuarios.find((u) => u.id === id);
  if (!usuario) throw error(401, 'UNAUTHORIZED', 'Tu sesión terminó. Ingresa de nuevo.');
  return usuario;
}

function aPerfil(u: UsuarioMock): Profile {
  const plan = planes.find((p) => p.id === u.planId);
  return {
    id: u.id, role: u.role, name: u.name, lastName: u.lastName, email: u.email, emailVerified: u.emailVerified,
    avatarUrl: null,
    plan: plan ? { code: plan.code, name: plan.name, maxActiveListings: plan.maxActiveListings, expiresAt: u.planExpiresAt } : null,
  };
}

const nombreCompleto = (u?: UsuarioMock) => (u ? [u.name, u.lastName].filter(Boolean).join(' ') : 'Cuenta eliminada');

function aDueno(idDueno: number) {
  const d = usuarios.find((u) => u.id === idDueno);
  return { id: idDueno, name: d?.name ?? 'Cuenta eliminada', type: d?.role ?? 'PERSON' } as const;
}

function aTarjeta(l: ListingMock): ListingCard {
  const zona = zonas.find((z) => z.id === l.zoneId) ?? zonas[0];
  return {
    id: l.id, title: l.title, pricePerDay: l.pricePerDay,
    category: categorias.find((c) => c.id === l.categoryId) ?? categorias[0],
    zone: { id: zona.id, name: zona.name },
    coverImageUrl: l.images[0] ?? null,
    owner: aDueno(l.ownerId),
  };
}

// Días ocupados, sin decir quién alquila
function diasOcupados(idPublicacion: number) {
  return reservas
    .filter((r) => r.listingId === idPublicacion && ESTADOS_OCUPADOS.includes(estadoDe(r)))
    .map((r) => ({ startDate: r.startDate, endDate: r.endDate }));
}

function aDetalle(l: ListingMock, esDueno: boolean): ListingDetail {
  return {
    ...aTarjeta(l), description: l.description, status: l.status === 'PAUSED' ? 'PAUSED' : 'ACTIVE',
    images: l.images, busyDates: diasOcupados(l.id), pickupAddress: esDueno ? l.pickupAddress : undefined,
  };
}

const reporteAbierto = (idReserva: number) => reportes.some((x) => x.reservationId === idReserva && x.status === 'OPEN');

// Estado con lo que el servidor cambia solo (vencer y cerrar); se guarda para que no cambie de nuevo
function estadoDe(r: ReservationMock) {
  const nuevo = estadoPorTiempo(r, reporteAbierto(r.id));
  if (nuevo !== r.status) {
    r.status = nuevo;
    r.expiresAt = null;
    r.updatedAt = ahora();
  }
  return r.status;
}

function aReserva(r: ReservationMock, quienMira: number): Reservation {
  const l = publicaciones.find((p) => p.id === r.listingId);
  const owner = aDueno(l?.ownerId ?? 0);
  const amounts = montosDe(r);
  const status = estadoDe(r);
  const esDueno = owner.id === quienMira;
  const base: Reservation = {
    id: r.id, status, startDate: r.startDate, endDate: r.endDate, deliveryMethod: r.deliveryMethod,
    listing: { id: r.listingId, title: l?.title ?? 'Publicación eliminada', coverImageUrl: l?.images[0] ?? null },
    renter: { id: r.renterId, name: nombreCompleto(usuarios.find((u) => u.id === r.renterId)) },
    owner, amounts,
    expiresAt: r.expiresAt, deliveredAt: r.deliveredAt, returnedAt: r.returnedAt,
    createdAt: r.createdAt, updatedAt: r.updatedAt,
  };
  if (esDueno) {
    const commissionAmount = calcularComision(amounts.rentalAmount, owner.type === 'BUSINESS');
    return { ...base, commissionAmount, payoutAmount: amounts.rentalAmount - commissionAmount };
  }
  // La dirección de recogida solo después de pagar (RNF 20)
  const conDireccion = ['PAID', 'DELIVERED', 'RETURNED', 'COMPLETED'].includes(status);
  return { ...base, pickupAddress: conDireccion ? l?.pickupAddress : undefined };
}

function buscarPublicacion(id: number, incluirEliminadas = false) {
  const l = publicaciones.find((p) => p.id === id && (incluirEliminadas || p.status !== 'DELETED'));
  if (!l) throw error(404, 'NOT_FOUND', 'Esta publicación ya no existe.');
  return l;
}

function buscarReserva(id: number) {
  const r = reservas.find((x) => x.id === id);
  if (!r) throw error(404, 'NOT_FOUND', 'Esta solicitud ya no existe.');
  return r;
}

// Reserva en la que el usuario actual es parte (quien alquila o el dueño)
function reservaDeParte(id: number) {
  const u = usuarioActual();
  const r = buscarReserva(id);
  const idDueno = buscarPublicacion(r.listingId, true).ownerId;
  if (r.renterId !== u.id && idDueno !== u.id) throw error(403, 'FORBIDDEN', 'Esta solicitud no es tuya.');
  return { u, r, esDueno: idDueno === u.id };
}

function limiteDe(u: UsuarioMock) {
  if (u.role === 'PERSON') return LIMITE_PERSONA;
  return planes.find((p) => p.id === u.planId)?.maxActiveListings ?? 1;
}

const activasDe = (idDueno: number) =>
  publicaciones.filter((p) => p.ownerId === idDueno && p.status === 'ACTIVE').length;

const enCurso = (r: ReservationMock) => ['ACCEPTED', 'PAYMENT_PENDING', 'PAID', 'DELIVERED'].includes(estadoDe(r));

function validarFotos(fotos: Foto[], minimo: number) {
  if (fotos.length < minimo) throw error(400, 'VALIDATION', 'Agrega al menos una foto.');
  if (fotos.length > MAX_FOTOS) throw error(400, 'VALIDATION', `Puedes subir máximo ${MAX_FOTOS} fotos.`);
  if (fotos.some((f) => f.tipo !== 'image/jpeg' && f.tipo !== 'image/png')) {
    throw error(400, 'VALIDATION', 'Las fotos deben ser JPEG o PNG.');
  }
}

function cambiarEstado(r: ReservationMock, status: ReservationMock['status'], expiresAt: string | null = null) {
  r.status = status;
  r.expiresAt = expiresAt;
  r.updatedAt = ahora();
}

const sesionDe = (u: UsuarioMock): Sesion => ({
  accessToken: 'mock-access-' + u.id, refreshToken: 'mock-refresh-' + u.id, profile: aPerfil(u),
});

// ---------- /auth y /me ----------

export async function registrar(d: DatosRegistro) {
  const email = d.email.trim().toLowerCase();
  if (!d.acceptsPolicy || !d.isAdult) throw error(400, 'VALIDATION', 'Debes ser mayor de edad y aceptar la política de datos.');
  if (d.accountType === 'PERSON' && !d.lastName?.trim()) throw error(400, 'VALIDATION', 'Escribe tu apellido.');
  if (usuarios.some((u) => u.email === email)) throw error(409, 'EMAIL_TAKEN', 'Ya existe una cuenta con ese correo.');
  const nuevo: UsuarioMock = {
    id: siguienteId++, name: d.name.trim(), lastName: d.accountType === 'PERSON' ? d.lastName!.trim() : null, email,
    password: d.password, role: d.accountType, emailVerified: false,
    planId: d.accountType === 'BUSINESS' ? 1 : null, planExpiresAt: null, intentosFallidos: 0, bloqueadoHasta: 0,
  };
  usuarios.push(nuevo);
  return responder({ id: nuevo.id, email, status: 'PENDING_VERIFICATION' });
}

export async function verificarCorreo(email: string, code: string) {
  const u = usuarios.find((x) => x.email === email.trim().toLowerCase());
  const usados = intentosCodigo[email] ?? 0;
  if (!u || usados >= CODIGO_INTENTOS) {
    throw error(400, 'CODE_EXPIRED', 'El código venció o se acabaron los intentos. Pide uno nuevo.');
  }
  if (code !== CODIGO_VERIFICACION) {
    intentosCodigo[email] = usados + 1;
    throw error(400, 'INVALID_CODE', 'El código no es correcto.', { attemptsLeft: CODIGO_INTENTOS - usados - 1 });
  }
  u.emailVerified = true;
  delete intentosCodigo[email];
  return responder(sesionDe(u));
}

export async function reenviarCodigo(email: string) {
  // Siempre responde igual, exista o no la cuenta (no revela qué correos están registrados)
  delete intentosCodigo[email];
  return responder(undefined);
}

export async function ingresar(email: string, password: string): Promise<Sesion> {
  const u = usuarios.find((x) => x.email === email.trim().toLowerCase());
  if (u && u.bloqueadoHasta > Date.now()) {
    const retryAfter = Math.ceil((u.bloqueadoHasta - Date.now()) / 1000);
    throw error(429, 'ACCOUNT_LOCKED', 'Tu cuenta está bloqueada por intentos fallidos.', { retryAfter });
  }
  if (!u || u.password !== password) {
    if (!u) throw error(401, 'INVALID_CREDENTIALS', 'Correo o contraseña incorrectos.', {});
    u.intentosFallidos += 1;
    if (u.intentosFallidos >= LOGIN_INTENTOS) {
      u.intentosFallidos = 0;
      u.bloqueadoHasta = Date.now() + LOGIN_BLOQUEO;
      throw error(429, 'ACCOUNT_LOCKED', 'Tu cuenta está bloqueada por intentos fallidos.', { retryAfter: LOGIN_BLOQUEO / 1000 });
    }
    throw error(401, 'INVALID_CREDENTIALS', 'Correo o contraseña incorrectos.', { attemptsLeft: LOGIN_INTENTOS - u.intentosFallidos });
  }
  if (!u.emailVerified) throw error(403, 'EMAIL_NOT_VERIFIED', 'Confirma tu correo antes de ingresar.');
  u.intentosFallidos = 0;
  return responder(sesionDe(u));
}

export async function miPerfil() {
  return responder(aPerfil(usuarioActual()));
}

export async function corregirPerfil(d: DatosPerfil) {
  const u = usuarioActual();
  const campos: Record<string, string[]> = {};
  const largo = (t: string) => t.trim().length >= 1 && t.trim().length <= 100;
  if (d.name === undefined && d.lastName === undefined) throw error(400, 'VALIDATION', 'Envía al menos el nombre o el apellido.');
  if (d.name !== undefined && !largo(d.name)) campos.name = ['El nombre debe tener entre 1 y 100 caracteres.'];
  if (d.lastName !== undefined) {
    if (u.role === 'BUSINESS') campos.lastName = ['Una empresa no tiene apellido.'];
    else if (!largo(d.lastName)) campos.lastName = ['El apellido debe tener entre 1 y 100 caracteres.'];
  }
  if (Object.keys(campos).length) throw error(400, 'VALIDATION', 'Revisa los datos.', { fields: campos });
  if (d.name !== undefined) u.name = d.name.trim();
  if (d.lastName !== undefined) u.lastName = d.lastName.trim();
  return responder(aPerfil(u));
}

export async function eliminarCuenta(password: string) {
  const u = usuarioActual();
  if (u.password !== password) throw error(400, 'INVALID_PASSWORD', 'La contraseña no es correcta.');
  const mias = publicaciones.filter((p) => p.ownerId === u.id).map((p) => p.id);
  if (reservas.some((r) => (r.renterId === u.id || mias.includes(r.listingId)) && enCurso(r))) {
    throw error(409, 'ACTIVE_RENTAL', 'No puedes eliminar tu cuenta mientras tengas un alquiler en curso.');
  }
  // Se anonimiza: las reservas y pagos se conservan sin datos personales
  usuarios = usuarios.filter((x) => x.id !== u.id);
  publicaciones.forEach((p) => {
    if (p.ownerId === u.id) p.status = 'DELETED';
  });
  return responder(undefined);
}

// ---------- catálogos ----------

export async function verCategorias() {
  return responder(categorias);
}

export async function verZonas() {
  return responder(zonas);
}

export async function verPlanes() {
  return responder(planes);
}

// ---------- /listings ----------

export async function buscarPublicaciones(f: FiltrosBusqueda): Promise<Pagina<ListingCard>> {
  const palabras = f.q ? sinTildes(f.q).split(/\s+/).filter(Boolean) : [];
  const resultado = publicaciones.filter(
    (p) =>
      p.status === 'ACTIVE' &&
      (!f.categoryId || p.categoryId === f.categoryId) &&
      (!f.zoneId || p.zoneId === f.zoneId) &&
      palabras.every((w) => sinTildes(p.title).includes(w)),
  );
  const page = f.page ?? 1;
  const pageSize = Math.min(f.pageSize ?? 20, 50);
  const items = resultado.slice((page - 1) * pageSize, page * pageSize).map(aTarjeta);
  return responder({ items, page, pageSize, total: resultado.length });
}

export async function verPublicacion(id: number) {
  const idActual = obtenerSesion()?.profile.id;
  const l = buscarPublicacion(id);
  return responder(aDetalle(l, l.ownerId === idActual));
}

export async function crearPublicacion(d: DatosPublicacion) {
  const u = usuarioActual();
  if (!d.title.trim() || !d.description.trim() || !d.pickupAddress.trim() || !d.zoneId || !d.categoryId) {
    throw error(400, 'VALIDATION', 'Completa todos los campos.');
  }
  if (!Number.isInteger(d.pricePerDay) || d.pricePerDay <= 0) throw error(400, 'VALIDATION', 'El precio debe ser mayor a cero.');
  validarFotos(d.images, MIN_FOTOS_PUBLICACION);
  if (!dentroDelLimite(activasDe(u.id), limiteDe(u))) {
    throw error(409, 'PLAN_LIMIT', 'Alcanzaste el límite de publicaciones activas de tu plan.');
  }
  const nueva: ListingMock = {
    id: siguienteId++, ownerId: u.id, title: d.title.trim(), description: d.description.trim(),
    pricePerDay: d.pricePerDay, categoryId: d.categoryId, zoneId: d.zoneId, status: 'ACTIVE',
    pickupAddress: d.pickupAddress.trim(), images: d.images.map((f) => f.uri), createdAt: ahora(),
  };
  publicaciones.push(nueva);
  return responder(aDetalle(nueva, true));
}

function publicacionPropia(id: number) {
  const u = usuarioActual();
  const l = buscarPublicacion(id);
  if (l.ownerId !== u.id) throw error(403, 'FORBIDDEN', 'Esta publicación no es tuya.');
  return { u, l };
}

export async function pausarPublicacion(id: number) {
  const { l } = publicacionPropia(id);
  if (l.status !== 'ACTIVE') throw error(409, 'INVALID_STATUS', 'Esta publicación ya está pausada.');
  l.status = 'PAUSED';
  return responder(aDetalle(l, true));
}

export async function activarPublicacion(id: number) {
  const { u, l } = publicacionPropia(id);
  if (l.status !== 'PAUSED') throw error(409, 'INVALID_STATUS', 'Esta publicación ya está activa.');
  if (!dentroDelLimite(activasDe(u.id), limiteDe(u))) {
    throw error(409, 'PLAN_LIMIT', 'Alcanzaste el límite de publicaciones activas de tu plan.');
  }
  l.status = 'ACTIVE';
  return responder(aDetalle(l, true));
}

export async function eliminarPublicacion(id: number) {
  const { l } = publicacionPropia(id);
  const suyas = reservas.filter((r) => r.listingId === id);
  if (suyas.some(enCurso)) throw error(409, 'ACTIVE_RENTAL', 'No puedes eliminarla: tiene un alquiler en curso.');
  // Borrado lógico; las solicitudes pendientes se rechazan
  l.status = 'DELETED';
  suyas.filter((r) => estadoDe(r) === 'PENDING').forEach((r) => cambiarEstado(r, 'REJECTED'));
  return responder(undefined);
}

export async function misPublicaciones(): Promise<MiListing[]> {
  const u = usuarioActual();
  const mias = publicaciones.filter((p) => p.ownerId === u.id && p.status !== 'DELETED');
  return responder(
    mias.map((p) => ({
      id: p.id, title: p.title, pricePerDay: p.pricePerDay, status: p.status === 'PAUSED' ? 'PAUSED' : 'ACTIVE',
      coverImageUrl: p.images[0] ?? null, createdAt: p.createdAt,
    })),
  );
}

// ---------- /reservations ----------

export async function solicitarAlquiler(d: { listingId: number; startDate: string; endDate: string; deliveryMethod: MetodoEntrega }) {
  const u = usuarioActual();
  const l = buscarPublicacion(d.listingId);
  if (u.role !== 'PERSON') throw error(403, 'FORBIDDEN', 'Solo las personas pueden solicitar alquileres.');
  if (l.ownerId === u.id) throw error(403, 'FORBIDDEN', 'No puedes alquilar tu propia publicación.');
  if (l.status !== 'ACTIVE') throw error(409, 'LISTING_PAUSED', 'Esta publicación está pausada.');
  if (yaPaso(d.startDate) || d.endDate < d.startDate) {
    throw error(400, 'VALIDATION', 'Revisa las fechas: deben ser desde hoy y la final después de la inicial.');
  }
  const ocupada = reservas.some(
    (r) => r.listingId === l.id && ESTADOS_OCUPADOS.includes(estadoDe(r)) && seCruzan(d.startDate, d.endDate, r.startDate, r.endDate),
  );
  if (ocupada) throw error(409, 'DATES_TAKEN', 'Las fechas elegidas ya están reservadas.');
  const nueva: ReservationMock = {
    id: siguienteId++, listingId: l.id, renterId: u.id, status: 'PENDING', startDate: d.startDate, endDate: d.endDate,
    deliveryMethod: d.deliveryMethod, pricePerDay: l.pricePerDay,
    expiresAt: new Date(Date.now() + PLAZOS.responder).toISOString(), deliveredAt: null, returnedAt: null,
    createdAt: ahora(), updatedAt: ahora(),
  };
  reservas.push(nueva);
  return responder(aReserva(nueva, u.id));
}

export async function misSolicitudes(lado: 'renter' | 'owner') {
  const u = usuarioActual();
  const mias = publicaciones.filter((p) => p.ownerId === u.id).map((p) => p.id);
  const lista = reservas.filter((r) => (lado === 'renter' ? r.renterId === u.id : mias.includes(r.listingId)));
  return responder(lista.map((r) => aReserva(r, u.id)));
}

export async function verSolicitud(id: number) {
  const { u, r } = reservaDeParte(id);
  return responder(aReserva(r, u.id));
}

export async function responderSolicitud(id: number, decision: 'ACCEPT' | 'REJECT') {
  const { u, r, esDueno } = reservaDeParte(id);
  if (!esDueno) throw error(403, 'FORBIDDEN', 'Esta solicitud no es para ti.');
  if (estadoDe(r) !== 'PENDING') throw error(409, 'INVALID_STATUS', 'Esta solicitud ya no está pendiente.');
  if (decision === 'ACCEPT') {
    const ocupada = reservas.some(
      (x) => x.id !== id && x.listingId === r.listingId && ESTADOS_OCUPADOS.includes(estadoDe(x)) &&
        seCruzan(r.startDate, r.endDate, x.startDate, x.endDate),
    );
    if (ocupada) throw error(409, 'DATES_TAKEN', 'Ya aceptaste otra solicitud en esas fechas.');
    cambiarEstado(r, 'ACCEPTED', new Date(Date.now() + PLAZOS.pagar).toISOString());
  } else {
    cambiarEstado(r, 'REJECTED');
  }
  return responder(aReserva(r, u.id));
}

// Pago simulado con Idempotency-Key: repetir la misma clave devuelve el mismo resultado sin cobrar otra vez
function cobrar(clave: string, cuerpo: string, monto: number, resultado: ResultadoSimulado) {
  const previo = pagos.find((p) => p.clave === clave);
  if (previo) {
    if (previo.cuerpo !== cuerpo) throw error(422, 'IDEMPOTENCY_CONFLICT', 'Este intento de pago ya se usó con otros datos.');
    return previo;
  }
  const estado = resultado === 'APPROVE' ? 'APPROVED' : resultado === 'TIMEOUT' ? 'PENDING' : 'DECLINED';
  const pago: PagoMock = { id: siguienteId++, status: estado, amount: monto, clave, cuerpo };
  pagos.push(pago);
  return pago;
}

const sinClave = ({ id, status, amount }: PagoMock): Pago => ({ id, status, amount });

export async function pagar(id: number, resultado: ResultadoSimulado, clave: string) {
  const { u, r, esDueno } = reservaDeParte(id);
  if (esDueno) throw error(403, 'FORBIDDEN', 'Solo quien alquila puede pagar.');
  const estado = estadoDe(r);
  if (estado !== 'ACCEPTED' && estado !== 'PAYMENT_PENDING') {
    throw error(409, 'INVALID_STATUS', 'Esta solicitud ya no se puede pagar.');
  }
  const pago = cobrar(clave, `${id}:${resultado}`, montosDe(r).totalAmount, resultado);
  if (pago.status === 'DECLINED') {
    await responder(null);
    if (estado === 'PAYMENT_PENDING') cambiarEstado(r, 'ACCEPTED', new Date(Date.now() + PLAZOS.pagar).toISOString());
    throw error(402, 'PAYMENT_FAILED', 'El pago fue rechazado. No se hizo ningún cobro; intenta de nuevo.');
  }
  if (pago.status === 'PENDING') cambiarEstado(r, 'PAYMENT_PENDING');
  else cambiarEstado(r, 'PAID');
  return responder({ payment: sinClave(pago), reservation: aReserva(r, u.id) });
}

export async function cancelarSolicitud(id: number) {
  const { u, r, esDueno } = reservaDeParte(id);
  if (esDueno) throw error(403, 'FORBIDDEN', 'Solo quien pidió el alquiler puede cancelarlo.');
  if (!['PENDING', 'ACCEPTED'].includes(estadoDe(r))) {
    throw error(409, 'INVALID_STATUS', 'Solo puedes cancelar antes de pagar.');
  }
  cambiarEstado(r, 'CANCELLED');
  return responder(aReserva(r, u.id));
}

export async function confirmarEntrega(id: number) {
  const { u, r, esDueno } = reservaDeParte(id);
  if (esDueno) throw error(403, 'FORBIDDEN', 'La entrega la confirma quien recibe el objeto.');
  if (estadoDe(r) !== 'PAID') throw error(409, 'INVALID_STATUS', 'Solo puedes confirmar la entrega de un alquiler pagado.');
  cambiarEstado(r, 'DELIVERED');
  r.deliveredAt = ahora();
  return responder(aReserva(r, u.id));
}

export async function confirmarDevolucion(id: number) {
  const { u, r, esDueno } = reservaDeParte(id);
  if (!esDueno) throw error(403, 'FORBIDDEN', 'La devolución la confirma el dueño.');
  if (estadoDe(r) !== 'DELIVERED') throw error(409, 'INVALID_STATUS', 'Solo puedes confirmar la devolución de un objeto entregado.');
  cambiarEstado(r, 'RETURNED');
  r.returnedAt = ahora();
  return responder(aReserva(r, u.id));
}

export async function reportar(id: number, type: TipoReporte, description: string, fotos: Foto[]) {
  const { r, esDueno } = reservaDeParte(id);
  if (!esDueno) throw error(403, 'FORBIDDEN', 'Este reporte lo hace el dueño del objeto.');
  const estado = estadoDe(r);
  const puede = type === 'DAMAGE'
    ? estado === 'RETURNED'
    : (estado === 'PAID' || estado === 'DELIVERED') && yaPaso(r.endDate);
  if (!puede) {
    throw error(409, 'INVALID_STATUS', type === 'DAMAGE'
      ? 'Puedes reportar daños después de confirmar la devolución.'
      : 'Puedes reportar la no devolución cuando pase la fecha de fin.');
  }
  if (reportes.some((x) => x.reservationId === id && x.type === type && x.status === 'OPEN')) {
    throw error(409, 'REPORT_EXISTS', 'Ya hay un reporte abierto de este tipo.');
  }
  if (!description.trim()) throw error(400, 'VALIDATION', 'Cuéntanos qué pasó.');
  validarFotos(fotos, 0);
  const nuevo: ReporteMock = { id: siguienteId++, type, status: 'OPEN', createdAt: ahora(), reservationId: id };
  reportes.push(nuevo);
  const { reservationId, ...reporte } = nuevo;
  return responder(reporte as Report);
}

// ---------- /me/subscription ----------

function empresaActual() {
  const u = usuarioActual();
  if (u.role !== 'BUSINESS') throw error(403, 'FORBIDDEN', 'Los planes son solo para empresas.');
  return u;
}

function suscripcionDe(u: UsuarioMock): Suscripcion {
  const plan = planes.find((p) => p.id === u.planId) ?? planes[0];
  return { plan, expiresAt: u.planExpiresAt, activeListings: activasDe(u.id) };
}

export async function verSuscripcion() {
  return responder(suscripcionDe(empresaActual()));
}

export async function cambiarPlan(planId: number, resultado: ResultadoSimulado, clave: string) {
  const u = empresaActual();
  const plan = planes.find((p) => p.id === planId);
  if (!plan) throw error(404, 'NOT_FOUND', 'Ese plan no existe.');
  if (plan.maxActiveListings !== null && activasDe(u.id) > plan.maxActiveListings) {
    throw error(409, 'PLAN_LIMIT', `Pausa publicaciones antes: este plan permite ${plan.maxActiveListings} activas.`);
  }
  // El plan gratuito no cobra
  if (plan.priceMonthly === 0) {
    u.planId = plan.id;
    u.planExpiresAt = null;
    return responder({ payment: null, subscription: suscripcionDe(u) });
  }
  const pago = cobrar(clave, `plan:${planId}:${resultado}`, plan.priceMonthly, resultado);
  if (pago.status === 'DECLINED') {
    await responder(null);
    throw error(402, 'PAYMENT_FAILED', 'El pago fue rechazado. Tu plan no cambió; intenta de nuevo.');
  }
  // Si la pasarela no respondió, el plan no cambia hasta que llegue el resultado
  if (pago.status === 'APPROVED') {
    u.planId = plan.id;
    u.planExpiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString();
  }
  return responder({ payment: sinClave(pago), subscription: suscripcionDe(u) });
}
