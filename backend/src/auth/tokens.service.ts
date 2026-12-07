import { Inject, Injectable } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Role } from '../../generated/prisma/client.js';
import { AppConfig } from '../config/config.js';
import { APP_CONFIG } from '../config/config.module.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { newRefreshToken, sha256 } from './crypto.js';

export interface TokenPair {
  accessToken: string;
  refreshToken: string;
}

@Injectable()
export class TokensService {
  constructor(
    private readonly jwt: JwtService,
    private readonly prisma: PrismaService,
    @Inject(APP_CONFIG) private readonly config: AppConfig,
  ) {}

  async issue(profile: { id: number; role: Role }): Promise<TokenPair> {
    const accessToken = await this.jwt.signAsync(
      { sub: String(profile.id), role: profile.role },
      { secret: this.config.jwtSecret, algorithm: 'HS256', expiresIn: Math.round(this.config.accessTokenTtlMinutes * 60) },
    );
    const refreshToken = newRefreshToken();
    await this.prisma.refreshToken.create({
      data: {
        profileId: profile.id,
        tokenHash: sha256(refreshToken),
        expiresAt: new Date(Date.now() + this.config.refreshTokenTtlDays * 86_400_000),
      },
    });
    return { accessToken, refreshToken };
  }
}
