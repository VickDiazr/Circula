// Pruebas de pantallas: montan la app real (rutas de src/app) con los datos de ejemplo
// y la usan como una persona: escribir, tocar y revisar lo que aparece.
// Son las mismas acciones de la guía de revisión, una por flujo.
import { fireEvent, renderRouter, screen } from 'expo-router/testing-library';
import * as auth from '@/api/auth';
import { configMock, reiniciarMock } from '@/api/mock/servidor';

// Las fuentes no hacen falta en las pruebas
jest.mock('expo-font', () => ({ useFonts: () => [true, null], isLoaded: () => true, loadAsync: async () => {} }));

// Abre la app en una ruta, con o sin sesión
async function abrir(ruta: string, correo?: string) {
  if (correo) await auth.ingresar(correo, 'Circula123');
  await renderRouter('src/app', { initialUrl: ruta });
}

const escribir = async (etiqueta: string, texto: string) =>
  fireEvent.changeText(await screen.findByLabelText(etiqueta), texto);
const tocar = async (boton: string) => fireEvent.press(await screen.findByRole('button', { name: boton }));

beforeEach(() => {
  configMock.demora = 0;
  reiniciarMock();
  auth.salir();
});

test('HU 1: crear cuenta con campos vacíos muestra los errores', async () => {
  await abrir('/registro');
  await tocar('Crear cuenta');
  // Los errores salen debajo de cada campo, con un ⚠ delante
  expect(await screen.findByText(/Escribe tu correo\./)).toBeTruthy();
  expect(screen.getByText(/Debes aceptar los términos/)).toBeTruthy();
});

test('HU 2: ingresar con una contraseña mala muestra un error', async () => {
  await abrir('/ingresar');
  await escribir('Correo electrónico', 'persona@circula.co');
  await escribir('Contraseña', 'mala12345');
  await tocar('Ingresar');
  expect(await screen.findByText(/Correo o contraseña incorrectos. Te quedan 2 intentos/)).toBeTruthy();
});

test('HU 5: publicar sin datos muestra los errores', async () => {
  await abrir('/publicacion/nueva', 'empresa@circula.co');
  await tocar('Publicar');
  expect(await screen.findByText(/Escribe el precio\./)).toBeTruthy();
});

test('HU 10: la empresa acepta una solicitud', async () => {
  await abrir('/solicitud/1?lado=recibida', 'empresa@circula.co');
  await tocar('Aceptar la solicitud de Mezcladora de concreto');
  expect((await screen.findAllByText('Esperando el pago')).length).toBeGreaterThan(0);
});

test('HU 11: un pago rechazado se puede reintentar y aprobar', async () => {
  await abrir('/pago/2', 'persona@circula.co');
  await escribir('Número de la tarjeta', '4242424242420000');
  await escribir('Nombre en la tarjeta', 'Valentina Ríos');
  await escribir('Vence', '1230');
  await escribir('Código de seguridad', '123');
  await tocar('Pagar $58.000');
  expect(await screen.findByText('Pago rechazado')).toBeTruthy();

  await tocar('Intentar de nuevo');
  await escribir('Número de la tarjeta', '4242424242424242');
  await tocar('Pagar $58.000');
  expect(await screen.findByText('Pago aprobado')).toBeTruthy();
});

test('HU 33: pagar un plan con tarjeta; si se rechaza se reintenta', async () => {
  await abrir('/pago-plan/3', 'empresa@circula.co');
  await escribir('Número de la tarjeta', '4242424242420000');
  await escribir('Nombre en la tarjeta', 'Alquileres El Roble');
  await escribir('Vence', '1230');
  await escribir('Código de seguridad', '123');
  await tocar('Pagar $172.900');
  expect(await screen.findByText('Pago rechazado')).toBeTruthy();

  await tocar('Intentar de nuevo');
  await escribir('Número de la tarjeta', '4242424242424242');
  await tocar('Pagar $172.900');
  expect(await screen.findByText(/Ahora tienes el plan Avanzado/)).toBeTruthy();
});

// Va al final: después de buscar, el enrutador de pruebas deja en blanco la siguiente pantalla con sesión
test('HU 8: buscar "carpa" en Explorar deja solo la carpa', async () => {
  await abrir('/', 'persona@circula.co');
  await escribir('Buscar objetos', 'carpa');
  fireEvent(screen.getByLabelText('Buscar objetos'), 'submitEditing');
  expect(await screen.findByText('1 resultado')).toBeTruthy();
  expect(screen.queryByText('Taladro percutor')).toBeNull();
});
