// Montos de un alquiler, como los calcula el servidor (contrato v2, sección "Montos").
// Tarifas acordadas por el equipo (8 dic); deben coincidir con las variables del back. El valor real lo manda el back en "amounts".
import { MetodoEntrega, Montos } from '@/api/tipos';
import { diasEntre } from './fechas';

export const TARIFAS_EJEMPLO = {
  poliza: 0.1, // 10 % del alquiler
  envio: 0, // valor fijo del envío: 0 mientras no se decida
  servicio: 0.06, // tarifa de servicio: 6 % del alquiler, la paga quien alquila
  comision: 0.08, // 8 %, solo alquileres de empresa; la ve solo el dueño
};

export function calcularMontos(pricePerDay: number, inicio: string, fin: string, metodo: MetodoEntrega): Montos {
  const days = diasEntre(inicio, fin);
  const rentalAmount = pricePerDay * days;
  const serviceFee = Math.round(rentalAmount * TARIFAS_EJEMPLO.servicio);
  const policyCost = Math.round(rentalAmount * TARIFAS_EJEMPLO.poliza);
  const shippingCost = metodo === 'SHIPPING' ? TARIFAS_EJEMPLO.envio : 0;
  return {
    pricePerDay, days, rentalAmount, serviceFee, shippingCost, policyCost,
    totalAmount: rentalAmount + serviceFee + shippingCost + policyCost,
  };
}

// Comisión: solo si el dueño es empresa (RNF 26); entre personas es 0
export function calcularComision(rentalAmount: number, duenoEsEmpresa: boolean) {
  return duenoEsEmpresa ? Math.round(rentalAmount * TARIFAS_EJEMPLO.comision) : 0;
}
