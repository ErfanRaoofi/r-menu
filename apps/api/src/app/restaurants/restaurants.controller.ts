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
  IsArray,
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

function cleanStringList(value?: string[] | null): string[] {
  if (!Array.isArray(value)) {
    return [];
  }
  return value
    .map((item) => (typeof item === 'string' ? item.trim() : ''))
    .filter(Boolean);
}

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
  slogan?: string;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  phoneNumbers?: string[];

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  mobileNumbers?: string[];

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
  @ValidateIf((_, v) => v !== null)
  @IsString()
  slogan?: string | null;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  phoneNumbers?: string[];

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  mobileNumbers?: string[];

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

  /** Any authenticated user (including signup with no roles yet). */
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
        slogan: dto.slogan?.trim() || null,
        phoneNumbers: cleanStringList(dto.phoneNumbers),
        mobileNumbers: cleanStringList(dto.mobileNumbers),
        localeDefault: dto.localeDefault || 'fa-IR',
        themeKey: dto.themeKey || 'one',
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
    const data: Record<string, unknown> = { ...dto };
    if (dto.slogan !== undefined) {
      data['slogan'] = dto.slogan?.trim() || null;
    }
    if (dto.phoneNumbers !== undefined) {
      data['phoneNumbers'] = cleanStringList(dto.phoneNumbers);
    }
    if (dto.mobileNumbers !== undefined) {
      data['mobileNumbers'] = cleanStringList(dto.mobileNumbers);
    }
    return this.prisma.restaurant.update({
      where: { id: restaurantId },
      data,
    });
  }

  @Roles(Role.SUPER_ADMIN)
  @Delete(':restaurantId')
  remove(@Param('restaurantId') restaurantId: string) {
    return this.prisma.restaurant.delete({ where: { id: restaurantId } });
  }
}
