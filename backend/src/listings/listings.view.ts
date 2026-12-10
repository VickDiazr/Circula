import { Prisma } from '../../generated/prisma/client.js';
import { toColombiaIso, toDateOnly } from '../common/dates.js';
import { StoragePort } from '../storage/storage.port.js';

export const cardInclude = {
  owner: true,
  category: true,
  zone: true,
  images: { where: { sortOrder: 0 }, take: 1 },
} satisfies Prisma.ListingInclude;

export const detailInclude = {
  owner: true,
  category: true,
  zone: true,
  images: { orderBy: { sortOrder: 'asc' } },
} satisfies Prisma.ListingInclude;

export type ListingCardRecord = Prisma.ListingGetPayload<{ include: typeof cardInclude }>;
export type ListingDetailRecord = Prisma.ListingGetPayload<{ include: typeof detailInclude }>;

export async function coverUrl(images: { objectKey: string; sortOrder: number }[], storage: StoragePort): Promise<string | null> {
  const cover = images.find((image) => image.sortOrder === 0);
  return cover ? storage.signedUrl(cover.objectKey) : null;
}

export async function toCard(listing: ListingCardRecord, storage: StoragePort) {
  return {
    id: listing.id,
    title: listing.title,
    pricePerDay: listing.pricePerDay,
    category: { id: listing.category.id, name: listing.category.name },
    zone: { id: listing.zone.id, name: listing.zone.name },
    coverImageUrl: await coverUrl(listing.images, storage),
    owner: { id: listing.owner.id, name: listing.owner.name, type: listing.owner.role },
  };
}

export async function toDetail(
  listing: ListingDetailRecord,
  busy: { startDate: Date; endDate: Date }[],
  includeAddress: boolean,
  storage: StoragePort,
) {
  const images = await Promise.all(listing.images.map((image) => storage.signedUrl(image.objectKey)));
  return {
    id: listing.id,
    title: listing.title,
    pricePerDay: listing.pricePerDay,
    category: { id: listing.category.id, name: listing.category.name },
    zone: { id: listing.zone.id, name: listing.zone.name },
    coverImageUrl: await coverUrl(listing.images, storage),
    owner: { id: listing.owner.id, name: listing.owner.name, type: listing.owner.role },
    description: listing.description,
    status: listing.status,
    images,
    busyDates: busy.map((range) => ({ startDate: toDateOnly(range.startDate), endDate: toDateOnly(range.endDate) })),
    ...(includeAddress ? { pickupAddress: listing.pickupAddress } : {}),
  };
}

export async function toOwnCard(listing: ListingCardRecord, storage: StoragePort) {
  return {
    id: listing.id,
    title: listing.title,
    pricePerDay: listing.pricePerDay,
    status: listing.status,
    coverImageUrl: await coverUrl(listing.images, storage),
    createdAt: toColombiaIso(listing.createdAt),
  };
}
