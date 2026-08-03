import { Controller, Get, Param } from '@nestjs/common';
import { Role } from '@prisma/client';
import { PrismaService } from '@menu/data-access-prisma';
import { Roles } from '../common/roles.decorator';

@Controller('v1/users')
export class UsersController {
  constructor(private readonly prisma: PrismaService) {}

  @Roles(Role.SUPER_ADMIN)
  @Get()
  findAll() {
    return this.prisma.user.findMany({
      select: {
        id: true,
        email: true,
        fullName: true,
        isActive: true,
        createdAt: true,
        roles: true,
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  @Roles(Role.SUPER_ADMIN, Role.RESTAURANT_ADMIN)
  @Get('by-restaurant/:restaurantId')
  findByRestaurant(@Param('restaurantId') restaurantId: string) {
    return this.prisma.user.findMany({
      where: {
        roles: { some: { restaurantId } },
      },
      select: {
        id: true,
        email: true,
        fullName: true,
        isActive: true,
        roles: true,
      },
    });
  }
}
