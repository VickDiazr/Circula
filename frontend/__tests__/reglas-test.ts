import { calcularComision, calcularMontos, dentroDelLimite, diasEntre, estadoPorTiempo, seCruzan } from '@/api/mock/reglas';

describe('reglas de negocio', () => {
  test('días de alquiler incluyen el primero y el último', () => {
    expect(diasEntre('2026-12-10', '2026-12-10')).toBe(1);
    expect(diasEntre('2026-12-10', '2026-12-12')).toBe(3);
  });

  test('montos: alquiler + tarifa de servicio + póliza (+ envío si se elige)', () => {
    expect(calcularMontos(25000, '2026-12-10', '2026-12-12', 'PICKUP')).toEqual({
      pricePerDay: 25000, days: 3, rentalAmount: 75000, serviceFee: 4500, shippingCost: 0, policyCost: 7500, totalAmount: 87000,
    });
    expect(calcularMontos(25000, '2026-12-10', '2026-12-12', 'SHIPPING').totalAmount).toBe(87000); // envío en 0 como en el back
  });

  test('la comisión solo se cobra a empresas (RNF 26)', () => {
    expect(calcularComision(100000, false)).toBe(0);
    expect(calcularComision(100000, true)).toBe(8000);
  });

  test('una solicitud sin respuesta vence y un alquiler se cierra 48 h después del fin', () => {
    const r = { status: 'PENDING' as const, endDate: '2026-12-12', expiresAt: '2026-12-09T09:00:00-05:00' };
    expect(estadoPorTiempo(r, false, new Date('2026-12-09T08:00:00-05:00'))).toBe('PENDING');
    expect(estadoPorTiempo(r, false, new Date('2026-12-09T10:00:00-05:00'))).toBe('EXPIRED');
    const devuelta = { status: 'RETURNED' as const, endDate: '2026-12-12', expiresAt: null };
    expect(estadoPorTiempo(devuelta, false, new Date('2026-12-14T12:00:00-05:00'))).toBe('RETURNED');
    expect(estadoPorTiempo(devuelta, false, new Date('2026-12-15T12:00:00-05:00'))).toBe('COMPLETED');
    // Con un reporte abierto no se cierra sola
    expect(estadoPorTiempo(devuelta, true, new Date('2026-12-15T12:00:00-05:00'))).toBe('RETURNED');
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
