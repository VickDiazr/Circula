import { claveDia, desdeClave, diasEntre, semanasDelMes } from '@/utilidades/fechas';
import { formatearFecha } from '@/utilidades/formato';

describe('fechas del calendario', () => {
  test('diciembre de 2026 empieza en martes', () => {
    const semanas = semanasDelMes(2026, 11);
    expect(semanas[0][0]).toBeNull();
    expect(claveDia(semanas[0][1]!)).toBe('2026-12-01');
    expect(semanas.every((s) => s.length === 7)).toBe(true);
  });

  test('un mismo día cuenta como un día de alquiler', () => {
    const dia = claveDia(new Date(2026, 11, 10));
    expect(diasEntre(dia, dia)).toBe(1);
    expect(diasEntre(dia, claveDia(new Date(2026, 11, 12)))).toBe(3);
  });

  test('las fechas "aaaa-mm-dd" no se corren de día', () => {
    expect(desdeClave('2026-12-10').getDate()).toBe(10);
    expect(formatearFecha('2026-12-10')).toBe('10/12/2026');
  });
});
