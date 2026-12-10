import { pedir } from '@/api/cliente';
import { mensajeDeError } from '@/api/errores';

const fetchOriginal = globalThis.fetch;

afterEach(() => {
  globalThis.fetch = fetchOriginal;
});

const mensajeDe = async () => pedir('GET', '/me').then(() => '', mensajeDeError);

test('sin red se muestra el mensaje de conexión', async () => {
  globalThis.fetch = jest.fn(async () => {
    throw new TypeError('Failed to fetch');
  }) as unknown as typeof fetch;
  expect(await mensajeDe()).toBe('No hay conexión con el servidor. Revisa tu internet e intenta de nuevo.');
});

test('una respuesta 5xx o que no es JSON se muestra como problema del servidor', async () => {
  const servidor = 'El servidor tuvo un problema. Intenta de nuevo en un momento.';
  const respuesta = (status: number, json: () => Promise<unknown>) =>
    (globalThis.fetch = jest.fn(async () => ({ status, ok: status < 300, json })) as unknown as typeof fetch);

  respuesta(503, async () => {
    throw new SyntaxError('Unexpected token <');
  });
  expect(await mensajeDe()).toBe(servidor);

  respuesta(500, async () => ({ code: 'ERROR', message: 'detalle interno' }));
  expect(await mensajeDe()).toBe(servidor);

  respuesta(404, async () => {
    throw new SyntaxError('Unexpected token <');
  });
  expect(await mensajeDe()).toBe(servidor);
});
