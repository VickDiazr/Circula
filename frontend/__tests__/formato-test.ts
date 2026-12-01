import { formatearFecha, formatearPrecio } from '@/utilidades/formato';

describe('formato', () => {
  test('precio con punto de miles', () => {
    expect(formatearPrecio(150000)).toBe('$150.000');
    expect(formatearPrecio(25000)).toBe('$25.000');
    expect(formatearPrecio(900)).toBe('$900');
    expect(formatearPrecio(1234567)).toBe('$1.234.567');
  });

  test('fecha dd/mm/aaaa en hora de Colombia', () => {
    expect(formatearFecha('2026-12-01T15:00:00Z')).toBe('01/12/2026');
    // 2 a. m. UTC del 2 de dic todavía es 1 de dic en Bogotá
    expect(formatearFecha('2026-12-02T02:00:00Z')).toBe('01/12/2026');
  });
});
