// Datos de demostración para las pruebas con usuarios (los mismos del modo de ejemplo del front).
// Crea N copias (DEMO_COPIES, 4 por defecto) para que cada persona empiece de cero:
//   persona1@circula.co / empresa1@circula.co, persona2@circula.co / empresa2@circula.co, ...
// Contraseña de todas las cuentas: DEMO_PASSWORD (Circula123 en local si no se define). Las cuentas quedan verificadas.
// Volver a correrlo borra lo que hicieron las cuentas de demostración y lo crea de nuevo.
// Con --si-falta (para el arranque) solo corre si DEMO_DATA=true, hay DEMO_PASSWORD y los datos aún no existen.
// Fotos: Unsplash (ver créditos en el README del front).
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { PrismaPg } from '@prisma/adapter-pg';
import { hash } from '@node-rs/argon2';
import { DeliveryMethod, PrismaClient, ReservationStatus, Role } from '../generated/prisma/client.js';
import { loadConfig } from '../src/config/config.js';
import { parseDateOnly, todayInColombia } from '../src/common/dates.js';
import { computeAmounts } from '../src/reservations/amounts.js';
import { ImagesService } from '../src/storage/images.service.js';
import { LocalStorageDriver } from '../src/storage/local-storage.driver.js';
import { R2StorageDriver } from '../src/storage/r2-storage.driver.js';
import { StoragePort } from '../src/storage/storage.port.js';

if (existsSync('.env')) process.loadEnvFile('.env');

const PASSWORD = process.env['DEMO_PASSWORD'] || 'Circula123';
const HOUR = 3_600_000;
// Plazos largos para que las solicitudes no venzan antes de las pruebas
const DEMO_TTL_HOURS = 7 * 24;

type Account = { key: string; email: string; name: string; lastName?: string; role: Role };

// Cuentas que comparten todas las copias
const SHARED: Account[] = [
  { key: 'camila', email: 'camila@circula.co', name: 'Camila', lastName: 'Torres', role: Role.PERSON },
  { key: 'lumen', email: 'lumen@circula.co', name: 'Estudio Lumen', role: Role.BUSINESS },
  { key: 'montana', email: 'montana@circula.co', name: 'Montaña Viva', role: Role.BUSINESS },
  { key: 'andres', email: 'andres@circula.co', name: 'Andrés', lastName: 'Mejía', role: Role.PERSON },
  { key: 'laura', email: 'laura@circula.co', name: 'Laura', lastName: 'Pérez', role: Role.PERSON },
  { key: 'camilo', email: 'camilo@circula.co', name: 'Camilo', lastName: 'Rueda', role: Role.PERSON },
];

const PEOPLE: [string, string][] = [['Valentina', 'Ríos'], ['Mateo', 'Gómez'], ['Sara', 'López'], ['Tomás', 'Herrera']];
const BUSINESSES = ['Alquileres El Roble', 'Alquileres La Ceiba', 'Alquileres El Nogal', 'Alquileres El Cedro'];

// Cuentas de cada copia
const perCopy = (n: number): Account[] => {
  const [name, lastName] = PEOPLE[(n - 1) % PEOPLE.length]!;
  const business = BUSINESSES[(n - 1) % BUSINESSES.length]!;
  const suffix = n > PEOPLE.length ? ` ${n}` : '';
  return [
    { key: `persona${n}`, email: `persona${n}@circula.co`, name, lastName: `${lastName}${suffix}`, role: Role.PERSON },
    { key: `empresa${n}`, email: `empresa${n}@circula.co`, name: `${business}${suffix}`, role: Role.BUSINESS },
  ];
};

const COPY_PLACES: Record<string, [string, string][]> = {
  mezcladora: [['Teusaquillo', 'Carrera 17 # 39-10'], ['Fontibón', 'Calle 17 # 99-25'], ['Puente Aranda', 'Carrera 50 # 12-30'], ['Kennedy', 'Calle 38 Sur # 78-14']],
  mesas: [['Teusaquillo', 'Calle 45 # 22-08'], ['Barrios Unidos', 'Calle 72 # 24-50'], ['Los Mártires', 'Carrera 22 # 24-18'], ['Santa Fe', 'Calle 19 # 4-32']],
  proyector: [['Suba', 'Carrera 91 # 145-20'], ['Engativá', 'Calle 80 # 99-12'], ['Usaquén', 'Calle 116 # 15-40'], ['Chapinero', 'Carrera 13 # 60-24']],
};
const copyPlace = (name: string, n: number) => COPY_PLACES[name]![(n - 1) % COPY_PLACES[name]!.length]!;
const copyPrice = (base: number, n: number) => Math.round((base * (1 + 0.05 * (n - 1))) / 1000) * 1000;

