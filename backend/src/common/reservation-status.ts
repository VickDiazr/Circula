import { ReservationStatus } from '../../generated/prisma/client.js';

export const BLOCKING_STATUSES: ReservationStatus[] = [
  ReservationStatus.ACCEPTED,
  ReservationStatus.PAYMENT_PENDING,
  ReservationStatus.PAID,
  ReservationStatus.DELIVERED,
];

export const ADDRESS_VISIBLE_STATUSES: ReservationStatus[] = [
  ReservationStatus.PAID,
  ReservationStatus.DELIVERED,
  ReservationStatus.RETURNED,
  ReservationStatus.COMPLETED,
];
