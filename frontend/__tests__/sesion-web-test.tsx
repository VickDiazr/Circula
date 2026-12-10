import { act, render, screen } from '@testing-library/react-native';
import { Platform, Text } from 'react-native';
import { cerrarSesion, guardarSesion, obtenerSesion } from '@/api/sesion';
import { Profile } from '@/api/tipos';
import { SesionProveedor, useSesion } from '@/sesion/SesionContexto';

jest.mock('@/api/config', () => ({ USAR_MOCK: false, URL_API: 'http://x/api/v1' }));
jest.mock('expo-secure-store', () => ({
  getItemAsync: jest.fn(async () => null),
  setItemAsync: jest.fn(async () => {}),
  deleteItemAsync: jest.fn(async () => {}),
}));

const perfil: Profile = {
  id: 1, role: 'PERSON', name: 'Ana', lastName: 'Gil', email: 'ana@x.co', emailVerified: true, avatarUrl: null, plan: null,
};
const sesion = { accessToken: 'a', refreshToken: 'r', profile: perfil };

function Nombre() {
  const { perfil: p, listo } = useSesion();
  return <Text>{listo ? (p?.name ?? 'sin sesión') : 'cargando'}</Text>;
}

function almacenFalso() {
  const datos = new Map<string, string>();
  return {
    datos,
    getItem: (k: string) => datos.get(k) ?? null,
    setItem: (k: string, v: string) => void datos.set(k, v),
    removeItem: (k: string) => void datos.delete(k),
  };
}

const plataformaOriginal = Platform.OS;

beforeEach(() => {
  Platform.OS = 'web';
});

afterEach(() => {
  Platform.OS = plataformaOriginal;
  cerrarSesion();
  delete (globalThis as { window?: unknown }).window;
});

test('en web la sesión se guarda en sessionStorage y se recupera al recargar', async () => {
  const almacen = almacenFalso();
  (globalThis as { window?: unknown }).window = { sessionStorage: almacen };

  const primera = await render(<SesionProveedor><Nombre /></SesionProveedor>);
  expect(await screen.findByText('sin sesión')).toBeTruthy();
  await act(async () => guardarSesion(sesion));
  expect(JSON.parse(almacen.datos.get('circula-sesion') ?? '{}').accessToken).toBe('a');
  await primera.unmount();

  cerrarSesion();
  almacen.setItem('circula-sesion', JSON.stringify(sesion));
  await render(<SesionProveedor><Nombre /></SesionProveedor>);
  expect(await screen.findByText('Ana')).toBeTruthy();
  expect(obtenerSesion()?.refreshToken).toBe('r');
});

test('cerrar sesión borra lo guardado', async () => {
  const almacen = almacenFalso();
  (globalThis as { window?: unknown }).window = { sessionStorage: almacen };
  await render(<SesionProveedor><Nombre /></SesionProveedor>);
  await screen.findByText('sin sesión');
  await act(async () => guardarSesion(sesion));
  expect(almacen.datos.has('circula-sesion')).toBe(true);
  await act(async () => cerrarSesion());
  expect(almacen.datos.has('circula-sesion')).toBe(false);
});

test('si sessionStorage no existe o falla, la app arranca igual', async () => {
  (globalThis as { window?: unknown }).window = {
    get sessionStorage(): never {
      throw new Error('bloqueado');
    },
  };
  await render(<SesionProveedor><Nombre /></SesionProveedor>);
  expect(await screen.findByText('sin sesión')).toBeTruthy();
  await act(async () => guardarSesion(sesion));
  await act(async () => cerrarSesion());
});
