import { contarPendientes, enHistorial, etiquetaSolicitud, ordenarSolicitudes } from '@/utilidades/estadosSolicitud';

describe('estados de una solicitud', () => {
  test('pendiente: al dueño le toca responder', () => {
    expect(etiquetaSolicitud('PENDING', 'recibida').tipo).toBe('actuar');
    expect(etiquetaSolicitud('PENDING', 'enviada').tipo).toBe('espera');
  });

  test('aceptada: a quien alquila le toca pagar', () => {
    expect(etiquetaSolicitud('ACCEPTED', 'enviada').tipo).toBe('actuar');
    expect(etiquetaSolicitud('ACCEPTED', 'recibida').tipo).toBe('pendiente');
  });

  test('pagada: quien alquila confirma la entrega; entregada: el dueño confirma la devolución', () => {
    expect(etiquetaSolicitud('PAID', 'enviada').tipo).toBe('actuar');
    expect(etiquetaSolicitud('DELIVERED', 'recibida').tipo).toBe('actuar');
    expect(contarPendientes([{ status: 'PAID' }], [{ status: 'DELIVERED' }, { status: 'PENDING' }])).toBe(3);
  });

  test('vencidas y completadas van al historial', () => {
    expect(enHistorial('EXPIRED')).toBe(true);
    expect(enHistorial('COMPLETED')).toBe(true);
    expect(enHistorial('RETURNED')).toBe(false);
  });

  test('primero las que piden algo, luego las más nuevas', () => {
    const lista = [
      { id: 1, status: 'PAID' as const },
      { id: 2, status: 'PENDING' as const },
      { id: 3, status: 'REJECTED' as const },
    ];
    expect(ordenarSolicitudes(lista, 'recibida').map((s) => s.id)).toEqual([2, 3, 1]);
  });
});
