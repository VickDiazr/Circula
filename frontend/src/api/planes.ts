// Rutas /plans y /me/subscription (solo empresas)
import { pedir } from './cliente';
import { USAR_MOCK } from './config';
import * as mock from './mock/servidor';
import { Plan, Suscripcion } from './tipos';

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

// POST /me/subscription (pago simulado)
export function cambiar(planId: string) {
  if (USAR_MOCK) return mock.cambiarPlan(planId);
  return pedir<{ plan: Plan; endDate: string | null }>('POST', '/me/subscription', { cuerpo: { planId } });
}
