import {
  Body,
  Controller,
  Delete,
  Get,
  NotFoundException,
  Param,
  Patch,
  Post,
  Req,
} from '@nestjs/common';
import {
  IsBoolean,
  IsNumber,
  IsObject,
  IsOptional,
  IsString,
  Matches,
  Max,
  Min,
  MinLength,
  ValidateIf,
} from 'class-validator';
import { Type } from 'class-transformer';
import { Role } from '@prisma/client';
import { PrismaService } from '@menu/data-access-prisma';
import { Public, Roles } from '../common/roles.decorator';

class CreateRestaurantDto {
  @IsString()
  @MinLength(2)
  name!: string;

  @IsString()
  @Matches(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
  slug!: string;

  @IsOptional()
  @IsString()
  address?: string;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(-90)
  @Max(90)
  latitude?: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(-180)
  @Max(180)
  longitude?: number;

  @IsOptional()
  @IsString()
  imageUrl?: string;

  @IsOptional()
  @IsString()
  logoUrl?: string;

  @IsOptional()
  @IsString()
  localeDefault?: string;

  @IsOptional()
  @IsString()
  themeKey?: string;

  @IsOptional()
  @IsObject()
  brandColors?: Record<string, string>;
}

class UpdateRestaurantDto {
  @IsOptional()
  @IsString()
  name?: string;

  @IsOptional()
  @ValidateIf((_, v) => v !== null)
  @IsString()
  address?: string | null;

  @IsOptional()
  @ValidateIf((_, v) => v !== null)
  @Type(() => Number)
  @IsNumber()
  @Min(-90)
  @Max(90)
  latitude?: number | null;

  @IsOptional()
  @ValidateIf((_, v) => v !== null)
  @Type(() => Number)
  @IsNumber()
  @Min(-180)
  @Max(180)
  longitude?: number | null;

  @IsOptional()
  @ValidateIf((_, v) => v !== null)
  @IsString()
  imageUrl?: string | null;

  @IsOptional()
  @ValidateIf((_, v) => v !== null)
  @IsString()
  logoUrl?: string | null;

  @IsOptional()
  @IsString()
  localeDefault?: string;

  @IsOptional()
  @IsString()
  themeKey?: string;

  @IsOptional()
  @IsObject()
  brandColors?: Record<string, string>;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}

type AuthUser = {
  id: string;
  roles: Array<{ role: Role; restaurantId: string | null }>;
};

@Controller('v1/restaurants')
export class RestaurantsController {
  constructor(private readonly prisma: PrismaService) {}

  @Roles(Role.SUPER_ADMIN, Role.RESTAURANT_ADMIN, Role.STAFF)
  @Get()
  findAll(@Req() req: { user: AuthUser }) {
    const isSuper = req.user.roles.some((r) => r.role === Role.SUPER_ADMIN);
    if (isSuper) {
      return this.prisma.restaurant.findMany({ orderBy: { createdAt: 'desc' } });
    }

    const restaurantIds = req.user.roles
      .map((r) => r.restaurantId)
      .filter((id): id is string => !!id);

    return this.prisma.restaurant.findMany({
      where: { id: { in: restaurantIds } },
      orderBy: { createdAt: 'desc' },
    });
  }

  @Public()
  @Get('by-slug/:slug')
  async findBySlug(@Param('slug') slug: string) {
    const restaurant = await this.prisma.restaurant.findUnique({
      where: { slug },
    });
    if (!restaurant || !restaurant.isActive) {
      throw new NotFoundException('Restaurant not found');
    }
    return restaurant;
  }

  @Roles(Role.SUPER_ADMIN, Role.RESTAURANT_ADMIN, Role.STAFF)
  @Get(':restaurantId')
  async findOne(@Param('restaurantId') restaurantId: string) {
    const restaurant = await this.prisma.restaurant.findUnique({
      where: { id: restaurantId },
    });
    if (!restaurant) {
      throw new NotFoundException('Restaurant not found');
    }
    return restaurant;
  }

  @Roles(Role.SUPER_ADMIN)
  @Post()
  create(@Body() dto: CreateRestaurantDto) {
    return this.prisma.restaurant.create({
      data: {
        name: dto.name,
        slug: dto.slug,
        address: dto.address,
        latitude: dto.latitude,
        longitude: dto.longitude,
        imageUrl: dto.imageUrl,
        logoUrl: dto.logoUrl,
        localeDefault: dto.localeDefault || 'fa-IR',
        themeKey: dto.themeKey || 'classic',
        brandColors: dto.brandColors,
      },
    });
  }

  @Roles(Role.SUPER_ADMIN, Role.RESTAURANT_ADMIN)
  @Patch(':restaurantId')
  update(
    @Param('restaurantId') restaurantId: string,
    @Body() dto: UpdateRestaurantDto,
  ) {
    return this.prisma.restaurant.update({
      where: { id: restaurantId },
      data: dto,
    });
  }

  @Roles(Role.SUPER_ADMIN)
  @Delete(':restaurantId')
  remove(@Param('restaurantId') restaurantId: string) {
    return this.prisma.restaurant.delete({ where: { id: restaurantId } });
  }
}
