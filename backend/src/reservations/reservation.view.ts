import { Prisma } from '../../generated/prisma/client.js';
import { toColombiaIso, toColombiaIsoOrNull, toDateOnly } from '../common/dates.js';
import { ADDRESS_VISIBLE_STATUSES } from '../common/reservation-status.js';
import { StoragePort } from '../storage/storage.port.js';

export const reservationInclude = {
  listing: { include: { owner: true, images: { where: { sortOrder: 0 }, take: 1 } } },
  renter: { include: { profile: true } },
} satisfies Prisma.ReservationInclude;

export type ReservationRecord = Prisma.ReservationGetPayload<{ include: typeof reservationInclude }>;

export async function toReservationView(reservation: ReservationRecord, viewerId: number, storage: StoragePort) {
  const { listing, renter } = reservation;
  const viewerIsOwner = listing.ownerId === viewerId;
  const cover = listing.images[0];
  return {
    id: reservation.id,
    status: reservation.status,
    startDate: toDateOnly(reservation.startDate),
    endDate: toDateOnly(reservation.endDate),
    deliveryMethod: reservation.deliveryMethod,
    listing: {
      id: listing.id,
      title: listing.title,
      coverImageUrl: cover ? await storage.signedUrl(cover.objectKey) : null,
    },
    renter: { id: renter.profileId, name: `${renter.profile.name} ${renter.lastName}`.trim() },
    owner: { id: listing.owner.id, name: listing.owner.name, type: listing.owner.role },
    amounts: {
      pricePerDay: reservation.pricePerDay,
      days: Math.round((reservation.endDate.getTime() - reservation.startDate.getTime()) / 86_400_000) + 1,
      rentalAmount: reservation.rentalAmount,
      serviceFee: reservation.serviceFee,
      shippingCost: reservation.shippingCost,
      policyCost: reservation.policyCost,
      totalAmount: reservation.totalAmount,
    },
    ...(viewerIsOwner
      ? {
          commissionAmount: reservation.commissionAmount,
          payoutAmount: reservation.rentalAmount - reservation.commissionAmount,
        }
      : {}),
    ...(!viewerIsOwner && ADDRESS_VISIBLE_STATUSES.includes(reservation.status) ? { pickupAddress: listing.pickupAddress } : {}),
    expiresAt: toColombiaIsoOrNull(reservation.expiresAt),
    deliveredAt: toColombiaIsoOrNull(reservation.deliveredAt),
    returnedAt: toColombiaIsoOrNull(reservation.returnedAt),
    createdAt: toColombiaIso(reservation.createdAt),
    updatedAt: toColombiaIso(reservation.updatedAt),
  };
}
