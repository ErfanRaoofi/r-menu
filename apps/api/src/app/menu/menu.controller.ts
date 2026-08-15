import {
  Body,
  Controller,
  Delete,
  Get,
  NotFoundException,
  Param,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import {
  IsArray,
  IsBoolean,
  IsEnum,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  Min,
  ValidateIf,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';
import { CategoryGroup, Role } from '@prisma/client';
import { PrismaService } from '@menu/data-access-prisma';
import { Public, Roles } from '../common/roles.decorator';

const CATEGORY_GROUP_ORDER: CategoryGroup[] = [
  CategoryGroup.RESTAURANT,
  CategoryGroup.CAFE,
  CategoryGroup.MEAL_DRINKS,
];

function compareCategoryGroups(a: CategoryGroup, b: CategoryGroup): number {
  return CATEGORY_GROUP_ORDER.indexOf(a) - CATEGORY_GROUP_ORDER.indexOf(b);
}

class TranslationDto {
  @IsString()
  locale!: string;

  @IsString()
  name!: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsOptional()
  @IsString()
  details?: string;
}

class CreateCategoryDto {
  @IsString()
  restaurantId!: string;

  @IsOptional()
  @IsEnum(CategoryGroup)
  menuGroup?: CategoryGroup;

  @IsOptional()
  @IsString()
  imageUrl?: string;

  @IsOptional()
  @IsNumber()
  sortOrder?: number;

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => TranslationDto)
  translations!: TranslationDto[];
}

class CategoryTranslationDto {
  @IsString()
  locale!: string;

  @IsString()
  name!: string;
}

class UpdateCategoryDto {
  @IsOptional()
  @IsEnum(CategoryGroup)
  menuGroup?: CategoryGroup;

  @IsOptional()
  @ValidateIf((_, v) => v !== null)
  @IsString()
  imageUrl?: string | null;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;

  @IsOptional()
  @IsNumber()
  sortOrder?: number;

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => CategoryTranslationDto)
  translations?: CategoryTranslationDto[];
}

class CreateMenuItemDto {
  @IsString()
  restaurantId!: string;

  @IsString()
  categoryId!: string;

  @IsNumber()
  @Min(0)
  price!: number;

  @IsOptional()
  @IsString()
  imageUrl?: string;

  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(5)
  rating?: number;

  @IsOptional()
  @IsBoolean()
  isPopular?: boolean;

  @IsOptional()
  @IsNumber()
  sortOrder?: number;

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => TranslationDto)
  translations!: TranslationDto[];
}

class UpdateMenuItemDto {
  @IsOptional()
  @IsNumber()
  price?: number;

  @IsOptional()
  @IsString()
  imageUrl?: string;

  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(5)
  rating?: number;

  @IsOptional()
  @IsBoolean()
  isPopular?: boolean;

  @IsOptional()
  @IsBoolean()
  isAvailable?: boolean;

  @IsOptional()
  @IsNumber()
  sortOrder?: number;

  @IsOptional()
  @IsString()
  categoryId?: string;

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => TranslationDto)
  translations?: TranslationDto[];
}

@Controller('v1/menu')
export class MenuController {
  constructor(private readonly prisma: PrismaService) {}

  @Public()
  @Get('public/:slug')
  async publicMenu(
    @Param('slug') slug: string,
    @Query('locale') locale = 'fa-IR',
  ) {
    const restaurant = await this.prisma.restaurant.findUnique({
      where: { slug },
    });
    if (!restaurant || !restaurant.isActive) {
      throw new NotFoundException('Restaurant not found');
    }

    const categories = await this.prisma.category.findMany({
      where: { restaurantId: restaurant.id, isActive: true },
      orderBy: [{ sortOrder: 'asc' }],
      include: {
        translations: true,
        items: {
          where: { isAvailable: true },
          orderBy: { sortOrder: 'asc' },
          include: {
            translations: true,
            variants: { orderBy: { sortOrder: 'asc' } },
            optionGroups: {
              orderBy: { sortOrder: 'asc' },
              include: {
                options: { orderBy: { sortOrder: 'asc' } },
              },
            },
          },
        },
      },
    });

    const sorted = [...categories].sort((a, b) => {
      const byGroup = compareCategoryGroups(a.menuGroup, b.menuGroup);
      return byGroup !== 0 ? byGroup : a.sortOrder - b.sortOrder;
    });

    return {
      restaurant,
      categories: sorted.map((category) => {
        const catTr =
          category.translations.find((t) => t.locale === locale) ||
          category.translations[0];
        return {
          id: category.id,
          restaurantId: category.restaurantId,
          menuGroup: category.menuGroup,
          sortOrder: category.sortOrder,
          isActive: category.isActive,
          imageUrl: category.imageUrl,
          name: catTr?.name || '',
          translations: category.translations,
          items: category.items.map((item) => {
            const itemTr =
              item.translations.find((t) => t.locale === locale) ||
              item.translations[0];
            return {
              id: item.id,
              restaurantId: item.restaurantId,
              categoryId: item.categoryId,
              price: Number(item.price),
              imageUrl: item.imageUrl,
              rating: item.rating ?? 0,
              isPopular: item.isPopular ?? false,
              isAvailable: item.isAvailable,
              sortOrder: item.sortOrder,
              name: itemTr?.name || '',
              description: itemTr?.description || null,
              details: itemTr?.details || null,
              translations: item.translations,
              variants: item.variants.map((v) => ({
                ...v,
                priceDelta: Number(v.priceDelta),
              })),
              optionGroups: item.optionGroups.map((g) => ({
                ...g,
                options: g.options.map((o) => ({
                  ...o,
                  priceDelta: Number(o.priceDelta),
                })),
              })),
            };
          }),
        };
      }),
    };
  }

