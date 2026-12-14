import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Post,
} from '@nestjs/common';
import { IsOptional, IsString, MinLength } from 'class-validator';
import { Role } from '@prisma/client';
import { PrismaService } from '@menu/data-access-prisma';
import { Public, Roles } from '../common/roles.decorator';

class CreateTableDto {
  @IsString()
  restaurantId!: string;

  @IsString()
  @MinLength(1)
  code!: string;

  @IsOptional()
  @IsString()
  label?: string;
}

@Controller('v1/tables')
export class TablesController {
  constructor(private readonly prisma: PrismaService) {}

  @Public()
  @Get('public/:restaurantSlug')
  async listPublic(@Param('restaurantSlug') restaurantSlug: string) {
    const restaurant = await this.prisma.restaurant.findUnique({
      where: { slug: restaurantSlug },
    });
    if (!restaurant || !restaurant.isActive) {
      return [];
    }
    return this.prisma.table.findMany({
      where: { restaurantId: restaurant.id, isActive: true },
      orderBy: { code: 'asc' },
      select: {
        id: true,
        code: true,
        label: true,
        isActive: true,
        restaurantId: true,
      },
    });
  }

  @Public()
  @Get('by-code/:restaurantSlug/:code')
  async byCode(
    @Param('restaurantSlug') restaurantSlug: string,
    @Param('code') code: string,
  ) {
    const restaurant = await this.prisma.restaurant.findUnique({
      where: { slug: restaurantSlug },
    });
    if (!restaurant) {
      return null;
    }
    return this.prisma.table.findUnique({
      where: {
        restaurantId_code: {
          restaurantId: restaurant.id,
          code,
        },
      },
    });
  }

  @Roles(Role.SUPER_ADMIN, Role.RESTAURANT_ADMIN, Role.STAFF)
  @Get(':restaurantId')
  list(@Param('restaurantId') restaurantId: string) {
    return this.prisma.table.findMany({
      where: { restaurantId },
      orderBy: { code: 'asc' },
    });
  }

  @Roles(Role.SUPER_ADMIN, Role.RESTAURANT_ADMIN)
  @Post()
  create(@Body() dto: CreateTableDto) {
    return this.prisma.table.create({ data: dto });
  }

  @Roles(Role.SUPER_ADMIN, Role.RESTAURANT_ADMIN)
  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.prisma.table.delete({ where: { id } });
  }
}
