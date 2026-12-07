import { DeliveryMethod, Role } from '../../generated/prisma/client.js';

export interface AmountRates {
  commissionRate: number;
  serviceFeeRate: number;
  policyRate: number;
  shippingFlatFee: number;
}

export interface AmountInput {
  pricePerDay: number;
  startDate: Date;
  endDate: Date;
  deliveryMethod: DeliveryMethod;
  ownerRole: Role;
}

export interface Amounts {
  pricePerDay: number;
  days: number;
  rentalAmount: number;
  commissionAmount: number;
  serviceFee: number;
  shippingCost: number;
  policyCost: number;
  totalAmount: number;
}

const DAY_MS = 86_400_000;

export function countDays(startDate: Date, endDate: Date): number {
  return Math.round((endDate.getTime() - startDate.getTime()) / DAY_MS) + 1;
}

export function computeAmounts(input: AmountInput, rates: AmountRates): Amounts {
  const days = countDays(input.startDate, input.endDate);
  const rentalAmount = input.pricePerDay * days;
  const commissionAmount =
    input.ownerRole === Role.BUSINESS ? Math.min(rentalAmount, Math.round(rentalAmount * rates.commissionRate)) : 0;
  const serviceFee = Math.round(rentalAmount * rates.serviceFeeRate);
  const policyCost = Math.round(rentalAmount * rates.policyRate);
  const shippingCost = input.deliveryMethod === DeliveryMethod.SHIPPING ? rates.shippingFlatFee : 0;
  return {
    pricePerDay: input.pricePerDay,
    days,
    rentalAmount,
    commissionAmount,
    serviceFee,
    shippingCost,
    policyCost,
    totalAmount: rentalAmount + serviceFee + shippingCost + policyCost,
  };
}