  @Roles(Role.SUPER_ADMIN, Role.RESTAURANT_ADMIN, Role.STAFF)
  @Get('categories/:restaurantId')
  async listCategories(@Param('restaurantId') restaurantId: string) {
    const categories = await this.prisma.category.findMany({
      where: { restaurantId },
      include: { translations: true },
      orderBy: { sortOrder: 'asc' },
    });
    return [...categories].sort((a, b) => {
      const byGroup = compareCategoryGroups(a.menuGroup, b.menuGroup);
      return byGroup !== 0 ? byGroup : a.sortOrder - b.sortOrder;
    });
  }

  @Roles(Role.SUPER_ADMIN, Role.RESTAURANT_ADMIN)
  @Post('categories')
  createCategory(@Body() dto: CreateCategoryDto) {
    return this.prisma.category.create({
      data: {
        restaurantId: dto.restaurantId,
        menuGroup: dto.menuGroup ?? CategoryGroup.RESTAURANT,
        imageUrl: dto.imageUrl,
        sortOrder: dto.sortOrder ?? 0,
        translations: {
          create: dto.translations.map((t) => ({
            locale: t.locale,
            name: t.name,
          })),
        },
      },
      include: { translations: true },
    });
  }

  @Roles(Role.SUPER_ADMIN, Role.RESTAURANT_ADMIN)
  @Patch('categories/:id')
  async updateCategory(@Param('id') id: string, @Body() dto: UpdateCategoryDto) {
    const { translations, ...categoryData } = dto;

    await this.prisma.category.update({
      where: { id },
      data: categoryData,
    });

    if (translations?.length) {
      await Promise.all(
        translations.map((t) =>
          this.prisma.categoryTranslation.upsert({
            where: {
              categoryId_locale: { categoryId: id, locale: t.locale },
            },
            create: {
              categoryId: id,
              locale: t.locale,
              name: t.name,
            },
            update: { name: t.name },
          }),
        ),
      );
    }

    return this.prisma.category.findUnique({
      where: { id },
      include: { translations: true },
    });
  }

  @Roles(Role.SUPER_ADMIN, Role.RESTAURANT_ADMIN)
  @Delete('categories/:id')
  deleteCategory(@Param('id') id: string) {
    return this.prisma.category.delete({ where: { id } });
  }

  @Roles(Role.SUPER_ADMIN, Role.RESTAURANT_ADMIN, Role.STAFF)
  @Get('items/:restaurantId')
  listItems(@Param('restaurantId') restaurantId: string) {
    return this.prisma.menuItem.findMany({
      where: { restaurantId },
      include: {
        translations: true,
        variants: true,
        optionGroups: { include: { options: true } },
      },
      orderBy: { sortOrder: 'asc' },
    });
  }

  @Roles(Role.SUPER_ADMIN, Role.RESTAURANT_ADMIN)
  @Post('items')
  createItem(@Body() dto: CreateMenuItemDto) {
    return this.prisma.menuItem.create({
      data: {
        restaurantId: dto.restaurantId,
        categoryId: dto.categoryId,
        price: dto.price,
        imageUrl: dto.imageUrl,
        rating: dto.rating ?? 0,
        isPopular: dto.isPopular ?? false,
        sortOrder: dto.sortOrder ?? 0,
        translations: {
          create: dto.translations.map((t) => ({
            locale: t.locale,
            name: t.name,
            description: t.description,
            details: t.details,
          })),
        },
      },
      include: { translations: true },
    });
  }

  @Roles(Role.SUPER_ADMIN, Role.RESTAURANT_ADMIN)
  @Patch('items/:id')
  async updateItem(@Param('id') id: string, @Body() dto: UpdateMenuItemDto) {
    const { translations, ...itemData } = dto;

    await this.prisma.menuItem.update({
      where: { id },
      data: itemData,
    });

    if (translations?.length) {
      await Promise.all(
        translations.map((t) =>
          this.prisma.menuItemTranslation.upsert({
            where: {
              menuItemId_locale: { menuItemId: id, locale: t.locale },
            },
            create: {
              menuItemId: id,
              locale: t.locale,
              name: t.name,
              description: t.description,
              details: t.details,
            },
            update: {
              name: t.name,
              description: t.description,
              details: t.details,
            },
          }),
        ),
      );
    }

    return this.prisma.menuItem.findUnique({
      where: { id },
      include: { translations: true },
    });
  }

  @Roles(Role.SUPER_ADMIN, Role.RESTAURANT_ADMIN)
  @Delete('items/:id')
  deleteItem(@Param('id') id: string) {
    return this.prisma.menuItem.delete({ where: { id } });
  }
}
