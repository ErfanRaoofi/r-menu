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

  /** Omit or leave empty for takeaway (no table). */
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

class UpdateOrderDto {
  /** Omit or leave empty for takeaway (no table). Pass empty string to clear table. */
  @IsOptional()
  @IsString()
  tableCode?: string | null;

  @IsOptional()
  @IsString()
  note?: string | null;

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => OrderItemDto)
  items!: OrderItemDto[];
}

@Controller('v1/orders')
export class OrdersController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly realtime: RealtimeGateway,
  ) {}

  private async resolveTableId(
    restaurantId: string,
    tableCode?: string | null,
  ): Promise<string | null> {
    const code = tableCode?.trim();
    if (!code) {
      return null;
    }
    const table = await this.prisma.table.findUnique({
      where: {
        restaurantId_code: {
          restaurantId,
          code,
        },
      },
    });
    if (!table || !table.isActive) {
      throw new NotFoundException('Table not found');
    }
    return table.id;
  }

  private async buildOrderItems(
    restaurantId: string,
    items: OrderItemDto[],
  ) {
    const menuItems = await this.prisma.menuItem.findMany({
      where: {
        id: { in: items.map((i) => i.menuItemId) },
        restaurantId,
      },
      include: {
        optionGroups: { include: { options: true } },
      },
    });

    if (menuItems.length !== items.length) {
      throw new BadRequestException('Invalid menu items');
    }

    const itemMap = new Map(menuItems.map((m) => [m.id, m]));
    let total = 0;

    const orderItemsData = items.map((item) => {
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

    return { orderItemsData, total };
  }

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

    const tableId = await this.resolveTableId(
      restaurant.id,
      dto.tableCode,
    );
    const { orderItemsData, total } = await this.buildOrderItems(
      restaurant.id,
      dto.items,
    );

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

    this.realtime.emitOrderCreated(restaurant.id, order);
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
        items: {
          include: {
            options: true,
            menuItem: { include: { translations: true } },
          },
        },
        table: true,
        restaurant: {
          select: { id: true, name: true, slug: true, logoUrl: true },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  /** Latest open order for a guest table (SUBMITTED / PREPARING / READY). */
  @Public()
  @Get('public/active')
  async getActivePublic(
    @Query('restaurantSlug') restaurantSlug: string,
    @Query('tableCode') tableCode: string,
  ) {
    if (!restaurantSlug?.trim() || !tableCode?.trim()) {
      throw new BadRequestException(
        'restaurantSlug and tableCode are required',
      );
    }

    const restaurant = await this.prisma.restaurant.findUnique({
      where: { slug: restaurantSlug.trim() },
    });
    if (!restaurant || !restaurant.isActive) {
      throw new NotFoundException('Restaurant not found');
    }

    const table = await this.prisma.table.findUnique({
      where: {
        restaurantId_code: {
          restaurantId: restaurant.id,
          code: tableCode.trim(),
        },
      },
    });
    if (!table || !table.isActive) {
      throw new NotFoundException('Table not found');
    }

    return this.prisma.order.findFirst({
      where: {
        restaurantId: restaurant.id,
        tableId: table.id,
        status: {
          in: [
            OrderStatus.SUBMITTED,
            OrderStatus.PREPARING,
            OrderStatus.READY,
          ],
        },
      },
      orderBy: { createdAt: 'desc' },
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

  @Roles(Role.SUPER_ADMIN, Role.RESTAURANT_ADMIN, Role.STAFF)
  @Patch(':id')
  async update(@Param('id') id: string, @Body() dto: UpdateOrderDto) {
    if (!dto.items?.length) {
      throw new BadRequestException('Order must have items');
    }

    const existing = await this.prisma.order.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundException('Order not found');
    }
    if (
      existing.status === OrderStatus.CANCELLED ||
      existing.status === OrderStatus.SERVED
    ) {
      throw new BadRequestException('This order can no longer be edited');
    }

    const tableId = await this.resolveTableId(
      existing.restaurantId,
      dto.tableCode,
    );
    const { orderItemsData, total } = await this.buildOrderItems(
      existing.restaurantId,
      dto.items,
    );

    const order = await this.prisma.$transaction(async (tx) => {
      await tx.orderItem.deleteMany({ where: { orderId: id } });
      return tx.order.update({
        where: { id },
        data: {
          tableId,
          note: dto.note ?? null,
          totalAmount: total,
          items: {
            create: orderItemsData,
          },
        },
        include: {
          items: {
            include: {
              options: true,
              menuItem: { include: { translations: true } },
            },
          },
          table: true,
          restaurant: {
            select: { id: true, name: true, slug: true, logoUrl: true },
          },
        },
      });
    });

    this.realtime.emitOrderUpdated(order.restaurantId, order);
    return order;
  }
}
