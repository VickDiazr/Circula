// Reglas que aplica el backend de ejemplo (las mismas del contrato v2 que debe aplicar el real)
import * as auth from '@/api/auth';
import { configMock, reiniciarMock } from '@/api/mock/servidor';
import * as planes from '@/api/planes';
import * as publicaciones from '@/api/publicaciones';
import * as solicitudes from '@/api/solicitudes';
import { DatosPublicacion, DatosRegistro, Foto } from '@/api/tipos';
import { claveDia } from '@/utilidades/fechas';

const foto: Foto = { uri: 'file:///foto.jpg', nombre: 'foto.jpg', tipo: 'image/jpeg' };

const nueva = (fotos: Foto[] = [foto]): DatosPublicacion => ({
  title: 'Carpa', description: 'Carpa para 4 personas', pricePerDay: 20000, categoryId: 3, zoneId: 1,
  pickupAddress: 'Calle 1 # 2-3', images: fotos,
});

const registro: DatosRegistro = {
  accountType: 'PERSON', name: 'Ana', lastName: 'Gil', email: 'ana@x.co', password: 'Circula123',
  policyVersion: '2026-12', acceptsPolicy: true, isAdult: true,
};

// Día "aaaa-mm-dd" a n días de hoy
function dia(n: number) {
  const f = new Date();
  f.setDate(f.getDate() + n);
  return claveDia(f);
}

beforeEach(() => {
  configMock.demora = 0;
  configMock.forzarError = false;
  reiniciarMock();
  auth.salir();
});

describe('cuenta', () => {
  test('no deja ingresar sin confirmar el correo; al confirmar entra directo', async () => {
    await auth.registrar(registro);
    await expect(auth.ingresar('ana@x.co', 'Circula123')).rejects.toMatchObject({ codigo: 'EMAIL_NOT_VERIFIED' });
    await expect(auth.verificarCorreo('ana@x.co', '000000')).rejects.toMatchObject({ codigo: 'INVALID_CODE', detalles: { attemptsLeft: 4 } });
    await expect(auth.verificarCorreo('ana@x.co', '123456')).resolves.toMatchObject({ role: 'PERSON', emailVerified: true });
  });

  test('pide mayoría de edad y aceptar la política', async () => {
    await expect(auth.registrar({ ...registro, isAdult: false })).rejects.toMatchObject({ codigo: 'VALIDATION' });
  });

  test('muestra los intentos y bloquea al tercero', async () => {
    await expect(auth.ingresar('persona@circula.co', 'mala')).rejects.toMatchObject({ estado: 401, detalles: { attemptsLeft: 2 } });
    await expect(auth.ingresar('persona@circula.co', 'mala')).rejects.toMatchObject({ detalles: { attemptsLeft: 1 } });
    await expect(auth.ingresar('persona@circula.co', 'mala')).rejects.toMatchObject({ estado: 429, codigo: 'ACCOUNT_LOCKED' });
    await expect(auth.ingresar('persona@circula.co', 'Circula123')).rejects.toMatchObject({ codigo: 'ACCOUNT_LOCKED' });
  });

  test('no se elimina la cuenta con un alquiler en curso', async () => {
    await auth.ingresar('persona@circula.co', 'Circula123');
    await expect(auth.eliminarCuenta('Circula123')).rejects.toMatchObject({ codigo: 'ACTIVE_RENTAL' });
  });
});

describe('publicaciones', () => {
  test('exige al menos una foto y máximo 8', async () => {
    await auth.ingresar('empresa@circula.co', 'Circula123');
    await expect(publicaciones.crear(nueva([]))).rejects.toMatchObject({ estado: 400 });
    await expect(publicaciones.crear(nueva(Array(9).fill(foto)))).rejects.toMatchObject({ estado: 400 });
  });

  test('respeta el límite: persona 1 activa', async () => {
    await auth.ingresar('persona@circula.co', 'Circula123');
    await expect(publicaciones.crear(nueva())).rejects.toMatchObject({ estado: 409, codigo: 'PLAN_LIMIT' });
  });

  test('filtra por zona y solo muestra activas', async () => {
    const { items, total } = await publicaciones.buscar({ zoneId: 5 });
    expect(total).toBe(2);
    expect(items.every((p) => p.zone.id === 5)).toBe(true);
  });

  test('no se elimina con un alquiler en curso', async () => {
    await auth.ingresar('camilo@circula.co', 'Circula123');
    // La bicicleta (7) tiene una solicitud aceptada
    await expect(publicaciones.eliminar(7)).rejects.toMatchObject({ codigo: 'ACTIVE_RENTAL' });
  });

  test('la dirección de recogida solo la ve el dueño en el detalle', async () => {
    await auth.ingresar('camila@circula.co', 'Circula123');
    expect((await publicaciones.ver(1)).pickupAddress).toBeUndefined();
    await auth.ingresar('persona@circula.co', 'Circula123');
    expect((await publicaciones.ver(8)).pickupAddress).toBeDefined();
  });
});

