import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Role } from '@prisma/client';
import { PrismaService } from '@menu/data-access-prisma';

export type AuthActor = {
  id: string;
  roles: Array<{ role: Role; restaurantId: string | null }>;
};

export type NavMenuInput = {
  key: string;
  title: string;
  route: string;
  icon: string;
  sortOrder?: number;
  isActive?: boolean;
  roles: Role[];
};

@Injectable()
export class NavMenusService {
  constructor(private readonly prisma: PrismaService) {}

  private mapMenu(
    menu: {
      id: string;
      key: string;
      title: string;
      route: string;
      icon: string;
      sortOrder: number;
      isActive: boolean;
      createdAt: Date;
      updatedAt: Date;
      roles: Array<{ role: Role }>;
    },
  ) {
    return {
      id: menu.id,
      key: menu.key,
      title: menu.title,
      route: menu.route,
      icon: menu.icon,
      sortOrder: menu.sortOrder,
      isActive: menu.isActive,
      createdAt: menu.createdAt.toISOString(),
      updatedAt: menu.updatedAt.toISOString(),
      roles: menu.roles.map((r) => r.role),
    };
  }

  async listAll() {
    const menus = await this.prisma.adminNavMenu.findMany({
      include: { roles: true },
      orderBy: [{ sortOrder: 'asc' }, { title: 'asc' }],
    });
    return menus.map((m) => this.mapMenu(m));
  }

  async listMine(actor: AuthActor, restaurantId?: string | null) {
    const isSuper = actor.roles.some((r) => r.role === Role.SUPER_ADMIN);
    const menus = await this.prisma.adminNavMenu.findMany({
      where: { isActive: true },
      include: { roles: true },
      orderBy: [{ sortOrder: 'asc' }, { title: 'asc' }],
    });

    if (isSuper) {
      return menus.map((m) => this.mapMenu(m));
    }

    const actorRoles = new Set(
      actor.roles
        .filter((r) => {
          if (!restaurantId) {
            return true;
          }
          return !r.restaurantId || r.restaurantId === restaurantId;
        })
        .map((r) => r.role),
    );

    return menus
      .filter((m) => m.roles.some((r) => actorRoles.has(r.role)))
      .map((m) => this.mapMenu(m));
  }

  async create(data: NavMenuInput) {
    this.assertRoles(data.roles);
    const key = data.key.trim();
    const existing = await this.prisma.adminNavMenu.findUnique({
      where: { key },
    });
    if (existing) {
      throw new ConflictException('Menu key already exists');
    }

    const menu = await this.prisma.adminNavMenu.create({
      data: {
        key,
        title: data.title.trim(),
        route: data.route.trim(),
        icon: data.icon.trim(),
        sortOrder: data.sortOrder ?? 0,
        isActive: data.isActive !== false,
        roles: {
          create: data.roles.map((role) => ({ role })),
        },
      },
      include: { roles: true },
    });
    return this.mapMenu(menu);
  }

  async update(id: string, data: Partial<NavMenuInput>) {
    const existing = await this.prisma.adminNavMenu.findUnique({
      where: { id },
      include: { roles: true },
    });
    if (!existing) {
      throw new NotFoundException('Menu not found');
    }

    if (data.key && data.key.trim() !== existing.key) {
      const clash = await this.prisma.adminNavMenu.findUnique({
        where: { key: data.key.trim() },
      });
      if (clash) {
        throw new ConflictException('Menu key already exists');
      }
    }

    if (data.roles) {
      this.assertRoles(data.roles);
    }

    const menu = await this.prisma.adminNavMenu.update({
      where: { id },
      data: {
        ...(data.key !== undefined ? { key: data.key.trim() } : {}),
        ...(data.title !== undefined ? { title: data.title.trim() } : {}),
        ...(data.route !== undefined ? { route: data.route.trim() } : {}),
        ...(data.icon !== undefined ? { icon: data.icon.trim() } : {}),
        ...(data.sortOrder !== undefined ? { sortOrder: data.sortOrder } : {}),
        ...(data.isActive !== undefined ? { isActive: data.isActive } : {}),
        ...(data.roles
          ? {
              roles: {
                deleteMany: {},
                create: data.roles.map((role) => ({ role })),
              },
            }
          : {}),
      },
      include: { roles: true },
    });
    return this.mapMenu(menu);
  }

  async remove(id: string) {
    const existing = await this.prisma.adminNavMenu.findUnique({
      where: { id },
    });
    if (!existing) {
      throw new NotFoundException('Menu not found');
    }
    await this.prisma.adminNavMenu.delete({ where: { id } });
    return { ok: true };
  }

  private assertRoles(roles: Role[]) {
    if (!Array.isArray(roles) || !roles.length) {
      throw new BadRequestException('At least one role is required');
    }
  }
}
