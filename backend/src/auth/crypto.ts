import { createHash, randomBytes, randomInt, timingSafeEqual } from 'node:crypto';

export const sha256 = (value: string): string => createHash('sha256').update(value).digest('hex');

export const newRefreshToken = (): string => randomBytes(32).toString('base64url');

export const newVerificationCode = (): string => String(randomInt(0, 1_000_000)).padStart(6, '0');

export const hashCode = (profileId: number, code: string): string => sha256(`${profileId}:${code}`);

export function safeEqual(a: string, b: string): boolean {
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  return left.length === right.length && timingSafeEqual(left, right);
}
