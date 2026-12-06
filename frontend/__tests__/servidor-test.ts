// Reglas que aplica el backend de ejemplo (las mismas que debe aplicar el real)
import * as auth from '@/api/auth';
import { configMock, reiniciarMock } from '@/api/mock/servidor';
import * as planes from '@/api/planes';
import * as publicaciones from '@/api/publicaciones';
import * as solicitudes from '@/api/solicitudes';
import { DatosPublicacion, Foto } from '@/api/tipos';

const foto: Foto = { uri: 'file:///foto.jpg', nombre: 'foto.jpg', tipo: 'image/jpeg' };

const nueva = (fotos: Foto[] = [foto]): DatosPublicacion => ({
  name: 'Carpa', description: 'Carpa para 4 personas', price: 20000, categoryId: 3,
  generalLocation: 'Suba, Bogotá', preciseLocation: 'Calle 1 # 2-3', images: fotos,
});

// Fecha ISO a n días de hoy
function enDias(n: number) {
  const f = new Date();
  f.setHours(12, 0, 0, 0);
  f.setDate(f.getDate() + n);
  return f.toISOString();
}

beforeEach(() => {
  configMock.demora = 0;
  configMock.forzarError = false;
  reiniciarMock();
  auth.salir();
});

describe('cuenta', () => {
  test('no deja ingresar sin confirmar el correo', async () => {
    await auth.registrar({ name: 'Ana', lastName: 'Gil', personalId: '1', email: 'ana@x.co', password: 'Circula123', role: 'PERSON' });
    await expect(auth.ingresar('ana@x.co', 'Circula123')).rejects.toMatchObject({ codigo: 'EMAIL_NOT_VERIFIED' });
    await auth.verificarCorreo('ana@x.co', '123456');
    await expect(auth.ingresar('ana@x.co', 'Circula123')).resolves.toMatchObject({ role: 'PERSON' });
  });

  test('credenciales incorrectas dan 401', async () => {
    await expect(auth.ingresar('persona@circula.co', 'mala')).rejects.toMatchObject({ estado: 401 });
  });
});

describe('publicaciones', () => {
  test('exige al menos una foto y máximo 8', async () => {
    await auth.ingresar('empresa@circula.co', 'Circula123');
    await expect(publicaciones.crear(nueva([]))).rejects.toMatchObject({ estado: 400 });
    await expect(publicaciones.crear(nueva(Array(9).fill(foto)))).rejects.toMatchObject({ estado: 400 });
  });

  test('respeta el límite del plan', async () => {
    // La persona 1 ya tiene 1 publicación activa y su límite es 1
    await auth.ingresar('persona@circula.co', 'Circula123');
    await expect(publicaciones.crear(nueva())).rejects.toMatchObject({ estado: 409, codigo: 'PLAN_LIMIT' });
  });

  test('pausada no aparece en la búsqueda', async () => {
    const { items } = await publicaciones.buscar({});
    expect(items.some((p) => p.status === 'PAUSED')).toBe(false);
  });

  test('no se elimina con un alquiler en curso', async () => {
    await auth.ingresar('camilo@circula.co', 'Circula123');
    // La bicicleta (7) tiene una solicitud aceptada
    await expect(publicaciones.eliminar(7)).rejects.toMatchObject({ codigo: 'ACTIVE_RENTAL' });
  });

  test('la ubicación exacta solo la ve el dueño', async () => {
    await auth.ingresar('camila@circula.co', 'Circula123');
    expect((await publicaciones.ver(1)).preciseLocation).toBeUndefined();
    // Valentina: la suya (8) y la bicicleta que le aceptaron (7)
    await auth.ingresar('persona@circula.co', 'Circula123');
    expect((await publicaciones.ver(8)).preciseLocation).toBeDefined();
    expect((await publicaciones.ver(7)).preciseLocation).toBeDefined();
  });
});

describe('solicitudes y pago', () => {
  test('una empresa no puede solicitar', async () => {
    await auth.ingresar('empresa@circula.co', 'Circula123');
    await expect(publicaciones.solicitar(7, enDias(10), enDias(11))).rejects.toMatchObject({ estado: 403 });
  });

  test('pago fallido no cambia el estado y se puede reintentar', async () => {
    await auth.ingresar('persona@circula.co', 'Circula123');
    await expect(solicitudes.pagar(2, 'FAIL')).rejects.toMatchObject({ estado: 402 });
    const pagada = await solicitudes.pagar(2, 'SUCCESS');
    expect(pagada.status).toBe('PAID');
    // Pagar otra vez no cobra doble: devuelve la misma referencia
    expect((await solicitudes.pagar(2, 'SUCCESS')).paymentRef).toBe(pagada.paymentRef);
  });

  test('una solicitud se responde una sola vez', async () => {
    await auth.ingresar('empresa@circula.co', 'Circula123');
    await solicitudes.responder(1, true);
    await expect(solicitudes.responder(1, false)).rejects.toMatchObject({ codigo: 'INVALID_STATUS' });
  });

  test('el reporte solo se hace cuando el alquiler terminó', async () => {
    await auth.ingresar('empresa@circula.co', 'Circula123');
    await expect(solicitudes.reportar(1, 'DAMAGE', 'Llegó roto', [])).rejects.toMatchObject({ estado: 409 });
    const reporte = await solicitudes.reportar(3, 'DAMAGE', 'Una mesa llegó rota', [foto]);
    expect(reporte.status).toBe('OPEN');
  });
});

describe('planes', () => {
  test('solo las empresas ven su suscripción', async () => {
    await auth.ingresar('persona@circula.co', 'Circula123');
    await expect(planes.miSuscripcion()).rejects.toMatchObject({ estado: 403 });
  });

  test('no deja bajar de plan con más activas que el límite', async () => {
    await auth.ingresar('empresa@circula.co', 'Circula123');
    await expect(planes.cambiar('gratuito')).rejects.toMatchObject({ codigo: 'PLAN_LIMIT' });
    await expect(planes.cambiar('avanzado')).resolves.toMatchObject({ plan: { id: 'avanzado' } });
  });
});

describe('propuestas al back', () => {
  test('el detalle trae los días ocupados sin decir quién alquila', async () => {
    await auth.ingresar('persona@circula.co', 'Circula123');
    const carpa = await publicaciones.ver(4);
    expect(carpa.busyDates).toEqual([{ startDate: enDias(9), endDate: enDias(11) }]);
    await expect(publicaciones.solicitar(4, enDias(10), enDias(12))).rejects.toMatchObject({ codigo: 'DATES_TAKEN' });
  });

  test('las solicitudes recibidas traen el nombre de quien pide', async () => {
    await auth.ingresar('persona@circula.co', 'Circula123');
    const recibidas = await solicitudes.mias('received');
    expect(recibidas[0].renterName).toBe('Camila Torres');
  });
});
