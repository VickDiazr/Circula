import { DeliveryMethod, Role } from '../../generated/prisma/client.js';
import { computeAmounts, countDays } from './amounts.js';

const day = (value: string) => new Date(`${value}T00:00:00Z`);
const rates = { commissionRate: 0.05, serviceFeeRate: 0, policyRate: 0.1, shippingFlatFee: 8000 };
const base = {
  pricePerDay: 35000,
  startDate: day('2026-12-11'),
  endDate: day('2026-12-12'),
  deliveryMethod: DeliveryMethod.PICKUP,
  ownerRole: Role.BUSINESS,
};

describe('computeAmounts', () => {
  it('cuenta el día de inicio y el de fin', () => {
    expect(countDays(day('2026-12-11'), day('2026-12-11'))).toBe(1);
    expect(countDays(day('2026-12-11'), day('2026-12-12'))).toBe(2);
    expect(countDays(day('2026-12-30'), day('2027-01-02'))).toBe(4);
  });

  it('calcula comisión, póliza y total con dueño empresa', () => {
    expect(computeAmounts(base, rates)).toEqual({
      pricePerDay: 35000,
      days: 2,
      rentalAmount: 70000,
      commissionAmount: 3500,
      serviceFee: 0,
      shippingCost: 0,
      policyCost: 7000,
      totalAmount: 77000,
    });
  });

  it('no cobra comisión cuando el dueño es una persona', () => {
    expect(computeAmounts({ ...base, ownerRole: Role.PERSON }, rates).commissionAmount).toBe(0);
  });

  it('cobra el envío fijo solo con SHIPPING', () => {
    expect(computeAmounts({ ...base, deliveryMethod: DeliveryMethod.SHIPPING }, rates)).toMatchObject({ shippingCost: 8000, totalAmount: 85000 });
    expect(computeAmounts(base, rates).shippingCost).toBe(0);
  });

  it('redondea con Math.round y suma la tarifa de servicio', () => {
    const result = computeAmounts({ ...base, pricePerDay: 12345, endDate: day('2026-12-11') }, { ...rates, serviceFeeRate: 0.0333 });
    expect(result.commissionAmount).toBe(Math.round(12345 * 0.05));
    expect(result.serviceFee).toBe(Math.round(12345 * 0.0333));
    expect(result.policyCost).toBe(Math.round(12345 * 0.1));
    expect(result.totalAmount).toBe(result.rentalAmount + result.serviceFee + result.shippingCost + result.policyCost);
  });

  it('nunca deja la comisión por encima del alquiler', () => {
    expect(computeAmounts(base, { ...rates, commissionRate: 1 }).commissionAmount).toBe(70000);
  });
});
