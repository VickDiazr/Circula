// Datos de ejemplo iniciales (siguen el contrato v2 y el esquema del back).
// Contraseña de todas las cuentas de ejemplo: Circula123
import { claveDia } from '@/utilidades/fechas';
import { Category, EstadoReservation, MetodoEntrega, Plan, Zone } from '../tipos';
import { calcularMontos, PLAZOS } from './reglas';

export const CODIGO_VERIFICACION = '123456';

// Categorías y zonas: las mismas del seed del back (las 20 localidades de Bogotá, mismo id)
export const categorias: Category[] = [
  { id: 1, name: 'Herramientas' },
  { id: 2, name: 'Eventos' },
  { id: 3, name: 'Deporte y aire libre' },
  { id: 4, name: 'Hogar y estudio' },
];

export const zonas: Zone[] = [
  { id: 1, name: 'Usaquén', city: 'Bogotá' },
  { id: 2, name: 'Chapinero', city: 'Bogotá' },
  { id: 3, name: 'Santa Fe', city: 'Bogotá' },
  { id: 4, name: 'San Cristóbal', city: 'Bogotá' },
  { id: 5, name: 'Usme', city: 'Bogotá' },
  { id: 6, name: 'Tunjuelito', city: 'Bogotá' },
  { id: 7, name: 'Bosa', city: 'Bogotá' },
  { id: 8, name: 'Kennedy', city: 'Bogotá' },
  { id: 9, name: 'Fontibón', city: 'Bogotá' },
  { id: 10, name: 'Engativá', city: 'Bogotá' },
  { id: 11, name: 'Suba', city: 'Bogotá' },
  { id: 12, name: 'Barrios Unidos', city: 'Bogotá' },
  { id: 13, name: 'Teusaquillo', city: 'Bogotá' },
  { id: 14, name: 'Los Mártires', city: 'Bogotá' },
  { id: 15, name: 'Antonio Nariño', city: 'Bogotá' },
  { id: 16, name: 'Puente Aranda', city: 'Bogotá' },
  { id: 17, name: 'La Candelaria', city: 'Bogotá' },
  { id: 18, name: 'Rafael Uribe Uribe', city: 'Bogotá' },
  { id: 19, name: 'Ciudad Bolívar', city: 'Bogotá' },
  { id: 20, name: 'Sumapaz', city: 'Bogotá' },
];

// Cupos del prototipo del Hito 2 (Gratuito 1, Inicial 5, Avanzado sin límite). Precios de ejemplo: por definir.
export const planes: Plan[] = [
  { id: 1, code: 'FREE', name: 'Gratuito', priceMonthly: 0, maxActiveListings: 1 },
  { id: 2, code: 'INICIAL', name: 'Inicial', priceMonthly: 39900, maxActiveListings: 5 },
  { id: 3, code: 'AVANZADO', name: 'Avanzado', priceMonthly: 89900, maxActiveListings: null },
];

// Una persona solo puede tener 1 publicación activa (HU 5)
export const LIMITE_PERSONA = 1;

export type UsuarioMock = {
  id: number;
  name: string;
  lastName: string | null;
  email: string;
  password: string;
  role: 'PERSON' | 'BUSINESS';
  emailVerified: boolean;
  planId: number | null; // solo empresa
  planExpiresAt: string | null;
  intentosFallidos: number;
  bloqueadoHasta: number; // ms; 0 = sin bloqueo
};

export type ListingMock = {
  id: number;
  ownerId: number;
  title: string;
  description: string;
  pricePerDay: number;
  categoryId: number;
  zoneId: number;
  status: 'ACTIVE' | 'PAUSED' | 'DELETED';
  pickupAddress: string;
  images: string[];
  createdAt: string;
};

export type ReservationMock = {
  id: number;
  listingId: number;
  renterId: number;
  status: EstadoReservation;
  startDate: string;
  endDate: string;
  deliveryMethod: MetodoEntrega;
  pricePerDay: number; // precio al momento de solicitar
  expiresAt: string | null;
  deliveredAt: string | null;
  returnedAt: string | null;
  createdAt: string;
  updatedAt: string;
};

// Día "aaaa-mm-dd" a "dias" días de hoy (negativo = pasado)
function dia(dias: number) {
  const f = new Date();
  f.setDate(f.getDate() + dias);
  return claveDia(f);
}

// Fecha con hora a "horas" de ahora
function enHoras(horas: number) {
  return new Date(Date.now() + horas * 60 * 60 * 1000).toISOString();
}

// Fotos guardadas en la app (ver src/fotos/ejemplos.ts)
const foto = (nombre: string) => 'ejemplo:' + nombre;

// Mismos negocios, personas y objetos del prototipo
export function usuariosIniciales(): UsuarioMock[] {
  const base = { password: 'Circula123', emailVerified: true, intentosFallidos: 0, bloqueadoHasta: 0 };
  const persona = (id: number, name: string, lastName: string, email: string): UsuarioMock => ({
    ...base, id, name, lastName, email, role: 'PERSON', planId: null, planExpiresAt: null,
  });
  const empresa = (id: number, name: string, email: string, planId: number): UsuarioMock => ({
    ...base, id, name, lastName: null, email, role: 'BUSINESS', planId,
    planExpiresAt: planId === 1 ? null : enHoras(20 * 24),
  });
  return [
    persona(1, 'Valentina', 'Ríos', 'persona@circula.co'),
    empresa(2, 'Alquileres El Roble', 'empresa@circula.co', 2),
    persona(3, 'Camila', 'Torres', 'camila@circula.co'),
    empresa(4, 'Estudio Lumen', 'lumen@circula.co', 1),
    empresa(5, 'Montaña Viva', 'montana@circula.co', 1),
    persona(6, 'Andrés', 'Mejía', 'andres@circula.co'),
    persona(7, 'Laura', 'Pérez', 'laura@circula.co'),
    persona(8, 'Camilo', 'Rueda', 'camilo@circula.co'),
  ];
}

