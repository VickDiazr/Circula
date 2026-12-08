import { pedir } from '@/api/cliente';
import { cerrarSesion, guardarSesion, obtenerSesion } from '@/api/sesion';
import { Profile } from '@/api/tipos';

const perfil: Profile = {
  id: 1, role: 'PERSON', name: 'Ana', lastName: 'Gil', email: 'ana@x.co', emailVerified: true, avatarUrl: null, plan: null,
};

const respuesta = (status: number, cuerpo?: object) => ({ status, ok: status >= 200 && status < 300, json: async () => cuerpo });

const fetchOriginal = globalThis.fetch;

afterEach(() => {
  globalThis.fetch = fetchOriginal;
  cerrarSesion();
});

test('varias peticiones con el token vencido comparten una sola renovación', async () => {
  guardarSesion({ accessToken: 'vencido', refreshToken: 'r1', profile: perfil });
  const usados: string[] = [];
  globalThis.fetch = jest.fn(async (url: string, init: RequestInit) => {
    if (url.endsWith('/auth/refresh')) {
      const { refreshToken } = JSON.parse(String(init.body));
      usados.push(refreshToken);
      await new Promise((listo) => setTimeout(listo, 10));
      return usados.length === 1 ? respuesta(200, { accessToken: 'nuevo', refreshToken: 'r2' }) : respuesta(401, { code: 'UNAUTHORIZED' });
    }
    const token = (init.headers as Record<string, string>).Authorization;
    return token === 'Bearer nuevo' ? respuesta(200, { ruta: url }) : respuesta(401, { code: 'UNAUTHORIZED' });
  }) as unknown as typeof fetch;

  const resultados = await Promise.all([
    pedir<{ ruta: string }>('GET', '/me'),
    pedir<{ ruta: string }>('GET', '/me/reservations'),
    pedir<{ ruta: string }>('GET', '/me/subscription'),
  ]);

  expect(resultados.map((r) => r.ruta.split('/api/v1')[1])).toEqual(['/me', '/me/reservations', '/me/subscription']);
  expect(usados).toEqual(['r1']);
  expect(obtenerSesion()?.accessToken).toBe('nuevo');
  expect(obtenerSesion()?.refreshToken).toBe('r2');
});

test('si la renovación falla, todas las peticiones fallan y se cierra la sesión', async () => {
  guardarSesion({ accessToken: 'vencido', refreshToken: 'r1', profile: perfil });
  let renovaciones = 0;
  globalThis.fetch = jest.fn(async (url: string) => {
    if (url.endsWith('/auth/refresh')) renovaciones++;
    return respuesta(401, { code: 'UNAUTHORIZED', message: 'Debes iniciar sesión para continuar.' });
  }) as unknown as typeof fetch;

  const resultados = await Promise.allSettled([pedir('GET', '/me'), pedir('GET', '/me/reservations')]);

  expect(resultados.map((r) => r.status)).toEqual(['rejected', 'rejected']);
  expect(renovaciones).toBe(1);
  expect(obtenerSesion()).toBeNull();
});
