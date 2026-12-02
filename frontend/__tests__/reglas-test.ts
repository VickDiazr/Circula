import { calcularCostos, dentroDelLimite, diasEntre, estadoPorFechas, seCruzan } from '@/api/mock/reglas';

describe('reglas de negocio', () => {
  test('días de alquiler incluyen el primero y el último', () => {
    expect(diasEntre('2026-12-10T12:00:00Z', '2026-12-10T12:00:00Z')).toBe(1);
    expect(diasEntre('2026-12-10T12:00:00Z', '2026-12-12T12:00:00Z')).toBe(3);
  });

  test('costos: precio por días + póliza del 10 %', () => {
    expect(calcularCostos(25000, '2026-12-10T12:00:00Z', '2026-12-12T12:00:00Z')).toEqual({
      dias: 3, price: 75000, policyCost: 7500, shippingCost: 0, total: 82500,
    });
  });

  test('entregado y devuelto cambian solos por fechas', () => {
    const inicio = '2026-12-10T12:00:00Z';
    const fin = '2026-12-12T12:00:00Z';
    expect(estadoPorFechas('PAID', inicio, fin, new Date('2026-12-09T12:00:00Z'))).toBe('PAID');
    expect(estadoPorFechas('PAID', inicio, fin, new Date('2026-12-11T12:00:00Z'))).toBe('DELIVERED');
    expect(estadoPorFechas('PAID', inicio, fin, new Date('2026-12-13T12:00:00Z'))).toBe('RETURNED');
    expect(estadoPorFechas('ACCEPTED', inicio, fin, new Date('2026-12-13T12:00:00Z'))).toBe('ACCEPTED');
  });

  test('cruce de fechas', () => {
    expect(seCruzan('2026-12-10', '2026-12-12', '2026-12-12', '2026-12-14')).toBe(true);
    expect(seCruzan('2026-12-10', '2026-12-12', '2026-12-13', '2026-12-14')).toBe(false);
  });

  test('límite de publicaciones activas', () => {
    expect(dentroDelLimite(0, 1)).toBe(true);
    expect(dentroDelLimite(1, 1)).toBe(false);
    expect(dentroDelLimite(50, null)).toBe(true);
  });
});