type ListingSeed = { owner: string; title: string; description: string; price: number; category: string; zone: string; address: string; photo: string };

const SHARED_LISTINGS: Record<string, ListingSeed> = {
  luces: { owner: 'lumen', title: 'Kit de luces para fotografía', description: 'Luz LED con softbox, trípode y control de intensidad.', price: 45000, category: 'Eventos', zone: 'Chapinero', address: 'Calle 63 # 11-40', photo: 'kit-luces' },
  carpa: { owner: 'montana', title: 'Carpa de camping para 4 personas', description: 'Carpa impermeable y fácil de armar. Incluye estacas y bolsa.', price: 35000, category: 'Deporte y aire libre', zone: 'Usaquén', address: 'Carrera 7 # 120-15', photo: 'carpa' },
  taladro: { owner: 'andres', title: 'Taladro percutor', description: 'Taladro inalámbrico con dos baterías, cargador y maletín.', price: 15000, category: 'Herramientas', zone: 'Chapinero', address: 'Calle 57 # 9-20', photo: 'taladro' },
  coche: { owner: 'laura', title: 'Coche de bebé plegable', description: 'Coche liviano que se pliega con una mano. Con capota y canasta.', price: 12000, category: 'Hogar y estudio', zone: 'Engativá', address: 'Carrera 68 # 95-30', photo: 'coche-bebe' },
  bicicleta: { owner: 'camilo', title: 'Bicicleta de ruta talla M', description: 'Bicicleta de ruta en carbono, talla M. Casco incluido.', price: 25000, category: 'Deporte y aire libre', zone: 'Usaquén', address: 'Calle 140 # 12-30', photo: 'bicicleta' },
};

const copyListings = (n: number): Record<string, ListingSeed> => ({
  mezcladora: { owner: `empresa${n}`, title: 'Mezcladora de concreto', description: 'Mezcladora eléctrica de 150 litros. Sirve para obras pequeñas y remodelaciones.', price: copyPrice(150000, n), category: 'Herramientas', zone: copyPlace('mezcladora', n)[0], address: copyPlace('mezcladora', n)[1], photo: 'mezcladora' },
  mesas: { owner: `empresa${n}`, title: 'Mesas y sillas para 40 personas', description: 'Incluye 10 mesas y 40 sillas plegables.', price: copyPrice(120000, n), category: 'Eventos', zone: copyPlace('mesas', n)[0], address: copyPlace('mesas', n)[1], photo: 'mesas-sillas' },
  proyector: { owner: `persona${n}`, title: 'Proyector portátil', description: 'Proyector con cable HDMI y bolsa de transporte.', price: copyPrice(30000, n), category: 'Hogar y estudio', zone: copyPlace('proyector', n)[0], address: copyPlace('proyector', n)[1], photo: 'proyector' },
});

// Reservas de cada copia: [publicación, quien alquila, estado, desde, hasta] (días desde hoy)
type ReservationSeed = [string, string, ReservationStatus, number, number];
const copyReservations = (n: number): ReservationSeed[] => [
  ['mezcladora', `persona${n}`, ReservationStatus.PENDING, 3, 4], // El Roble debe responder
  ['bicicleta', `persona${n}`, ReservationStatus.ACCEPTED, 6 + 3 * n, 7 + 3 * n], // falta pagar
  ['mesas', 'camila', ReservationStatus.RETURNED, -3, -1], // El Roble puede reportar daños
  ['proyector', 'camila', ReservationStatus.PENDING, 2, 3], // Valentina debe responder
  ['taladro', `persona${n}`, ReservationStatus.PAID, 3 * (n - 1), 3 * (n - 1) + 2], // debe confirmar que lo recibió (fechas distintas por copia)
  ['luces', `persona${n}`, ReservationStatus.COMPLETED, -12, -11],
  ['mezcladora', 'andres', ReservationStatus.DELIVERED, -2, 0], // El Roble confirma la devolución
];

const SHARED_RESERVATIONS: ReservationSeed[] = [
  ['carpa', 'andres', ReservationStatus.PAID, 9, 11], // días ocupados en el calendario
];

function storageFor(config: ReturnType<typeof loadConfig>): StoragePort {
  if (config.storageDriver === 'r2') {
    return new R2StorageDriver(config.r2AccountId, config.r2AccessKeyId, config.r2SecretAccessKey, config.r2Bucket, config.signedUrlTtlMinutes);
  }
  return new LocalStorageDriver(join(process.cwd(), '.storage'), config.jwtSecret, config.publicBaseUrl, config.signedUrlTtlMinutes);
}

const day = (offset: number) => {
  const today = parseDateOnly(todayInColombia());
  return new Date(today.getTime() + offset * 24 * HOUR);
};

