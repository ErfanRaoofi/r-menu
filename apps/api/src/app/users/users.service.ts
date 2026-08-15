import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Role } from '@prisma/client';
import * as bcrypt from 'bcrypt';
import { PrismaService } from '@menu/data-access-prisma';

export type AuthActor = {
  id: string;
  roles: Array<{ role: Role; restaurantId: string | null }>;
};

export type UserRoleInput = {
  role: Role;
  restaurantId: string | null;
};

const userSelect = {
  id: true,
  email: true,
  fullName: true,
  isActive: true,
  createdAt: true,
  roles: {
    select: {
      id: true,
      role: true,
      restaurantId: true,
    },
  },
} as const;

@Injectable()
export class UsersService {
  constructor(private readonly prisma: PrismaService) {}

  findAll() {
    return this.prisma.user.findMany({
      select: userSelect,
      orderBy: { createdAt: 'desc' },
    });
  }

  findByRestaurant(restaurantId: string) {
    return this.prisma.user.findMany({
      where: {
        roles: { some: { restaurantId } },
      },
      select: userSelect,
      orderBy: { createdAt: 'desc' },
    });
  }

  async findOne(id: string) {
    const user = await this.prisma.user.findUnique({
      where: { id },
      select: userSelect,
    });
    if (!user) {
      throw new NotFoundException('User not found');
    }
    return user;
  }

  async lookupByEmail(email: string) {
    const normalized = (email || '').trim().toLowerCase();
    if (!normalized) {
      return null;
    }
    return this.prisma.user.findUnique({
      where: { email: normalized },
      select: userSelect,
    });
  }

  async create(
    actor: AuthActor,
    data: {
      email: string;
      password: string;
      fullName: string;
      isActive?: boolean;
      roles: UserRoleInput[];
    },
  ) {
    const email = data.email.trim().toLowerCase();
    const existing = await this.prisma.user.findUnique({ where: { email } });
    if (existing) {
      throw new ConflictException('Email already exists');
    }

    const roles = this.normalizeRoles(data.roles);
    this.assertCanManageRoles(actor, roles);
    if (!roles.length && !this.isSuperAdmin(actor)) {
      throw new BadRequestException('At least one role is required');
    }

    const passwordHash = await bcrypt.hash(data.password, 10);
    return this.prisma.user.create({
      data: {
        email,
        fullName: data.fullName.trim(),
        passwordHash,
        isActive: data.isActive ?? true,
        ...(roles.length
          ? {
              roles: {
                create: roles.map((r) => ({
                  role: r.role,
                  restaurantId: r.restaurantId,
                })),
              },
            }
          : {}),
      },
      select: userSelect,
    });
  }

  async update(
    actor: AuthActor,
    id: string,
    data: {
      email?: string;
      fullName?: string;
      password?: string;
      isActive?: boolean;
      roles?: UserRoleInput[];
    },
  ) {
    const user = await this.findOne(id);
    this.assertCanAccessUser(actor, user);

    if (data.email) {
      const email = data.email.trim().toLowerCase();
      const conflict = await this.prisma.user.findFirst({
        where: { email, NOT: { id } },
        select: { id: true },
      });
      if (conflict) {
        throw new ConflictException('Email already exists');
      }
    }

    if (data.roles) {
      const roles = this.normalizeRoles(data.roles);
      this.assertCanManageRoles(actor, roles);
      if (!roles.length && !this.isSuperAdmin(actor)) {
        throw new BadRequestException('At least one role is required');
      }
      await this.replaceManageableRoles(actor, id, roles, user.roles);
    }

    const passwordHash =
      data.password && data.password.length >= 6
        ? await bcrypt.hash(data.password, 10)
        : undefined;

    return this.prisma.user.update({
      where: { id },
      data: {
        ...(data.fullName !== undefined
          ? { fullName: data.fullName.trim() }
          : {}),
        ...(data.email !== undefined
          ? { email: data.email.trim().toLowerCase() }
          : {}),
        ...(passwordHash ? { passwordHash } : {}),
        ...(data.isActive !== undefined ? { isActive: data.isActive } : {}),
      },
      select: userSelect,
    });
  }

  async assignRoles(actor: AuthActor, id: string, roles: UserRoleInput[]) {
    const user = await this.findOne(id);
    this.assertCanAccessUser(actor, user);

    const normalized = this.normalizeRoles(roles);
    this.assertCanManageRoles(actor, normalized);
    if (!normalized.length) {
      throw new BadRequestException('At least one role is required');
    }

    await this.mergeManageableRoles(actor, id, normalized, user.roles);
    return this.findOne(id);
  }

  async removeRoles(actor: AuthActor, id: string, roles: UserRoleInput[]) {
    const user = await this.findOne(id);
    this.assertCanAccessUser(actor, user);

    const normalized = this.normalizeRoles(roles);
    this.assertCanManageRoles(actor, normalized);
    if (!normalized.length) {
      throw new BadRequestException('At least one role is required');
    }

    const manageable = this.manageableRestaurantIds(actor);
    const toRemove = user.roles.filter((current) =>
      normalized.some((target) => {
        if (target.role !== current.role) {
          return false;
        }
        if (target.role === Role.SUPER_ADMIN) {
          return this.isSuperAdmin(actor);
        }
        if (manageable && (!current.restaurantId || !manageable.includes(current.restaurantId))) {
          return false;
        }
        return current.restaurantId === target.restaurantId;
      }),
    );

    if (toRemove.length) {
      await this.prisma.userRestaurantRole.deleteMany({
        where: { id: { in: toRemove.map((r) => r.id) } },
      });
    }

    return this.findOne(id);
  }

