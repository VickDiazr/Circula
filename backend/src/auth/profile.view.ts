import { Business, Person, Plan, Profile } from '../../generated/prisma/client.js';
import { toColombiaIsoOrNull } from '../common/dates.js';
import { StoragePort } from '../storage/storage.port.js';

export type ProfileRecord = Profile & { person: Person | null; business: (Business & { plan: Plan }) | null };

export const profileInclude = { person: true, business: { include: { plan: true } } } as const;

export interface ProfileView {
  id: number;
  role: string;
  name: string;
  lastName: string | null;
  email: string;
  emailVerified: boolean;
  avatarUrl: string | null;
  plan: { code: string; name: string; maxActiveListings: number | null; expiresAt: string | null } | null;
}

export async function toProfileView(profile: ProfileRecord, storage: StoragePort): Promise<ProfileView> {
  return {
    id: profile.id,
    role: profile.role,
    name: profile.name,
    lastName: profile.role === 'PERSON' ? (profile.person?.lastName ?? null) : null,
    email: profile.email,
    emailVerified: profile.emailVerifiedAt !== null,
    avatarUrl: profile.avatarKey ? await storage.signedUrl(profile.avatarKey) : null,
    plan: profile.business
      ? {
          code: profile.business.plan.code,
          name: profile.business.plan.name,
          maxActiveListings: profile.business.plan.maxActiveListings,
          expiresAt: toColombiaIsoOrNull(profile.business.planExpiresAt),
        }
      : null,
  };
}