function demoSince(): Date | null {
  const raw = process.env['DEMO_DESDE']?.trim();
  if (!raw) return null;
  let date: Date;
  try {
    date = parseDateOnly(raw);
  } catch {
    return null;
  }
  if (raw > todayInColombia()) {
    console.log('DEMO_DESDE está en el futuro; se ignora.');
    return null;
  }
  return new Date(date.getTime() + 5 * HOUR);
}

async function main() {
  const onlyIfMissing = process.argv.includes('--si-falta');
  if (onlyIfMissing && process.env['DEMO_DATA'] !== 'true') return;
  // En el servidor la contraseña no puede ser la pública del repositorio
  if (onlyIfMissing && !process.env['DEMO_PASSWORD']) {
    console.log('Datos de demostración omitidos: falta DEMO_PASSWORD.');
    return;
  }

  const config = loadConfig();
  const copies = Number(process.env['DEMO_COPIES'] ?? 4);
  const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: config.databaseUrl, max: 1 }) });
  const storage = storageFor(config);
  const images = new ImagesService();

  try {
    const accounts = [...SHARED];
    for (let n = 1; n <= copies; n++) accounts.push(...perCopy(n));
    const emails = accounts.map((a) => a.email);

    // Se revisa lo último que se crea (reservas de la última copia): si una corrida falló a la mitad, se repite completa
    const lastCopy = { renter: { profile: { email: `persona${copies}@circula.co` } } };
    if (onlyIfMissing && (await prisma.reservation.count({ where: lastCopy })) > 0) {
      const since = demoSince();
      const lastCopyProfile = since && (await prisma.profile.findUnique({ where: { email: `persona${copies}@circula.co` }, select: { emailVerifiedAt: true } }));
      if (!since || (lastCopyProfile && lastCopyProfile.emailVerifiedAt && lastCopyProfile.emailVerifiedAt >= since)) {
        console.log('Datos de demostración ya creados; no se tocan.');
        return;
      }
    }

    // 1. Borrar lo que exista de la demostración (incluye lo que hicieron las cuentas en las pruebas)
    const old = await prisma.profile.findMany({ where: { email: { in: emails } }, select: { id: true } });
    const oldIds = old.map((p) => p.id);
    if (oldIds.length) {
      const reservations = await prisma.reservation.findMany({
        where: { OR: [{ renterId: { in: oldIds } }, { listing: { ownerId: { in: oldIds } } }] },
        select: { id: true },
      });
      const reservationIds = reservations.map((r) => r.id);
      const reports = await prisma.report.findMany({
        where: { OR: [{ creatorId: { in: oldIds } }, { reportedId: { in: oldIds } }, { reservationId: { in: reservationIds } }] },
        select: { id: true, images: { select: { objectKey: true } } },
      });
      const listingImages = await prisma.listingImage.findMany({ where: { listing: { ownerId: { in: oldIds } } }, select: { objectKey: true } });
      await prisma.report.deleteMany({ where: { id: { in: reports.map((r) => r.id) } } });
      await prisma.payment.deleteMany({ where: { OR: [{ reservationId: { in: reservationIds } }, { businessId: { in: oldIds } }] } });
      await prisma.reservation.deleteMany({ where: { id: { in: reservationIds } } });
      await prisma.listing.deleteMany({ where: { ownerId: { in: oldIds } } });
      await prisma.refreshToken.deleteMany({ where: { profileId: { in: oldIds } } });
      for (const key of [...listingImages.map((i) => i.objectKey), ...reports.flatMap((r) => r.images.map((i) => i.objectKey))]) {
        await storage.delete(key).catch(() => undefined);
      }
    }

    // 2. Cuentas verificadas (las empresas de cada copia con plan Inicial)
    const passwordHash = await hash(PASSWORD);
    const plans = Object.fromEntries((await prisma.plan.findMany()).map((p) => [p.code, p.id]));
    const ids: Record<string, number> = {};
    const roles: Record<string, Role> = {};
    for (const a of accounts) {
      const data = { passwordHash, name: a.name, role: a.role, status: 'ACTIVE' as const, emailVerifiedAt: new Date(), failedLoginAttempts: 0, lockedUntil: null, deletedAt: null };
      const profile = await prisma.profile.upsert({ where: { email: a.email }, update: data, create: { ...data, email: a.email } });
      ids[a.key] = profile.id;
      roles[a.key] = a.role;
      if (a.role === Role.PERSON) {
        await prisma.person.upsert({ where: { profileId: profile.id }, update: { lastName: a.lastName ?? '' }, create: { profileId: profile.id, lastName: a.lastName ?? '' } });
      } else {
        const paid = a.key.startsWith('empresa');
        const business = { planId: plans[paid ? 'INICIAL' : 'FREE']!, planExpiresAt: paid ? new Date(Date.now() + 20 * 24 * HOUR) : null };
        await prisma.business.upsert({ where: { profileId: profile.id }, update: business, create: { profileId: profile.id, ...business } });
      }
      if ((await prisma.consent.count({ where: { profileId: profile.id } })) === 0) {
        await prisma.consent.create({ data: { profileId: profile.id, policyVersion: config.policyVersion, adultConfirmed: true } });
      }
    }

    // 3. Publicaciones con su foto
    const categories = Object.fromEntries((await prisma.category.findMany()).map((c) => [c.name, c.id]));
    const zones = Object.fromEntries((await prisma.zone.findMany()).map((z) => [z.name, z.id]));
    const createListing = async (seed: ListingSeed) => {
      const listing = await prisma.listing.create({
        data: {
          ownerId: ids[seed.owner]!, title: seed.title, description: seed.description, pricePerDay: seed.price,
          categoryId: categories[seed.category]!, zoneId: zones[seed.zone]!, pickupAddress: seed.address,
        },
      });
      const image = await images.process(readFileSync(join(import.meta.dirname, 'demo', `${seed.photo}.jpg`)));
      const key = images.keyFor('listings', listing.id, image.extension);
      await storage.put(key, image.buffer, image.contentType);
      await prisma.listingImage.create({ data: { listingId: listing.id, objectKey: key, sortOrder: 0 } });
      return listing;
    };
    const shared: Record<string, { id: number; pricePerDay: number; ownerId: number }> = {};
    for (const [name, seed] of Object.entries(SHARED_LISTINGS)) shared[name] = await createListing(seed);

    // 4. Reservas con sus montos (y el pago aprobado cuando ya se pagaron)
    const rates = { commissionRate: config.commissionRate, serviceFeeRate: config.serviceFeeRate, policyRate: config.policyRate, shippingFlatFee: config.shippingFlatFee };
    const paidStates: ReservationStatus[] = [ReservationStatus.PAID, ReservationStatus.DELIVERED, ReservationStatus.RETURNED, ReservationStatus.COMPLETED];
    const createReservations = async (list: ReservationSeed[], listings: Record<string, { id: number; pricePerDay: number; ownerId: number }>, tag: string) => {
      for (const [i, [listingName, renter, status, from, to]] of list.entries()) {
        const listing = listings[listingName]!;
        const ownerKey = Object.keys(ids).find((k) => ids[k] === listing.ownerId)!;
        const startDate = day(from);
        const endDate = day(to);
        const amounts = computeAmounts({ pricePerDay: listing.pricePerDay, startDate, endDate, deliveryMethod: DeliveryMethod.PICKUP, ownerRole: roles[ownerKey]! }, rates);
        const waiting = status === ReservationStatus.PENDING || status === ReservationStatus.ACCEPTED;
        const reservation = await prisma.reservation.create({
          data: {
            listingId: listing.id, renterId: ids[renter]!, status, startDate, endDate, deliveryMethod: DeliveryMethod.PICKUP,
            pricePerDay: amounts.pricePerDay, rentalAmount: amounts.rentalAmount, commissionAmount: amounts.commissionAmount,
            serviceFee: amounts.serviceFee, shippingCost: amounts.shippingCost, policyCost: amounts.policyCost, totalAmount: amounts.totalAmount,
            expiresAt: waiting ? new Date(Date.now() + DEMO_TTL_HOURS * HOUR) : null,
            deliveredAt: status === ReservationStatus.DELIVERED || status === ReservationStatus.RETURNED || status === ReservationStatus.COMPLETED ? startDate : null,
            returnedAt: status === ReservationStatus.RETURNED || status === ReservationStatus.COMPLETED ? endDate : null,
          },
        });
        if (paidStates.includes(status)) {
          await prisma.payment.create({
            data: { purpose: 'RESERVATION', reservationId: reservation.id, amount: amounts.totalAmount, status: 'APPROVED', idempotencyKey: `demo-${tag}-${i}-${reservation.id}` },
          });
        }
      }
    };
    await createReservations(SHARED_RESERVATIONS, shared, 'comun');
    for (let n = 1; n <= copies; n++) {
      const own: Record<string, { id: number; pricePerDay: number; ownerId: number }> = {};
      for (const [name, seed] of Object.entries(copyListings(n))) own[name] = await createListing(seed);
      await createReservations(copyReservations(n), { ...shared, ...own }, `copia${n}`);
    }

    console.log(`Demostración lista: ${copies} copias (persona1..${copies}@circula.co y empresa1..${copies}@circula.co, contraseña en DEMO_PASSWORD).`);
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
