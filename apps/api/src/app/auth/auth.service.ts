import {
  Injectable,
  UnauthorizedException,
  ConflictException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import * as bcrypt from 'bcrypt';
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
      where: { email },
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

  async register(data: {
    email: string;
    password: string;
    fullName: string;
    role?: Role;
    restaurantId?: string;
  }) {
    const existing = await this.prisma.user.findUnique({
      where: { email: data.email },
    });
    if (existing) {
      throw new ConflictException('Email already exists');
    }
    const passwordHash = await bcrypt.hash(data.password, 10);
    const user = await this.prisma.user.create({
      data: {
        email: data.email,
        fullName: data.fullName,
        passwordHash,
        roles: {
          create: [
            {
              role: data.role || Role.STAFF,
              restaurantId: data.restaurantId || null,
            },
          ],
        },
      },
      include: { roles: true },
    });
    return this.buildAuthResponse(user);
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
