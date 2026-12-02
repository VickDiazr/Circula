// Costos de un alquiler. Póliza de ejemplo: 10 % del precio. Sin envío en el MVP.
// El backend confirma el valor final; aquí se usa para mostrar el estimado.
import { diasEntre } from './fechas';

export const POLIZA = 0.1;

export function calcularCostos(precioDia: number, inicio: string, fin: string) {
  const dias = diasEntre(inicio, fin);
  const price = precioDia * dias;
  const policyCost = Math.round(price * POLIZA);
  const shippingCost = 0;
  return { dias, price, policyCost, shippingCost, total: price + policyCost + shippingCost };
}
