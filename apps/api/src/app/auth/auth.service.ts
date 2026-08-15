import {
  BadRequestException,
  Injectable,
  UnauthorizedException,
  ConflictException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import * as bcrypt from 'bcrypt';
import { createHash, randomBytes } from 'crypto';
import { PrismaService } from '@menu/data-access-prisma';
import { Role } from '@prisma/client';

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
    private readonly config: ConfigService,
  ) {}

  async login(email: string, password: string) {
    const user = await this.prisma.user.findUnique({
      where: { email: email.trim().toLowerCase() },
      include: { roles: true },
    });
    if (!user || !user.isActive) {
      throw new UnauthorizedException('Invalid credentials');
    }
    const ok = await bcrypt.compare(password, user.passwordHash);
    if (!ok) {
      throw new UnauthorizedException('Invalid credentials');
    }
    return this.buildAuthResponse(user);
  }

  async refresh(refreshToken: string) {
    try {
      const payload = await this.jwt.verifyAsync<{ sub: string }>(refreshToken, {
        secret:
          this.config.get<string>('JWT_REFRESH_SECRET') ||
          'dev-jwt-refresh-secret-change-me',
      });
      const user = await this.prisma.user.findUnique({
        where: { id: payload.sub },
        include: { roles: true },
      });
      if (!user || !user.isActive) {
        throw new UnauthorizedException();
      }
      return this.buildAuthResponse(user);
    } catch {
      throw new UnauthorizedException('Invalid refresh token');
    }
  }

  async signup(data: { email: string; password: string; fullName: string }) {
    const email = data.email.trim().toLowerCase();
    const existing = await this.prisma.user.findUnique({ where: { email } });
    if (existing) {
      throw new ConflictException('Email already exists');
    }
    const passwordHash = await bcrypt.hash(data.password, 10);
    const user = await this.prisma.user.create({
      data: {
        email,
        fullName: data.fullName.trim(),
        passwordHash,
      },
      include: { roles: true },
    });
    return this.buildAuthResponse(user);
  }

  async forgotPassword(emailRaw: string) {
    const email = emailRaw.trim().toLowerCase();
    const user = await this.prisma.user.findUnique({ where: { email } });

    // Always return the same shape to avoid email enumeration.
    const base = {
      ok: true as const,
      message:
        'اگر این ایمیل ثبت شده باشد، لینک بازیابی رمز برای آن صادر می‌شود.',
    };

    if (!user || !user.isActive) {
      return base;
    }

    const rawToken = randomBytes(32).toString('hex');
    const tokenHash = this.hashToken(rawToken);
    const expiresAt = new Date(Date.now() + 60 * 60 * 1000);

    await this.prisma.passwordResetToken.create({
      data: {
        userId: user.id,
        token: tokenHash,
        expiresAt,
      },
    });

    // Until an email provider is wired, expose the token outside production
    // so the reset flow can be completed in local/dev.
    const isProd = (this.config.get<string>('NODE_ENV') || '').toLowerCase() === 'production';
    if (!isProd) {
      // eslint-disable-next-line no-console
      console.log(`[password-reset] ${email} → /reset-password?token=${rawToken}`);
      return { ...base, resetToken: rawToken };
    }

    return base;
  }

  async resetPassword(rawToken: string, password: string) {
    const tokenHash = this.hashToken(rawToken.trim());
    const record = await this.prisma.passwordResetToken.findUnique({
      where: { token: tokenHash },
    });

    if (!record || record.usedAt || record.expiresAt.getTime() < Date.now()) {
      throw new BadRequestException('لینک بازیابی نامعتبر یا منقضی است');
    }

    const passwordHash = await bcrypt.hash(password, 10);
    await this.prisma.$transaction([
      this.prisma.user.update({
        where: { id: record.userId },
        data: { passwordHash },
      }),
      this.prisma.passwordResetToken.update({
        where: { id: record.id },
        data: { usedAt: new Date() },
      }),
    ]);

    return { ok: true };
  }

  async register(data: {
    email: string;
    password: string;
    fullName: string;
    role?: Role;
    restaurantId?: string;
  }) {
    const email = data.email.trim().toLowerCase();
    const existing = await this.prisma.user.findUnique({
      where: { email },
    });
    if (existing) {
      throw new ConflictException('Email already exists');
    }
    const passwordHash = await bcrypt.hash(data.password, 10);
    const role = data.role || Role.STAFF;
    if (role !== Role.SUPER_ADMIN && !data.restaurantId) {
      throw new BadRequestException(
        'restaurantId is required for non-super-admin roles',
      );
    }
    const user = await this.prisma.user.create({
      data: {
        email,
        fullName: data.fullName.trim(),
        passwordHash,
        roles: {
          create: [
            {
              role,
              restaurantId:
                role === Role.SUPER_ADMIN ? null : data.restaurantId || null,
            },
          ],
        },
      },
      include: { roles: true },
    });
    return this.buildAuthResponse(user);
  }

  private hashToken(rawToken: string) {
    return createHash('sha256').update(rawToken).digest('hex');
  }

  private async buildAuthResponse(user: {
    id: string;
    email: string;
    fullName: string;
    roles: Array<{ role: Role; restaurantId: string | null }>;
  }) {
    const payload = { sub: user.id };
    const accessToken = await this.jwt.signAsync(payload, {
      secret: this.config.get<string>('JWT_SECRET') || 'dev-jwt-secret-change-me',
      expiresIn: (this.config.get<string>('JWT_EXPIRES_IN') || '15m') as `${number}m`,
    });
    const refreshToken = await this.jwt.signAsync(payload, {
      secret:
        this.config.get<string>('JWT_REFRESH_SECRET') ||
        'dev-jwt-refresh-secret-change-me',
      expiresIn: (this.config.get<string>('JWT_REFRESH_EXPIRES_IN') ||
        '7d') as `${number}d`,
    });

    return {
      user: {
        id: user.id,
        email: user.email,
        fullName: user.fullName,
        roles: user.roles.map((r) => ({
          role: r.role,
          restaurantId: r.restaurantId,
        })),
      },
      tokens: { accessToken, refreshToken },
    };
  }
}
