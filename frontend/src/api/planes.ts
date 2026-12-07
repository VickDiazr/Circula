// Rutas /plans y /me/subscription (solo empresas)
import { nuevaClavePago, pedir } from './cliente';
import { USAR_MOCK } from './config';
import * as mock from './mock/servidor';
import { Pago, Plan, ResultadoSimulado, Suscripcion } from './tipos';

// GET /plans
export function ver() {
  if (USAR_MOCK) return mock.verPlanes();
  return pedir<Plan[]>('GET', '/plans');
}

// GET /me/subscription
export function miSuscripcion() {
  if (USAR_MOCK) return mock.verSuscripcion();
  return pedir<Suscripcion>('GET', '/me/subscription');
}

// POST /me/subscription (HU 33 y 55). Pago simulado; el plan gratuito no cobra (payment en null).
export function cambiar(planId: number, resultado: ResultadoSimulado = 'APPROVE') {
  const clave = nuevaClavePago();
  if (USAR_MOCK) return mock.cambiarPlan(planId, resultado, clave);
  return pedir<{ payment: Pago | null; subscription: Suscripcion }>('POST', '/me/subscription', {
    cuerpo: { planId, simulateResult: resultado },
    encabezados: { 'Idempotency-Key': clave },
  });
}
