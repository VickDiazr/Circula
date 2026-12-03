import { aIso, claveDia, diasEntre, semanasDelMes } from '@/utilidades/fechas';

describe('fechas del calendario', () => {
  test('diciembre de 2026 empieza en martes', () => {
    const semanas = semanasDelMes(2026, 11);
    expect(semanas[0][0]).toBeNull();
    expect(claveDia(semanas[0][1]!)).toBe('2026-12-01');
    expect(semanas.every((s) => s.length === 7)).toBe(true);
  });

  test('un mismo día cuenta como un día de alquiler', () => {
    const dia = new Date(2026, 11, 10);
    expect(diasEntre(aIso(dia), aIso(dia))).toBe(1);
    expect(diasEntre(aIso(dia), aIso(new Date(2026, 11, 12)))).toBe(3);
  });
});
