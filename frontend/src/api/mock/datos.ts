// Datos de ejemplo iniciales (siguen las tablas de base-datos.drawio).
// Contraseña de todas las cuentas de ejemplo: Circula123
import { Category, Plan } from '../tipos';

export const CODIGO_VERIFICACION = '123456';

// Categorías fijas (no hay ruta para listarlas; se acordó cargarlas en el seed)
export const categorias: Category[] = [
  { id: 1, name: 'Herramientas' },
  { id: 2, name: 'Eventos' },
  { id: 3, name: 'Deporte y aire libre' },
  { id: 4, name: 'Hogar y estudio' },
];

// Límites del prototipo; precios de ejemplo (pendiente confirmar con back)
export const planes: Plan[] = [
  { id: 'gratuito', name: 'Gratuito', price: 0, listingLimit: 1 },
  { id: 'inicial', name: 'Inicial', price: 39900, listingLimit: 5 },
  { id: 'avanzado', name: 'Avanzado', price: 89900, listingLimit: null },
];

// Una persona solo puede tener 1 publicación activa
export const LIMITE_PERSONA = 1;

export type UsuarioMock = {
  id: number;
  name: string;
  email: string;
  password: string;
  role: 'PERSON' | 'BUSINESS';
  emailVerified: boolean;
  lastName?: string;
  personalId?: string;
  nit?: string;
  subscription?: string;
  subscriptionEndDate?: string;
};

export type ListingMock = {
  id: number;
  ownerId: number;
  name: string;
  description: string;
  price: number;
  categoryId: number;
  status: 'ACTIVE' | 'PAUSED';
  generalLocation: string;
  preciseLocation: string;
  images: string[];
};

export type ReservationMock = {
  id: number;
  listingId: number;
  renterId: number;
  status: 'PENDING' | 'ACCEPTED' | 'REJECTED' | 'PAID' | 'DELIVERED' | 'RETURNED' | 'CANCELLED';
  startDate: string;
  endDate: string;
  price: number;
  shippingCost: number;
  policyCost: number;
  paymentRef?: string;
};

// Fecha ISO a "dias" días de hoy (negativo = pasado)
function enDias(dias: number) {
  const f = new Date();
  f.setHours(12, 0, 0, 0);
  f.setDate(f.getDate() + dias);
  return f.toISOString();
}

const foto = (nombre: string) => `https://picsum.photos/seed/circula-${nombre}/800/600`;

export function usuariosIniciales(): UsuarioMock[] {
  return [
    { id: 1, name: 'Valentina', lastName: 'Rojas', personalId: '1020304050', email: 'persona@circula.co',
      password: 'Circula123', role: 'PERSON', emailVerified: true },
    { id: 2, name: 'Alquileres El Roble', nit: '900123456-7', email: 'empresa@circula.co',
      password: 'Circula123', role: 'BUSINESS', emailVerified: true, subscription: 'inicial',
      subscriptionEndDate: enDias(20) },
    { id: 3, name: 'Camila', lastName: 'Torres', personalId: '1098765432', email: 'camila@circula.co',
      password: 'Circula123', role: 'PERSON', emailVerified: true },
  ];
}

export function publicacionesIniciales(): ListingMock[] {
  return [
    { id: 1, ownerId: 2, name: 'Taladro percutor', description: 'Taladro con maletín y tres brocas.',
      price: 25000, categoryId: 1, status: 'ACTIVE', generalLocation: 'Chapinero, Bogotá',
      preciseLocation: 'Calle 57 # 9-20', images: [foto('taladro')] },
    { id: 2, ownerId: 2, name: 'Mesas y sillas para eventos', description: 'Incluye 10 mesas y 40 sillas plásticas.',
      price: 150000, categoryId: 2, status: 'ACTIVE', generalLocation: 'Teusaquillo, Bogotá',
      preciseLocation: 'Carrera 17 # 39-10', images: [foto('mesas'), foto('sillas')] },
    { id: 3, ownerId: 2, name: 'Mezcladora de concreto', description: 'Mezcladora eléctrica de 150 litros.',
      price: 80000, categoryId: 1, status: 'PAUSED', generalLocation: 'Kennedy, Bogotá',
      preciseLocation: 'Avenida 1 de Mayo # 70-15', images: [foto('mezcladora')] },
    { id: 4, ownerId: 3, name: 'Bicicleta de ruta', description: 'Bicicleta de ruta con casco incluido.',
      price: 30000, categoryId: 3, status: 'ACTIVE', generalLocation: 'Usaquén, Bogotá',
      preciseLocation: 'Calle 140 # 12-30', images: [foto('bicicleta')] },
    { id: 5, ownerId: 1, name: 'Proyector portátil', description: 'Con cable HDMI y bolsa de transporte.',
      price: 40000, categoryId: 4, status: 'ACTIVE', generalLocation: 'Suba, Bogotá',
      preciseLocation: 'Carrera 91 # 145-20', images: [foto('proyector')] },
  ];
}

export function reservasIniciales(): ReservationMock[] {
  return [
    // Recibida por la empresa, por responder
    { id: 1, listingId: 1, renterId: 1, status: 'PENDING', startDate: enDias(3), endDate: enDias(5),
      price: 75000, shippingCost: 0, policyCost: 7500 },
    // Aceptada, falta pagar
    { id: 2, listingId: 4, renterId: 1, status: 'ACCEPTED', startDate: enDias(6), endDate: enDias(7),
      price: 60000, shippingCost: 0, policyCost: 6000 },
    // Pagada y con fechas pasadas: queda devuelta y se puede reportar
    { id: 3, listingId: 2, renterId: 3, status: 'PAID', startDate: enDias(-6), endDate: enDias(-4),
      price: 450000, shippingCost: 0, policyCost: 45000, paymentRef: 'SIM-0003' },
    // Recibida por la persona 1
    { id: 4, listingId: 5, renterId: 3, status: 'PENDING', startDate: enDias(2), endDate: enDias(3),
      price: 80000, shippingCost: 0, policyCost: 8000 },
  ];
}
