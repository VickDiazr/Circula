const OFFSET_MS = -5 * 60 * 60 * 1000;

const pad = (n: number, width = 2) => String(n).padStart(width, '0');

export function toColombiaIso(date: Date): string {
  const shifted = new Date(date.getTime() + OFFSET_MS);
  return (
    `${pad(shifted.getUTCFullYear(), 4)}-${pad(shifted.getUTCMonth() + 1)}-${pad(shifted.getUTCDate())}` +
    `T${pad(shifted.getUTCHours())}:${pad(shifted.getUTCMinutes())}:${pad(shifted.getUTCSeconds())}-05:00`
  );
}

export function toColombiaIsoOrNull(date: Date | null | undefined): string | null {
  return date ? toColombiaIso(date) : null;
}

export function toDateOnly(date: Date): string {
  return `${pad(date.getUTCFullYear(), 4)}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())}`;
}

export function todayInColombia(now: Date = new Date()): string {
  return toDateOnly(new Date(now.getTime() + OFFSET_MS));
}

export function parseDateOnly(value: string): Date {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) throw new RangeError('Fecha con formato inválido');
  const [year, month, day] = [Number(match[1]), Number(match[2]), Number(match[3])];
  const date = new Date(Date.UTC(year, month - 1, day));
  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) {
    throw new RangeError('Fecha inexistente');
  }
  return date;
}

export function isPastDateInColombia(value: string, now: Date = new Date()): boolean {
  return value < todayInColombia(now);
}

export function colombiaDayEnded(date: Date, now: Date = new Date()): boolean {
  return now.getTime() >= date.getTime() + 86_400_000 - OFFSET_MS;
}
