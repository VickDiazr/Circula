import { isPastDateInColombia, parseDateOnly, toColombiaIso, toDateOnly, todayInColombia } from './dates.js';

describe('fechas en hora de Colombia', () => {
  it('formatea con desfase -05:00', () => {
    expect(toColombiaIso(new Date('2026-12-11T14:30:00Z'))).toBe('2026-12-11T09:30:00-05:00');
  });

  it('cruza el día hacia atrás cuando en UTC ya es el día siguiente', () => {
    expect(toColombiaIso(new Date('2027-01-01T03:00:00Z'))).toBe('2026-12-31T22:00:00-05:00');
  });

  it('calcula hoy en Colombia', () => {
    expect(todayInColombia(new Date('2026-12-12T03:00:00Z'))).toBe('2026-12-11');
    expect(todayInColombia(new Date('2026-12-12T05:00:00Z'))).toBe('2026-12-12');
  });

  it('detecta fechas pasadas', () => {
    const now = new Date('2026-12-12T03:00:00Z');
    expect(isPastDateInColombia('2026-12-10', now)).toBe(true);
    expect(isPastDateInColombia('2026-12-11', now)).toBe(false);
    expect(isPastDateInColombia('2026-12-12', now)).toBe(false);
  });

  it('convierte fechas de alquiler y rechaza fechas inexistentes', () => {
    expect(toDateOnly(parseDateOnly('2026-12-11'))).toBe('2026-12-11');
    expect(() => parseDateOnly('2026-02-30')).toThrow();
    expect(() => parseDateOnly('11/12/2026')).toThrow();
  });
});