export function publicacionesIniciales(): ListingMock[] {
  const p = (id: number, ownerId: number, title: string, description: string, pricePerDay: number,
    categoryId: number, zoneId: number, pickupAddress: string, fotos: string[]): ListingMock => ({
    id, ownerId, title, description, pricePerDay, categoryId, zoneId, status: 'ACTIVE', pickupAddress,
    images: fotos.map(foto), createdAt: enHoras(-30 * 24 + id),
  });
  return [
    p(1, 2, 'Mezcladora de concreto', 'Mezcladora eléctrica de 150 litros. Sirve para obras pequeñas y remodelaciones.',
      150000, 1, 13, 'Carrera 17 # 39-10', ['mezcladora']),
    p(2, 2, 'Mesas y sillas para 40 personas', 'Incluye 10 mesas y 40 sillas plegables.',
      120000, 2, 13, 'Calle 45 # 22-08', ['mesas-sillas']),
    p(3, 4, 'Kit de luces para fotografía', 'Luz LED con softbox, trípode y control de intensidad.',
      45000, 2, 2, 'Calle 63 # 11-40', ['kit-luces']),
    p(4, 5, 'Carpa de camping para 4 personas', 'Carpa impermeable y fácil de armar. Incluye estacas y bolsa.',
      35000, 3, 1, 'Carrera 7 # 120-15', ['carpa']),
    p(5, 6, 'Taladro percutor', 'Taladro inalámbrico con dos baterías, cargador y maletín.',
      15000, 1, 2, 'Calle 57 # 9-20', ['taladro']),
    p(6, 7, 'Coche de bebé plegable', 'Coche liviano que se pliega con una mano. Con capota y canasta.',
      12000, 4, 10, 'Carrera 68 # 95-30', ['coche-bebe']),
    p(7, 8, 'Bicicleta de ruta talla M', 'Bicicleta de ruta en carbono, talla M. Casco incluido.',
      25000, 3, 1, 'Calle 140 # 12-30', ['bicicleta']),
    p(8, 1, 'Proyector portátil', 'Proyector con cable HDMI y bolsa de transporte.',
      30000, 4, 11, 'Carrera 91 # 145-20', ['proyector']),
  ];
}

export function reservasIniciales(): ReservationMock[] {
  const r = (id: number, listingId: number, renterId: number, status: EstadoReservation,
    desde: number, hasta: number, pricePerDay: number, extra: Partial<ReservationMock> = {}): ReservationMock => ({
    id, listingId, renterId, status, startDate: dia(desde), endDate: dia(hasta), deliveryMethod: 'PICKUP',
    pricePerDay, expiresAt: null, deliveredAt: null, returnedAt: null,
    createdAt: enHoras(-48), updatedAt: enHoras(-24), ...extra,
  });
  const plazo = (ms: number) => enHoras(ms / (60 * 60 * 1000) - 3);
  return [
    // Valentina pide la mezcladora: El Roble debe responder
    r(1, 1, 1, 'PENDING', 3, 4, 150000, { expiresAt: plazo(PLAZOS.responder), createdAt: enHoras(-3) }),
    // Valentina: le aceptaron la bicicleta y falta pagar
    r(2, 7, 1, 'ACCEPTED', 6, 7, 25000, { expiresAt: plazo(PLAZOS.pagar) }),
    // Camila devolvió las mesas ayer: El Roble puede reportar daños
    r(3, 2, 3, 'RETURNED', -3, -1, 120000, { deliveredAt: enHoras(-72), returnedAt: enHoras(-20) }),
    // Camila pide el proyector de Valentina
    r(4, 8, 3, 'PENDING', 2, 3, 30000, { expiresAt: plazo(PLAZOS.responder), createdAt: enHoras(-3) }),
    // Valentina pagó el taladro y lo recoge hoy: debe confirmar que lo recibió
    r(5, 5, 1, 'PAID', 0, 2, 15000),
    // Valentina alquiló el kit de luces hace dos semanas
    r(6, 3, 1, 'COMPLETED', -12, -11, 45000, { deliveredAt: enHoras(-12 * 24), returnedAt: enHoras(-11 * 24) }),
    // Andrés reservó la carpa en unos días: salen ocupados en el calendario
    r(7, 4, 6, 'PAID', 9, 11, 35000),
    // Andrés tiene la mezcladora: El Roble confirma la devolución cuando se la entreguen
    r(8, 1, 6, 'DELIVERED', -2, 0, 150000, { deliveredAt: enHoras(-48) }),
  ];
}

// Montos de una reserva de ejemplo (para calcularlos en un solo lugar)
export const montosDe = (r: ReservationMock) => calcularMontos(r.pricePerDay, r.startDate, r.endDate, r.deliveryMethod);
