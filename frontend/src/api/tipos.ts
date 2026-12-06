// Objetos que intercambian front y back (propuesta de contrato, camelCase)

export type Rol = 'PERSON' | 'BUSINESS';

export type Profile = {
  id: number;
  name: string;
  email: string;
  role: Rol;
  emailVerified: boolean;
  lastName?: string; // Persona
  personalId?: string; // Persona
  nit?: string; // Empresa
  subscription?: string; // Empresa: id del plan
  subscriptionEndDate?: string;
  imageUrl?: string;
};

export type Category = { id: number; name: string };

export type EstadoListing = 'ACTIVE' | 'PAUSED';

export type Listing = {
  id: number;
  ownerId: number;
  owner?: { name: string; imageUrl?: string }; // solo en el detalle
  name: string;
  description: string;
  price: number; // pesos por día, entero
  category: Category;
  status: EstadoListing;
  generalLocation: string;
  preciseLocation?: string; // solo para el dueño o con solicitud aceptada
  images: string[]; // URLs con firma temporal: no guardarlas por mucho tiempo
  // Propuesta al back (opcional): días con solicitudes aceptadas o pagadas, solo en el detalle
  busyDates?: { startDate: string; endDate: string }[];
};

export type EstadoReservation =
  | 'PENDING' | 'ACCEPTED' | 'REJECTED' | 'PAID' | 'DELIVERED' | 'RETURNED' | 'CANCELLED';

export type Reservation = {
  id: number;
  listingId: number;
  listing: { id: number; name: string; images: string[] };
  renterId: number;
  renterName?: string; // propuesta al back (opcional): nombre de quien solicita
  ownerId: number;
  status: EstadoReservation;
  startDate: string; // ISO 8601
  endDate: string;
  price: number;
  shippingCost: number;
  policyCost: number;
  total: number;
  paymentRef?: string;
  isDelivered: boolean;
};

export type TipoReporte = 'DAMAGE' | 'NOT_RETURNED';

export type Report = {
  id: number;
  reservationId: number;
  type: TipoReporte;
  description: string;
  status: 'OPEN' | 'RESOLVED';
  createdAt: string;
  resolvedAt?: string;
  images: string[];
};

export type Plan = { id: string; name: string; price: number; listingLimit: number | null };

export type Suscripcion = { plan: Plan; endDate: string | null; listingsUsed: number };

export type Pagina<T> = { items: T[]; page: number; total: number };

// Foto lista para enviar (ya comprimida y sin EXIF)
export type Foto = { uri: string; nombre: string; tipo: 'image/jpeg' | 'image/png' };

// Datos de entrada
export type DatosRegistro = {
  name: string;
  email: string;
  password: string;
  role: Rol;
  lastName?: string;
  personalId?: string;
  nit?: string;
};

export type DatosPublicacion = {
  name: string;
  description: string;
  price: number;
  categoryId: number;
  generalLocation: string;
  preciseLocation: string;
  images: Foto[];
};

export type FiltrosBusqueda = { q?: string; categoryId?: number; location?: string; page?: number };

export type Sesion = { accessToken: string; refreshToken: string; profile: Profile };