  private normalizeRoles(roles: UserRoleInput[]): UserRoleInput[] {
    const map = new Map<string, UserRoleInput>();
    for (const role of roles) {
      if (role.role === Role.SUPER_ADMIN) {
        map.set(`${role.role}:null`, { role: Role.SUPER_ADMIN, restaurantId: null });
        continue;
      }
      if (!role.restaurantId) {
        throw new BadRequestException(
          'restaurantId is required for non-super-admin roles',
        );
      }
      map.set(`${role.role}:${role.restaurantId}`, {
        role: role.role,
        restaurantId: role.restaurantId,
      });
    }
    return [...map.values()];
  }

  private isSuperAdmin(actor: AuthActor) {
    return actor.roles.some((r) => r.role === Role.SUPER_ADMIN);
  }

  private manageableRestaurantIds(actor: AuthActor): string[] | null {
    if (this.isSuperAdmin(actor)) {
      return null;
    }
    return actor.roles
      .filter((r) => r.role === Role.RESTAURANT_ADMIN && r.restaurantId)
      .map((r) => r.restaurantId as string);
  }

  private assertCanManageRoles(actor: AuthActor, roles: UserRoleInput[]) {
    const manageable = this.manageableRestaurantIds(actor);
    for (const role of roles) {
      if (role.role === Role.SUPER_ADMIN) {
        if (!this.isSuperAdmin(actor)) {
          throw new ForbiddenException('Cannot assign SUPER_ADMIN');
        }
        continue;
      }
      if (manageable && !manageable.includes(role.restaurantId as string)) {
        throw new ForbiddenException('Cannot assign role for this restaurant');
      }
    }
  }

  private assertCanAccessUser(
    actor: AuthActor,
    user: {
      roles: Array<{ role: Role; restaurantId: string | null }>;
    },
  ) {
    if (this.isSuperAdmin(actor)) {
      return;
    }
    const manageable = this.manageableRestaurantIds(actor) || [];
    const overlaps = user.roles.some(
      (r) => r.restaurantId && manageable.includes(r.restaurantId),
    );
    if (!overlaps) {
      throw new ForbiddenException('Cannot manage this user');
    }
  }

  private async replaceManageableRoles(
    actor: AuthActor,
    userId: string,
    nextRoles: UserRoleInput[],
    currentRoles: Array<{ id: string; role: Role; restaurantId: string | null }>,
  ) {
    const manageable = this.manageableRestaurantIds(actor);

    await this.prisma.$transaction(async (tx) => {
      if (manageable === null) {
        const keepSuper = currentRoles
          .filter((r) => r.role === Role.SUPER_ADMIN)
          .map(() => ({
            userId,
            role: Role.SUPER_ADMIN,
            restaurantId: null as string | null,
          }));
        const hasSuperInNext = nextRoles.some((r) => r.role === Role.SUPER_ADMIN);
        const finalRoles = hasSuperInNext
          ? nextRoles
          : [
              ...keepSuper.map((r) => ({
                role: r.role,
                restaurantId: r.restaurantId,
              })),
              ...nextRoles.filter((r) => r.role !== Role.SUPER_ADMIN),
            ];

        await tx.userRestaurantRole.deleteMany({ where: { userId } });
        if (finalRoles.length) {
          await tx.userRestaurantRole.createMany({
            data: finalRoles.map((r) => ({
              userId,
              role: r.role,
              restaurantId: r.restaurantId,
            })),
          });
        }
        return;
      }

      const toDelete = currentRoles.filter(
        (r) => r.restaurantId && manageable.includes(r.restaurantId),
      );
      if (toDelete.length) {
        await tx.userRestaurantRole.deleteMany({
          where: { id: { in: toDelete.map((r) => r.id) } },
        });
      }

      const scopedNext = nextRoles.filter(
        (r) => r.restaurantId && manageable.includes(r.restaurantId),
      );
      if (scopedNext.length) {
        await tx.userRestaurantRole.createMany({
          data: scopedNext.map((r) => ({
            userId,
            role: r.role,
            restaurantId: r.restaurantId,
          })),
        });
      }
    });
  }

  private async mergeManageableRoles(
    actor: AuthActor,
    userId: string,
    nextRoles: UserRoleInput[],
    currentRoles: Array<{ role: Role; restaurantId: string | null }>,
  ) {
    const manageable = this.manageableRestaurantIds(actor);
    const existingKeys = new Set(
      currentRoles.map((r) => `${r.role}:${r.restaurantId}`),
    );

    const toCreate = nextRoles.filter((r) => {
      if (manageable && (!r.restaurantId || !manageable.includes(r.restaurantId))) {
        return false;
      }
      return !existingKeys.has(`${r.role}:${r.restaurantId}`);
    });

    if (!toCreate.length) {
      return;
    }

    await this.prisma.userRestaurantRole.createMany({
      data: toCreate.map((r) => ({
        userId,
        role: r.role,
        restaurantId: r.restaurantId,
      })),
    });
  }
}
