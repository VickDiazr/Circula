import { hashCode, newRefreshToken, newVerificationCode, safeEqual, sha256 } from './crypto.js';

describe('utilidades de criptografía', () => {
  it('genera códigos de 6 dígitos', () => {
    for (let i = 0; i < 200; i++) expect(newVerificationCode()).toMatch(/^\d{6}$/);
  });

  it('genera refresh tokens de 32 bytes en base64url, distintos entre sí', () => {
    const a = newRefreshToken();
    expect(a).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(newRefreshToken()).not.toBe(a);
  });

  it('el hash del código depende del perfil y compara en tiempo constante', () => {
    expect(hashCode(1, '123456')).toBe(hashCode(1, '123456'));
    expect(hashCode(1, '123456')).not.toBe(hashCode(2, '123456'));
    expect(safeEqual(sha256('a'), sha256('a'))).toBe(true);
    expect(safeEqual(sha256('a'), sha256('b'))).toBe(false);
    expect(safeEqual('corto', 'más largo')).toBe(false);
  });
});
