// Objetos que intercambian front y back (contrato de API v2 del back, 6 dic; camelCase)

export type Rol = 'PERSON' | 'BUSINESS';

// Plan vigente de una empresa (en el perfil)
export type PlanPerfil = { code: string; name: string; maxActiveListings: number | null; expiresAt: string | null };

export type Profile = {
  id: number;
  role: Rol;
  name: string; // nombre de la persona o del negocio
  lastName: string | null; // solo persona
  email: string;
  emailVerified: boolean;
  avatarUrl: string | null;
  plan: PlanPerfil | null; // solo empresa
};

export type DatosPerfil = { name?: string; lastName?: string };

export type Category = { id: number; name: string };
export type Zone = { id: number; name: string; city: string };

export type Dueno = { id: number; name: string; type: Rol };

export type EstadoListing = 'ACTIVE' | 'PAUSED';

// Tarjeta de Explorar (GET /listings)
export type ListingCard = {
  id: number;
  title: string;
  pricePerDay: number; // pesos por día, entero
  category: Category;
  zone: { id: number; name: string };
  coverImageUrl: string | null; // URL con firma temporal: no guardarla por mucho tiempo
  owner: Dueno;
};

// Detalle (GET /listings/{id}); pickupAddress solo llega al dueño
export type ListingDetail = ListingCard & {
  description: string;
  status: EstadoListing;
  images: string[];
  busyDates: { startDate: string; endDate: string }[];
  pickupAddress?: string;
};

// Mis publicaciones (GET /me/listings)
export type MiListing = {
  id: number;
  title: string;
  pricePerDay: number;
  status: EstadoListing;
  coverImageUrl: string | null;
  createdAt: string;
};

export type EstadoReservation =
  | 'PENDING' | 'ACCEPTED' | 'PAYMENT_PENDING' | 'PAID' | 'DELIVERED' | 'RETURNED' | 'COMPLETED'
  | 'REJECTED' | 'CANCELLED' | 'EXPIRED';

export type MetodoEntrega = 'PICKUP' | 'SHIPPING';

export type Montos = {
  pricePerDay: number;
  days: number;
  rentalAmount: number;
  serviceFee: number;
  shippingCost: number;
  policyCost: number;
  totalAmount: number;
};

export type Reservation = {
  id: number;
  status: EstadoReservation;
  startDate: string; // aaaa-mm-dd
  endDate: string;
  deliveryMethod: MetodoEntrega;
  listing: { id: number; title: string; coverImageUrl: string | null };
  renter: { id: number; name: string };
  owner: Dueno;
  amounts: Montos;
  commissionAmount?: number; // solo para el dueño
  payoutAmount?: number; // solo para el dueño
  pickupAddress?: string; // solo para quien alquila, desde PAID
  expiresAt: string | null;
  deliveredAt: string | null;
  returnedAt: string | null;
  createdAt: string;
  updatedAt: string;
};

export type TipoReporte = 'DAMAGE' | 'NOT_RETURNED';

export type Report = { id: number; type: TipoReporte; status: 'OPEN' | 'RESOLVED'; createdAt: string };

export type Plan = { id: number; code: string; name: string; priceMonthly: number; maxActiveListings: number | null };

export type Suscripcion = { plan: Plan; expiresAt: string | null; activeListings: number };

// Pago simulado: el front elige el resultado mientras no haya pasarela real
export type ResultadoSimulado = 'APPROVE' | 'FAIL' | 'TIMEOUT';
export type Pago = { id: number; status: 'APPROVED' | 'PENDING' | 'DECLINED'; amount: number };

export type Pagina<T> = { items: T[]; page: number; pageSize: number; total: number };

// Foto lista para enviar (ya comprimida y sin EXIF)
export type Foto = { uri: string; nombre: string; tipo: 'image/jpeg' | 'image/png' };

// Datos de entrada
export type DatosRegistro = {
  accountType: Rol;
  name: string;
  lastName?: string; // obligatorio si es persona
  email: string;
  password: string;
  policyVersion: string;
  acceptsPolicy: boolean;
  isAdult: boolean;
};

export type DatosPublicacion = {
  title: string;
  description: string;
  pricePerDay: number;
  categoryId: number;
  zoneId: number;
  pickupAddress: string;
  images: Foto[];
};

export type FiltrosBusqueda = { q?: string; categoryId?: number; zoneId?: number; page?: number; pageSize?: number };

export type Sesion = { accessToken: string; refreshToken: string; profile: Profile };
