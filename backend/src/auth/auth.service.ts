import { Inject, Injectable } from '@nestjs/common';
import { AccountStatus, Prisma, ReservationStatus, Role } from '../../generated/prisma/client.js';
import { AuditService } from '../audit/audit.service.js';
import { Errors } from '../common/app-error.js';
import { BLOCKING_STATUSES } from '../common/reservation-status.js';
import { AppConfig } from '../config/config.js';
import { APP_CONFIG } from '../config/config.module.js';
import { MailService } from '../mail/mail.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { StoragePort } from '../storage/storage.port.js';
import { AccountType } from './account-type.js';
import { DeleteAccountDto, LoginDto, RegisterDto, ResendCodeDto, UpdateProfileDto, VerifyEmailDto } from './dto/auth.dto.js';
import { hashCode, newVerificationCode, safeEqual, sha256 } from './crypto.js';
import { PasswordsService } from './passwords.service.js';
import { profileInclude, ProfileView, toProfileView } from './profile.view.js';
import { TokensService, TokenPair } from './tokens.service.js';

export interface Session extends TokenPair {
  profile: ProfileView;
}

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly passwords: PasswordsService,
    private readonly tokens: TokensService,
    private readonly mail: MailService,
    private readonly audit: AuditService,
    private readonly storage: StoragePort,
    @Inject(APP_CONFIG) private readonly config: AppConfig,
  ) {}

  async register(dto: RegisterDto): Promise<{ id: number; email: string; status: AccountStatus }> {
    if (dto.policyVersion !== this.config.policyVersion) {
      throw Errors.validation(undefined, { fields: { policyVersion: ['La versión de la política no es la vigente.'] } });
    }
    if (await this.prisma.profile.findUnique({ where: { email: dto.email }, select: { id: true } })) throw Errors.emailTaken();

    const isPerson = dto.accountType === AccountType.PERSON;
    let freePlanId = 0;
    if (!isPerson) {
      const plan = await this.prisma.plan.findUnique({ where: { code: 'FREE' }, select: { id: true } });
      if (!plan) throw new Error('Falta el plan FREE: ejecuta el seed de la base de datos.');
      freePlanId = plan.id;
    }

    const passwordHash = await this.passwords.hash(dto.password);
    let profile: { id: number; email: string; status: AccountStatus };
    try {
      profile = await this.prisma.profile.create({
        data: {
          email: dto.email,
          passwordHash,
          name: dto.name,
          role: isPerson ? Role.PERSON : Role.BUSINESS,
          person: isPerson ? { create: { lastName: dto.lastName ?? '' } } : undefined,
          business: isPerson ? undefined : { create: { planId: freePlanId } },
          consents: { create: { policyVersion: dto.policyVersion, adultConfirmed: true } },
        },
        select: { id: true, email: true, status: true },
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') throw Errors.emailTaken();
      throw error;
    }

    const code = newVerificationCode();
    await this.prisma.emailVerificationCode.create({
      data: { profileId: profile.id, codeHash: hashCode(profile.id, code), expiresAt: this.codeExpiry() },
    });
    await this.audit.log({ actorId: profile.id, action: 'REGISTER', entity: 'profile', entityId: profile.id, metadata: { accountType: dto.accountType } });
    await this.mail.sendVerificationCode(profile.email, code);
    return profile;
  }

  async verifyEmail(dto: VerifyEmailDto): Promise<Session> {
    const profile = await this.prisma.profile.findUnique({ where: { email: dto.email } });
    if (!profile || profile.status !== AccountStatus.PENDING_VERIFICATION) throw Errors.codeExpired();

    const now = new Date();
    const record = await this.prisma.emailVerificationCode.findFirst({
      where: { profileId: profile.id, usedAt: null },
      orderBy: { id: 'desc' },
    });
    if (!record || record.expiresAt <= now || record.attempts >= this.config.codeMaxAttempts) throw Errors.codeExpired();

    if (!safeEqual(record.codeHash, hashCode(profile.id, dto.code))) {
      const updated = await this.prisma.emailVerificationCode.update({ where: { id: record.id }, data: { attempts: { increment: 1 } } });
      throw Errors.invalidCode(Math.max(0, this.config.codeMaxAttempts - updated.attempts));
    }

    const claimed = await this.prisma.$transaction(async (tx) => {
      const used = await tx.emailVerificationCode.updateMany({ where: { id: record.id, usedAt: null }, data: { usedAt: now } });
      if (used.count !== 1) return false;
      await tx.profile.update({ where: { id: profile.id }, data: { status: AccountStatus.ACTIVE, emailVerifiedAt: now } });
      return true;
    });
    if (!claimed) throw Errors.codeExpired();

    await this.audit.log({ actorId: profile.id, action: 'EMAIL_VERIFIED', entity: 'profile', entityId: profile.id });
    return this.session(profile.id);
  }

  async resendCode(dto: ResendCodeDto): Promise<void> {
    const profile = await this.prisma.profile.findUnique({ where: { email: dto.email }, select: { id: true, email: true, status: true } });
    if (!profile || profile.status !== AccountStatus.PENDING_VERIFICATION) return;

    const now = Date.now();
    const recent = await this.prisma.emailVerificationCode.findMany({
      where: { profileId: profile.id, createdAt: { gt: new Date(now - 3_600_000) } },
      orderBy: { createdAt: 'asc' },
      select: { createdAt: true },
    });
    const last = recent.at(-1);
    if (last) {
      const wait = (last.createdAt.getTime() + this.config.codeResendIntervalSeconds * 1000 - now) / 1000;
      if (wait > 0) throw Errors.tooManyRequests(wait);
    }
    if (recent.length >= this.config.codeResendMaxPerHour) {
      throw Errors.tooManyRequests((recent[0].createdAt.getTime() + 3_600_000 - now) / 1000);
    }

    const code = newVerificationCode();
    await this.prisma.$transaction([
      this.prisma.emailVerificationCode.updateMany({
        where: { profileId: profile.id, usedAt: null, expiresAt: { gt: new Date(now) } },
        data: { expiresAt: new Date(now) },
      }),
      this.prisma.emailVerificationCode.create({
        data: { profileId: profile.id, codeHash: hashCode(profile.id, code), expiresAt: this.codeExpiry() },
      }),
    ]);
    await this.audit.log({ actorId: profile.id, action: 'CODE_RESENT', entity: 'profile', entityId: profile.id });
    await this.mail.sendVerificationCode(profile.email, code);
  }

  async login(dto: LoginDto): Promise<Session> {
    const profile = await this.prisma.profile.findUnique({ where: { email: dto.email } });
    if (!profile || profile.status === AccountStatus.DELETED) {
      await this.passwords.verifyAgainstDummy(dto.password);
      await this.audit.log({ action: 'LOGIN_FAILED', entity: 'profile', metadata: { reason: 'UNKNOWN_ACCOUNT' } });
      throw Errors.invalidCredentials();
    }

    const now = new Date();
    if (profile.lockedUntil && profile.lockedUntil > now) {
      throw Errors.accountLocked((profile.lockedUntil.getTime() - now.getTime()) / 1000);
    }
    const lockExpired = profile.lockedUntil !== null;

    if (!(await this.passwords.verify(profile.passwordHash, dto.password))) {
      const attempts = await this.registerFailedLogin(profile.id, now);
      const attemptsLeft = Math.max(0, this.config.loginMaxAttempts - attempts);
      await this.audit.log({
        actorId: profile.id,
        action: attempts === this.config.loginMaxAttempts ? 'LOGIN_LOCKED' : 'LOGIN_FAILED',
        entity: 'profile',
        entityId: profile.id,
        metadata: { attemptsLeft },
      });
      throw Errors.invalidCredentials(attemptsLeft);
    }

    if (profile.failedLoginAttempts !== 0 || lockExpired) {
      await this.prisma.profile.update({ where: { id: profile.id }, data: { failedLoginAttempts: 0, lockedUntil: null } });
    }
    if (profile.status === AccountStatus.PENDING_VERIFICATION) throw Errors.emailNotVerified();

    await this.audit.log({ actorId: profile.id, action: 'LOGIN_OK', entity: 'profile', entityId: profile.id });
    return this.session(profile.id);
  }

  async refresh(refreshToken: string): Promise<TokenPair> {
    const now = new Date();
    const record = await this.prisma.refreshToken.findUnique({ where: { tokenHash: sha256(refreshToken) }, include: { profile: true } });
    if (!record || record.revokedAt || record.expiresAt <= now || record.profile.status !== AccountStatus.ACTIVE) throw Errors.unauthorized();

    const revoked = await this.prisma.refreshToken.updateMany({ where: { id: record.id, revokedAt: null }, data: { revokedAt: now } });
    if (revoked.count !== 1) throw Errors.unauthorized();
    return this.tokens.issue(record.profile);
  }

  async logout(profileId: number, refreshToken: string): Promise<void> {
    await this.prisma.refreshToken.updateMany({
      where: { tokenHash: sha256(refreshToken), profileId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }

  async me(profileId: number): Promise<ProfileView> {
    const profile = await this.prisma.profile.findUnique({ where: { id: profileId }, include: profileInclude });
    if (!profile) throw Errors.unauthorized();
    return toProfileView(profile, this.storage);
  }

  async updateMe(profileId: number, dto: UpdateProfileDto): Promise<ProfileView> {
    const profile = await this.prisma.profile.findUnique({ where: { id: profileId } });
    if (!profile || profile.status === AccountStatus.DELETED) throw Errors.unauthorized();
    if (dto.name === undefined && dto.lastName === undefined) {
      throw Errors.validation(undefined, { fields: { name: ['Envía al menos el nombre o el apellido.'] } });
    }
    if (dto.lastName !== undefined && profile.role !== Role.PERSON) {
      throw Errors.validation(undefined, { fields: { lastName: ['Una empresa no tiene apellido.'] } });
    }
    await this.prisma.$transaction(async (tx) => {
      if (dto.name !== undefined) await tx.profile.update({ where: { id: profileId }, data: { name: dto.name } });
      if (dto.lastName !== undefined) await tx.person.update({ where: { profileId }, data: { lastName: dto.lastName } });
    });
    return this.me(profileId);
  }

  async deleteAccount(profileId: number, dto: DeleteAccountDto): Promise<void> {
    const profile = await this.prisma.profile.findUnique({ where: { id: profileId } });
    if (!profile || profile.status === AccountStatus.DELETED) throw Errors.unauthorized();
    if (!(await this.passwords.verify(profile.passwordHash, dto.password))) throw Errors.invalidPassword();

    const newHash = await this.passwords.randomHash();
    const now = new Date();
    const avatarKey = profile.avatarKey;

    await this.prisma.$transaction(async (tx) => {
      const active = await tx.reservation.count({
        where: { status: { in: BLOCKING_STATUSES }, OR: [{ renterId: profileId }, { listing: { ownerId: profileId } }] },
      });
      if (active > 0) throw Errors.activeRental('Tienes reservas en curso. Finalízalas antes de eliminar tu cuenta.');

      await tx.profile.update({
        where: { id: profileId },
        data: {
          name: 'Cuenta eliminada',
          email: `deleted-${profileId}@circula.invalid`,
          passwordHash: newHash,
          avatarKey: null,
          status: AccountStatus.DELETED,
          deletedAt: now,
          failedLoginAttempts: 0,
          lockedUntil: null,
        },
      });
      await tx.person.updateMany({ where: { profileId }, data: { lastName: '', nationalId: null } });
      await tx.business.updateMany({ where: { profileId }, data: { nit: null } });
      await tx.refreshToken.updateMany({ where: { profileId, revokedAt: null }, data: { revokedAt: now } });
      await tx.reservation.updateMany({
        where: { status: ReservationStatus.PENDING, listing: { ownerId: profileId } },
        data: { status: ReservationStatus.REJECTED },
      });
      await tx.reservation.updateMany({
        where: { status: ReservationStatus.PENDING, renterId: profileId },
        data: { status: ReservationStatus.CANCELLED },
      });
      await tx.listing.updateMany({ where: { ownerId: profileId, status: { not: 'DELETED' } }, data: { status: 'DELETED' } });
    });

    await this.audit.log({ actorId: profileId, action: 'ACCOUNT_DELETED', entity: 'profile', entityId: profileId });
    if (avatarKey) await this.storage.delete(avatarKey).catch(() => undefined);
  }

  private async registerFailedLogin(profileId: number, now: Date): Promise<number> {
    const max = this.config.loginMaxAttempts;
    const lockUntil = new Date(now.getTime() + this.config.loginLockMinutes * 60_000);
    const rows = await this.prisma.$queryRaw<{ attempts: number }[]>(Prisma.sql`
      UPDATE "profile" SET
        "failed_login_attempts" = CASE WHEN "locked_until" IS NOT NULL AND "locked_until" <= ${now}::timestamptz THEN 1 ELSE "failed_login_attempts" + 1 END,
        "locked_until" = CASE
          WHEN (CASE WHEN "locked_until" IS NOT NULL AND "locked_until" <= ${now}::timestamptz THEN 1 ELSE "failed_login_attempts" + 1 END) >= ${max}::int
          THEN (CASE WHEN "locked_until" IS NOT NULL AND "locked_until" > ${now}::timestamptz THEN "locked_until" ELSE ${lockUntil}::timestamptz END)
          ELSE NULL END,
        "updated_at" = ${now}::timestamptz
      WHERE "id" = ${profileId}
      RETURNING "failed_login_attempts" AS "attempts"`);
    return rows[0].attempts;
  }

  private codeExpiry(): Date {
    return new Date(Date.now() + this.config.codeTtlMinutes * 60_000);
  }

  private async session(profileId: number): Promise<Session> {
    const profile = await this.prisma.profile.findUniqueOrThrow({ where: { id: profileId }, include: profileInclude });
    const tokens = await this.tokens.issue(profile);
    return { ...tokens, profile: await toProfileView(profile, this.storage) };
  }
}
