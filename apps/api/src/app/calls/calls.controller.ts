import {
  Body,
  Controller,
  Get,
  NotFoundException,
  Param,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { IsEnum, IsOptional, IsString } from 'class-validator';
import { Role, WaiterCallStatus } from '@prisma/client';
import { PrismaService } from '@menu/data-access-prisma';
import { Public, Roles } from '../common/roles.decorator';
import { RealtimeGateway } from '../realtime/realtime.gateway';

class CreateCallDto {
  @IsString()
  restaurantSlug!: string;

  @IsString()
  tableCode!: string;

  @IsOptional()
  @IsString()
  note?: string;
}

class UpdateCallDto {
  @IsEnum(WaiterCallStatus)
  status!: WaiterCallStatus;
}

@Controller('v1/calls')
export class CallsController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly realtime: RealtimeGateway,
  ) {}

  @Public()
  @Post()
  async create(@Body() dto: CreateCallDto) {
    const restaurant = await this.prisma.restaurant.findUnique({
      where: { slug: dto.restaurantSlug },
    });
    if (!restaurant) {
      throw new NotFoundException('Restaurant not found');
    }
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

    const call = await this.prisma.waiterCall.create({
      data: {
        restaurantId: restaurant.id,
        tableId: table.id,
        note: dto.note,
      },
      include: { table: true },
    });

    this.realtime.emitWaiterCall(restaurant.id, call);
    return call;
  }

  @Roles(Role.SUPER_ADMIN, Role.RESTAURANT_ADMIN, Role.STAFF)
  @Get()
  list(
    @Query('restaurantId') restaurantId: string,
    @Query('status') status?: WaiterCallStatus,
  ) {
    return this.prisma.waiterCall.findMany({
      where: {
        restaurantId,
        ...(status ? { status } : {}),
      },
      include: { table: true },
      orderBy: { createdAt: 'desc' },
    });
  }

  @Roles(Role.SUPER_ADMIN, Role.RESTAURANT_ADMIN, Role.STAFF)
  @Patch(':id')
  async update(@Param('id') id: string, @Body() dto: UpdateCallDto) {
    const call = await this.prisma.waiterCall.update({
      where: { id },
      data: { status: dto.status },
      include: { table: true },
    });
    this.realtime.emitWaiterCall(call.restaurantId, call);
    return call;
  }
}
