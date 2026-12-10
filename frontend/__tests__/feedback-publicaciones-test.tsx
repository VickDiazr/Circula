import { fireEvent, renderRouter, screen, waitFor } from 'expo-router/testing-library';
import * as auth from '@/api/auth';
import { configMock, reiniciarMock } from '@/api/mock/servidor';
import * as planes from '@/api/planes';
import * as publicaciones from '@/api/publicaciones';
import { obtenerSesion } from '@/api/sesion';

jest.mock('expo-font', () => ({ useFonts: () => [true, null], isLoaded: () => true, loadAsync: async () => {} }));

async function abrir(ruta: string, correo?: string) {
  if (correo) await auth.ingresar(correo, 'Circula123');
  await renderRouter('src/app', { initialUrl: ruta });
}

const escribir = async (etiqueta: string, texto: string) =>
  fireEvent.changeText(await screen.findByLabelText(etiqueta), texto);
const tocar = async (boton: string) => fireEvent.press(await screen.findByRole('button', { name: boton }));

beforeEach(() => {
  configMock.demora = 0;
  configMock.forzarError = false;
  reiniciarMock();
  auth.salir();
});

describe('búsqueda del mock', () => {
  const titulos = async (q: string) => (await publicaciones.buscar({ q })).items.map((p) => p.title);

  test('ignora tildes y mayúsculas', async () => {
    expect(await titulos('fotografia')).toEqual(['Kit de luces para fotografía']);
    expect(await titulos('FOTOGRAFÍA')).toEqual(['Kit de luces para fotografía']);
  });

  test('cada palabra debe estar en el título, en cualquier orden', async () => {
    expect(await titulos('concreto mezcladora')).toEqual(['Mezcladora de concreto']);
    expect(await titulos('concreto taladro')).toEqual([]);
  });
});

describe('PATCH /me del mock', () => {
  test('una persona corrige nombre y apellido y la sesión se actualiza', async () => {
    await auth.ingresar('persona@circula.co', 'Circula123');
    const perfil = await auth.corregirPerfil({ name: '  Vale ', lastName: 'Ríos Gil' });
    expect(perfil).toMatchObject({ name: 'Vale', lastName: 'Ríos Gil' });
    expect(obtenerSesion()?.profile).toMatchObject({ name: 'Vale', lastName: 'Ríos Gil' });
    expect((await auth.miPerfil()).name).toBe('Vale');
  });

  test('una empresa corrige su nombre y no puede enviar apellido', async () => {
    await auth.ingresar('empresa@circula.co', 'Circula123');
    expect(await auth.corregirPerfil({ name: 'El Roble SAS' })).toMatchObject({ name: 'El Roble SAS', lastName: null });
    await expect(auth.corregirPerfil({ lastName: 'Gil' })).rejects.toMatchObject({
      estado: 400, codigo: 'VALIDATION', detalles: { fields: { lastName: ['Una empresa no tiene apellido.'] } },
    });
  });

  test('rechaza cuerpo vacío, textos vacíos y de más de 100 caracteres', async () => {
    await auth.ingresar('persona@circula.co', 'Circula123');
    await expect(auth.corregirPerfil({})).rejects.toMatchObject({ estado: 400, codigo: 'VALIDATION' });
    await expect(auth.corregirPerfil({ name: '   ' })).rejects.toMatchObject({ codigo: 'VALIDATION', detalles: { fields: { name: expect.any(Array) } } });
    await expect(auth.corregirPerfil({ lastName: 'a'.repeat(101) })).rejects.toMatchObject({ codigo: 'VALIDATION' });
  });
});

