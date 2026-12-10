import { Transform } from 'class-transformer';

export const Trim = () => Transform(({ value }) => (typeof value === 'string' ? value.trim() : value));

export const NormalizeEmail = () =>
  Transform(({ value }) => (typeof value === 'string' ? value.trim().toLowerCase() : value));

export const ToNumber = () =>
  Transform(({ value }) => (typeof value === 'string' && value.trim() !== '' ? Number(value) : value));

export const OptionalNumber = () =>
  Transform(({ value }) => (value === '' || value === undefined ? undefined : typeof value === 'string' ? Number(value) : value));

export const EmptyToUndefined = () => Transform(({ value }) => (value === '' ? undefined : value));
