import {
  Body,
  Controller,
  Get,
  NotFoundException,
  Param,
  Patch,
  Post,
  Query,
  BadRequestException,
} from '@nestjs/common';
import {
  IsArray,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  Min,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';
import { OrderStatus, Role } from '@prisma/client';
import { PrismaService } from '@menu/data-access-prisma';
import { Public, Roles } from '../common/roles.decorator';
import { RealtimeGateway } from '../realtime/realtime.gateway';

class OrderItemDto {
  @IsString()
  menuItemId!: string;

  @IsInt()
  @Min(1)
  quantity!: number;

  @IsOptional()
  @IsString()
  note?: string;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  optionIds?: string[];
}

class CreateOrderDto {
  @IsString()
  restaurantSlug!: string;

  @IsOptional()
  @IsString()
  tableCode?: string;

  @IsOptional()
  @IsString()
  note?: string;

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => OrderItemDto)
  items!: OrderItemDto[];
}

class UpdateOrderStatusDto {
  @IsEnum(OrderStatus)
  status!: OrderStatus;
}

@Controller('v1/orders')
export class OrdersController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly realtime: RealtimeGateway,
  ) {}

  @Public()
  @Post()
  async create(@Body() dto: CreateOrderDto) {
    if (!dto.items?.length) {
      throw new BadRequestException('Order must have items');
    }

    const restaurant = await this.prisma.restaurant.findUnique({
      where: { slug: dto.restaurantSlug },
    });
    if (!restaurant || !restaurant.isActive) {
      throw new NotFoundException('Restaurant not found');
    }

    let tableId: string | null = null;
    if (dto.tableCode) {
      const table = await this.prisma.table.findUnique({
        where: {
          restaurantId_code: {
            restaurantId: restaurant.id,
            code: dto.tableCode,
          },
        },
      });
      if (!table) {
        throw new NotFoundException('Table not found');
      }
      tableId = table.id;
    }

    const menuItems = await this.prisma.menuItem.findMany({
      where: {
        id: { in: dto.items.map((i) => i.menuItemId) },
        restaurantId: restaurant.id,
      },
      include: {
        optionGroups: { include: { options: true } },
      },
    });

    if (menuItems.length !== dto.items.length) {
      throw new BadRequestException('Invalid menu items');
    }

    const itemMap = new Map(menuItems.map((m) => [m.id, m]));
    let total = 0;

    const orderItemsData = dto.items.map((item) => {
      const menuItem = itemMap.get(item.menuItemId)!;
      let unitPrice = Number(menuItem.price);
      const selectedOptions =
        menuItem.optionGroups
          .flatMap((g) => g.options)
          .filter((o) => item.optionIds?.includes(o.id)) || [];

      for (const opt of selectedOptions) {
        unitPrice += Number(opt.priceDelta);
      }

      total += unitPrice * item.quantity;

      return {
        menuItemId: item.menuItemId,
        quantity: item.quantity,
        unitPrice,
        note: item.note,
        options: {
          create: selectedOptions.map((o) => ({
            menuItemOptionId: o.id,
            priceDelta: o.priceDelta,
          })),
        },
      };
    });

    const order = await this.prisma.order.create({
      data: {
        restaurantId: restaurant.id,
        tableId,
        note: dto.note,
        status: OrderStatus.SUBMITTED,
        totalAmount: total,
        items: {
          create: orderItemsData,
        },
      },
      include: {
        items: { include: { options: true, menuItem: true } },
        table: true,
      },
    });

    this.realtime.emitOrderUpdated(restaurant.id, order);
    return order;
  }

  @Roles(Role.SUPER_ADMIN, Role.RESTAURANT_ADMIN, Role.STAFF)
  @Get()
  list(
    @Query('restaurantId') restaurantId: string,
    @Query('status') status?: OrderStatus,
  ) {
    return this.prisma.order.findMany({
      where: {
        restaurantId,
        ...(status ? { status } : {}),
      },
      include: {
        items: { include: { options: true, menuItem: { include: { translations: true } } } },
        table: true,
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  @Public()
  @Get(':id')
  async getOne(@Param('id') id: string) {
    const order = await this.prisma.order.findUnique({
      where: { id },
      include: {
        items: {
          include: {
            options: true,
            menuItem: { include: { translations: true } },
          },
        },
        table: true,
        restaurant: true,
      },
    });
    if (!order) {
      throw new NotFoundException('Order not found');
    }
    return order;
  }

  @Roles(Role.SUPER_ADMIN, Role.RESTAURANT_ADMIN, Role.STAFF)
  @Patch(':id/status')
  async updateStatus(
    @Param('id') id: string,
    @Body() dto: UpdateOrderStatusDto,
  ) {
    const order = await this.prisma.order.update({
      where: { id },
      data: { status: dto.status },
      include: {
        items: true,
        table: true,
      },
    });
    this.realtime.emitOrderUpdated(order.restaurantId, order);
    return order;
  }
}
