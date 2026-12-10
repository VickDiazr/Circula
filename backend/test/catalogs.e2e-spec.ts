import { createTestApp, TestContext } from './helpers.js';

describe('Catálogos', () => {
  let ctx: TestContext;

  beforeAll(async () => {
    ctx = await createTestApp();
  });

  afterAll(async () => {
    await ctx.app.close();
  });

  it('GET /categories devuelve las cuatro categorías del seed sin sesión', async () => {
    const response = await ctx.http().get('/api/v1/categories');
    expect(response.status).toBe(200);
    expect(response.body).toEqual([
      { id: 1, name: 'Herramientas' },
      { id: 2, name: 'Eventos' },
      { id: 3, name: 'Deporte y aire libre' },
      { id: 4, name: 'Hogar y estudio' },
    ]);
  });

  it('GET /zones devuelve las 20 localidades de Bogotá', async () => {
    const response = await ctx.http().get('/api/v1/zones');
    expect(response.status).toBe(200);
    expect(response.body).toHaveLength(20);
    expect(response.body[0]).toEqual({ id: 1, name: 'Usaquén', city: 'Bogotá' });
    expect(response.body.every((zone: { city: string }) => zone.city === 'Bogotá')).toBe(true);
    const names = response.body.map((zone: { name: string }) => zone.name);
    expect(names).toEqual(expect.arrayContaining(['Chapinero', 'Kennedy', 'Sumapaz', 'La Candelaria', 'Rafael Uribe Uribe']));
  });

  it('GET /plans devuelve los tres planes del seed', async () => {
    const response = await ctx.http().get('/api/v1/plans');
    expect(response.status).toBe(200);
    expect(response.body).toEqual([
      { id: 1, code: 'FREE', name: 'Gratuito', priceMonthly: 0, maxActiveListings: 1 },
      { id: 2, code: 'INICIAL', name: 'Inicial', priceMonthly: 76900, maxActiveListings: 5 },
      { id: 3, code: 'AVANZADO', name: 'Avanzado', priceMonthly: 172900, maxActiveListings: null },
    ]);
  });
});
