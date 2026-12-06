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

// Fotos guardadas en la app (ver src/fotos/ejemplos.ts)
const foto = (nombre: string) => 'ejemplo:' + nombre;

// Mismos negocios, personas y objetos del prototipo
export function usuariosIniciales(): UsuarioMock[] {
  const persona = (id: number, name: string, lastName: string, email: string): UsuarioMock => ({
    id, name, lastName, email, personalId: String(1020304050 + id), password: 'Circula123', role: 'PERSON',
    emailVerified: true,
  });
  const empresa = (id: number, name: string, email: string, plan: string): UsuarioMock => ({
    id, name, email, nit: `90012345${id}-7`, password: 'Circula123', role: 'BUSINESS', emailVerified: true,
    subscription: plan, subscriptionEndDate: plan === 'gratuito' ? undefined : enDias(20),
  });
  return [
    persona(1, 'Valentina', 'Ríos', 'persona@circula.co'),
    empresa(2, 'Alquileres El Roble', 'empresa@circula.co', 'inicial'),
    persona(3, 'Camila', 'Torres', 'camila@circula.co'),
    empresa(4, 'Estudio Lumen', 'lumen@circula.co', 'gratuito'),
    empresa(5, 'Montaña Viva', 'montana@circula.co', 'gratuito'),
    persona(6, 'Andrés', 'Mejía', 'andres@circula.co'),
    persona(7, 'Laura', 'Pérez', 'laura@circula.co'),
    persona(8, 'Camilo', 'Rueda', 'camilo@circula.co'),
  ];
}

export function publicacionesIniciales(): ListingMock[] {
  const p = (id: number, ownerId: number, name: string, description: string, price: number, categoryId: number,
    generalLocation: string, preciseLocation: string, fotos: string[]): ListingMock => ({
    id, ownerId, name, description, price, categoryId, status: 'ACTIVE', generalLocation, preciseLocation,
    images: fotos.map(foto),
  });
  return [
    p(1, 2, 'Mezcladora de concreto', 'Mezcladora eléctrica de 150 litros. Sirve para obras pequeñas y remodelaciones.',
      150000, 1, 'Barrio Los Almendros', 'Carrera 17 # 39-10', ['mezcladora']),
    p(2, 2, 'Mesas y sillas para 40 personas', 'Incluye 10 mesas y 40 sillas plegables.',
      120000, 2, 'Barrio La Esperanza', 'Calle 45 # 22-08', ['mesas-sillas']),
    p(3, 4, 'Kit de luces para fotografía', 'Luz LED con softbox, trípode y control de intensidad.',
      45000, 2, 'Barrio San Rafael', 'Calle 63 # 11-40', ['kit-luces']),
    p(4, 5, 'Carpa de camping para 4 personas', 'Carpa impermeable y fácil de armar. Incluye estacas y bolsa.',
      35000, 3, 'Barrio El Mirador', 'Carrera 7 # 120-15', ['carpa']),
    p(5, 6, 'Taladro percutor', 'Taladro inalámbrico con dos baterías, cargador y maletín.',
      15000, 1, 'Barrio Los Pinos', 'Calle 57 # 9-20', ['taladro']),
    p(6, 7, 'Coche de bebé plegable', 'Coche liviano que se pliega con una mano. Con capota y canasta.',
      12000, 4, 'Barrio La Floresta', 'Carrera 68 # 95-30', ['coche-bebe']),
    p(7, 8, 'Bicicleta de ruta talla M', 'Bicicleta de ruta en carbono, talla M. Casco incluido.',
      25000, 3, 'Barrio Santa Lucía', 'Calle 140 # 12-30', ['bicicleta']),
    p(8, 1, 'Proyector portátil', 'Proyector con cable HDMI y bolsa de transporte.',
      30000, 4, 'Barrio Los Pinos', 'Carrera 91 # 145-20', ['proyector']),
  ];
}

export function reservasIniciales(): ReservationMock[] {
  // Precio por día × días (contando el primero y el último), póliza del 10 % y sin envío
  const r = (id: number, listingId: number, renterId: number, status: ReservationMock['status'],
    desde: number, hasta: number, precioDia: number, paymentRef?: string): ReservationMock => {
    const price = precioDia * (hasta - desde + 1);
    return { id, listingId, renterId, status, startDate: enDias(desde), endDate: enDias(hasta), price,
      shippingCost: 0, policyCost: price * 0.1, paymentRef };
  };
  return [
    // Valentina pide la mezcladora: El Roble debe responder
    r(1, 1, 1, 'PENDING', 3, 4, 150000),
    // Valentina: le aceptaron la bicicleta y falta pagar
    r(2, 7, 1, 'ACCEPTED', 6, 7, 25000),
    // Camila alquiló las mesas y ya terminó: El Roble puede reportar
    r(3, 2, 3, 'PAID', -6, -4, 120000, 'SIM-0003'),
    // Camila pide el proyector de Valentina
    r(4, 8, 3, 'PENDING', 2, 3, 30000),
    // Valentina tiene el taladro en este momento
    r(5, 5, 1, 'PAID', -1, 1, 15000, 'SIM-0005'),
    // Valentina ya devolvió el kit de luces
    r(6, 3, 1, 'PAID', -12, -11, 45000, 'SIM-0006'),
    // Andrés ya tiene la carpa en unos días: salen ocupados en el calendario
    r(7, 4, 6, 'PAID', 9, 11, 35000, 'SIM-0007'),
  ];
}
