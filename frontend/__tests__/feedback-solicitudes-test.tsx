import { router } from 'expo-router';
import { act } from 'react';
import { fireEvent, renderRouter, screen, waitFor } from 'expo-router/testing-library';
import * as auth from '@/api/auth';
import { configMock, reiniciarMock } from '@/api/mock/servidor';

jest.mock('expo-font', () => ({ useFonts: () => [true, null], isLoaded: () => true, loadAsync: async () => {} }));

async function abrir(ruta: string, correo: string) {
  await auth.ingresar(correo, 'Circula123');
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

test('después de pagar, "Ver seguimiento" termina en la pestaña Solicitudes', async () => {
  await abrir('/', 'persona@circula.co');
  expect(screen).toHavePathname('/');
  await act(async () => router.push('/pago/2'));
  await escribir('Número de la tarjeta', '4242424242424242');
  await escribir('Nombre en la tarjeta', 'Valentina Ríos');
  await escribir('Vence', '1230');
  await escribir('Código de seguridad', '123');
  await tocar('Pagar $58.000');
  await tocar('Ver seguimiento');
  expect(await screen.findByText('Mis solicitudes')).toBeTruthy();
  expect(screen).toHavePathname('/solicitudes');
});

test('el seguimiento de una solicitud pagada explica cómo funciona la devolución', async () => {
  await abrir('/solicitud/5?lado=enviada', 'persona@circula.co');
  expect(await screen.findByText('Cómo funciona la devolución')).toBeTruthy();
});

test('solicitar muestra que no hay depósito aunque no se hayan elegido fechas', async () => {
  await abrir('/solicitar/1', 'persona@circula.co');
  expect(await screen.findByText(/No hay depósito. Solo pagas si el dueño acepta tu solicitud./)).toBeTruthy();
});

test('tocar "Alquileres completados" abre Solicitudes en el Historial', async () => {
  await abrir('/perfil', 'persona@circula.co');
  fireEvent.press(await screen.findByRole('button', { name: /Alquileres completados/ }));
  expect(await screen.findByText('Mis solicitudes')).toBeTruthy();
  expect(screen).toHavePathname('/solicitudes');
  expect(screen.getByRole('tab', { name: 'Historial' }).props.accessibilityState?.selected).toBe(true);
});