describe('solicitudes y pago', () => {
  test('una empresa no puede solicitar', async () => {
    await auth.ingresar('empresa@circula.co', 'Circula123');
    await expect(solicitudes.solicitar(7, dia(10), dia(11), 'PICKUP')).rejects.toMatchObject({ estado: 403 });
  });

  test('la solicitud trae el total desglosado y vence en 24 horas', async () => {
    await auth.ingresar('persona@circula.co', 'Circula123');
    const r = await solicitudes.solicitar(6, dia(20), dia(21), 'SHIPPING');
    expect(r.status).toBe('PENDING');
    expect(r.amounts.totalAmount).toBe(r.amounts.rentalAmount + r.amounts.policyCost + r.amounts.shippingCost + r.amounts.serviceFee);
    expect(r.expiresAt).not.toBeNull();
  });

  test('pago rechazado no cambia el estado; se reintenta y la dirección aparece después de pagar', async () => {
    await auth.ingresar('persona@circula.co', 'Circula123');
    expect((await solicitudes.ver(2)).pickupAddress).toBeUndefined();
    await expect(solicitudes.pagar(2, 'FAIL')).rejects.toMatchObject({ estado: 402 });
    expect((await solicitudes.ver(2)).status).toBe('ACCEPTED');
    const { payment, reservation } = await solicitudes.pagar(2, 'APPROVE');
    expect(payment.status).toBe('APPROVED');
    expect(reservation.status).toBe('PAID');
    expect(reservation.pickupAddress).toBeDefined();
  });

  test('si el banco no responde queda en pago pendiente y se puede reintentar', async () => {
    await auth.ingresar('persona@circula.co', 'Circula123');
    const { reservation } = await solicitudes.pagar(2, 'TIMEOUT');
    expect(reservation.status).toBe('PAYMENT_PENDING');
    expect((await solicitudes.pagar(2, 'APPROVE')).reservation.status).toBe('PAID');
  });

  test('una solicitud se responde una sola vez', async () => {
    await auth.ingresar('empresa@circula.co', 'Circula123');
    await solicitudes.responder(1, true);
    await expect(solicitudes.responder(1, false)).rejects.toMatchObject({ codigo: 'INVALID_STATUS' });
  });

  test('quien alquila cancela antes de pagar (HU 52)', async () => {
    await auth.ingresar('persona@circula.co', 'Circula123');
    expect((await solicitudes.cancelar(1)).status).toBe('CANCELLED');
    await expect(solicitudes.cancelar(5)).rejects.toMatchObject({ codigo: 'INVALID_STATUS' });
  });

  test('entrega la confirma quien alquila y la devolución el dueño (HU 53 y 54)', async () => {
    await auth.ingresar('persona@circula.co', 'Circula123');
    const entregada = await solicitudes.confirmarEntrega(5);
    expect(entregada.status).toBe('DELIVERED');
    expect(entregada.deliveredAt).not.toBeNull();
    await auth.ingresar('empresa@circula.co', 'Circula123');
    await expect(solicitudes.confirmarEntrega(8)).rejects.toMatchObject({ estado: 403 });
    expect((await solicitudes.confirmarDevolucion(8)).status).toBe('RETURNED');
  });

  test('daños solo después de la devolución, y un reporte abierto por tipo', async () => {
    await auth.ingresar('empresa@circula.co', 'Circula123');
    await expect(solicitudes.reportar(1, 'DAMAGE', 'Llegó roto', [])).rejects.toMatchObject({ estado: 409 });
    expect((await solicitudes.reportar(3, 'DAMAGE', 'Una mesa llegó rota', [foto])).status).toBe('OPEN');
    await expect(solicitudes.reportar(3, 'DAMAGE', 'Otra vez', [])).rejects.toMatchObject({ codigo: 'REPORT_EXISTS' });
  });

  test('el dueño ve quién pide y lo que recibe; quien alquila no ve la comisión', async () => {
    await auth.ingresar('persona@circula.co', 'Circula123');
    const recibidas = await solicitudes.mias('owner');
    expect(recibidas[0].renter.name).toBe('Camila Torres');
    expect(recibidas[0].payoutAmount).toBeDefined();
    const enviadas = await solicitudes.mias('renter');
    expect(enviadas.every((s) => s.commissionAmount === undefined)).toBe(true);
  });

  test('el detalle trae los días ocupados sin decir quién alquila', async () => {
    await auth.ingresar('persona@circula.co', 'Circula123');
    const carpa = await publicaciones.ver(4);
    expect(carpa.busyDates).toEqual([{ startDate: dia(9), endDate: dia(11) }]);
    await expect(solicitudes.solicitar(4, dia(10), dia(12), 'PICKUP')).rejects.toMatchObject({ codigo: 'DATES_TAKEN' });
  });
});

describe('planes', () => {
  test('solo las empresas ven su suscripción', async () => {
    await auth.ingresar('persona@circula.co', 'Circula123');
    await expect(planes.miSuscripcion()).rejects.toMatchObject({ estado: 403 });
  });

  test('no deja bajar de plan con más activas que el cupo; pagar sube de plan por 30 días', async () => {
    await auth.ingresar('empresa@circula.co', 'Circula123');
    await expect(planes.cambiar(1)).rejects.toMatchObject({ codigo: 'PLAN_LIMIT' });
    await expect(planes.cambiar(3, 'FAIL')).rejects.toMatchObject({ codigo: 'PAYMENT_FAILED' });
    expect((await planes.miSuscripcion()).plan.code).toBe('INICIAL');
    const r = await planes.cambiar(3, 'APPROVE');
    expect(r.subscription.plan.code).toBe('AVANZADO');
    expect(r.subscription.expiresAt).not.toBeNull();
  });
});