describe('pantallas', () => {
  test('nueva publicación avisa el límite al abrir y deja pausar sin salir del formulario', async () => {
    await abrir('/publicacion/nueva', 'persona@circula.co');
    await escribir('Título', 'Mi taladro');
    expect(await screen.findByText('Ya tienes 1 publicación activa, el máximo para tu cuenta. Pausa una para publicar esta.')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Publicar' }).props.accessibilityState?.disabled).toBe(true);
    await tocar('Pausar «Proyector portátil»');
    await waitFor(() => expect(screen.queryByText(/el máximo para tu cuenta/)).toBeNull());
    expect(screen.getByDisplayValue('Mi taladro')).toBeTruthy();
  });

  test('una empresa cuyo plan no se pudo consultar no queda bloqueada', async () => {
    jest.spyOn(planes, 'miSuscripcion').mockRejectedValue(new Error('sin red'));
    await abrir('/publicacion/nueva', 'empresa@circula.co');
    await escribir('Título', 'Mi taladro');
    expect(screen.queryByText(/el máximo para tu cuenta/)).toBeNull();
    expect(screen.getByRole('button', { name: 'Publicar' }).props.accessibilityState?.disabled).toBeFalsy();
    jest.restoreAllMocks();
  });

  test('el precio queda solo con dígitos y separador de miles', async () => {
    await abrir('/publicacion/nueva', 'empresa@circula.co');
    await escribir('Precio por día (COP)', '50abc.5');
    expect(screen.getByDisplayValue('505')).toBeTruthy();
    await escribir('Precio por día (COP)', '1500000');
    expect(screen.getByDisplayValue('1.500.000')).toBeTruthy();
    expect(screen.getByText('Precio por día, en pesos')).toBeTruthy();
  });

  test('salir con algo escrito pide confirmación', async () => {
    await abrir('/', 'empresa@circula.co');
    await abrir('/publicacion/nueva', 'empresa@circula.co');
    await escribir('Título', 'Mi taladro');
    await tocar('Volver');
    expect(await screen.findByText('¿Salir sin publicar?')).toBeTruthy();
    expect(screen.getByText('Se perderá lo que escribiste.')).toBeTruthy();
    await tocar('Seguir editando');
    await waitFor(() => expect(screen.queryByText('¿Salir sin publicar?')).toBeNull());
    expect(screen.getByDisplayValue('Mi taladro')).toBeTruthy();
    await tocar('Volver');
    await tocar('Salir');
    await waitFor(() => expect(screen).not.toHavePathname('/publicacion/nueva'));
  });

  test('el detalle explica qué pagas, salvo al dueño', async () => {
    await abrir('/publicacion/1', 'persona@circula.co');
    expect(await screen.findByText(/Pagas el alquiler por día, una póliza del 10 % y una tarifa de servicio del 6 %/)).toBeTruthy();
    expect(screen.getByText('La póliza es simulada en esta versión de prueba.')).toBeTruthy();
  });

  test('el dueño no ve qué pagas en su publicación', async () => {
    await abrir('/publicacion/8', 'persona@circula.co');
    expect(await screen.findByText('Esta es tu publicación')).toBeTruthy();
    expect(screen.queryByText('Qué pagas')).toBeNull();
  });

  test('pausar con solicitudes por responder lo advierte', async () => {
    await abrir('/publicaciones', 'empresa@circula.co');
    await tocar('Pausar Mezcladora de concreto');
    expect(await screen.findByText(/solicitud(es)? por responder en esta publicación\. Pausarla no la(s)? cancela/)).toBeTruthy();
  });

  test('corregir mis datos desde Privacidad', async () => {
    await abrir('/privacidad', 'persona@circula.co');
    await escribir('Nombre', 'Vale');
    await escribir('Apellido', '');
    await tocar('Guardar cambios');
    expect(await screen.findByText(/Escribe tu apellido\./)).toBeTruthy();
    await escribir('Apellido', 'Gil');
    await tocar('Guardar cambios');
    expect(await screen.findByText('Tus datos quedaron actualizados.')).toBeTruthy();
    expect(obtenerSesion()?.profile).toMatchObject({ name: 'Vale', lastName: 'Gil' });
    expect(screen.getByText('El correo no se puede cambiar por ahora.')).toBeTruthy();
  });

  test('la empresa corrige solo el nombre de la empresa', async () => {
    await abrir('/privacidad', 'empresa@circula.co');
    expect(screen.queryByLabelText('Apellido')).toBeNull();
    await escribir('Nombre de la empresa', '');
    await tocar('Guardar cambios');
    expect(await screen.findByText(/Escribe el nombre de la empresa\./)).toBeTruthy();
  });

  test('buscar corre solo al dejar de escribir', async () => {
    await abrir('/', 'persona@circula.co');
    await escribir('Buscar objetos', 'fotografia');
    expect(await screen.findByText('1 resultado')).toBeTruthy();
    expect(screen.queryByText('Taladro percutor')).toBeNull();
  });
});
