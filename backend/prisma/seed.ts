import { existsSync } from 'node:fs';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../generated/prisma/client.js';

if (existsSync('.env')) process.loadEnvFile('.env');

const CATEGORIES = ['Herramientas', 'Eventos', 'Deporte y aire libre', 'Hogar y estudio'];

const ZONES = [
  'Usaquén',
  'Chapinero',
  'Santa Fe',
  'San Cristóbal',
  'Usme',
  'Tunjuelito',
  'Bosa',
  'Kennedy',
  'Fontibón',
  'Engativá',
  'Suba',
  'Barrios Unidos',
  'Teusaquillo',
  'Los Mártires',
  'Antonio Nariño',
  'Puente Aranda',
  'La Candelaria',
  'Rafael Uribe Uribe',
  'Ciudad Bolívar',
  'Sumapaz',
];

const PLANS = [
  { code: 'FREE', name: 'Gratuito', priceMonthly: 0, maxActiveListings: 1 },
  { code: 'INICIAL', name: 'Inicial', priceMonthly: 76900, maxActiveListings: 5 },
  { code: 'AVANZADO', name: 'Avanzado', priceMonthly: 172900, maxActiveListings: null },
];

async function main() {
  const connectionString = process.env['DATABASE_URL'];
  if (!connectionString) throw new Error('DATABASE_URL es obligatoria para correr el seed');
  const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString, max: 1 }) });
  try {
    for (const name of CATEGORIES) {
      await prisma.category.upsert({ where: { name }, update: {}, create: { name } });
    }
    for (const name of ZONES) {
      await prisma.zone.upsert({ where: { city_name: { city: 'Bogotá', name } }, update: {}, create: { city: 'Bogotá', name } });
    }
    for (const plan of PLANS) {
      await prisma.plan.upsert({ where: { code: plan.code }, update: plan, create: plan });
    }
    console.log(`Seed listo: ${CATEGORIES.length} categorías, ${ZONES.length} zonas y ${PLANS.length} planes.`);
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
