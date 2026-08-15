import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  Req,
} from '@nestjs/common';
import {
  IsArray,
  IsBoolean,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  MinLength,
} from 'class-validator';
import { Type } from 'class-transformer';
import { Role } from '@prisma/client';
import { Roles } from '../common/roles.decorator';
import { AuthActor, NavMenusService } from './nav-menus.service';

class CreateNavMenuDto {
  @IsString()
  @MinLength(2)
  key!: string;

  @IsString()
  @MinLength(1)
  title!: string;

  @IsString()
  @MinLength(1)
  route!: string;

  @IsString()
  @MinLength(1)
  icon!: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  sortOrder?: number;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;

  @IsArray()
  @IsEnum(Role, { each: true })
  roles!: Role[];
}

class UpdateNavMenuDto {
  @IsOptional()
  @IsString()
  @MinLength(2)
  key?: string;

  @IsOptional()
  @IsString()
  @MinLength(1)
  title?: string;

  @IsOptional()
  @IsString()
  @MinLength(1)
  route?: string;

  @IsOptional()
  @IsString()
  @MinLength(1)
  icon?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  sortOrder?: number;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;

  @IsOptional()
  @IsArray()
  @IsEnum(Role, { each: true })
  roles?: Role[];
}

@Controller('v1/nav-menus')
export class NavMenusController {
  constructor(private readonly navMenus: NavMenusService) {}

  /** Sidebar items for the current user (any authenticated role). */
  @Get('mine')
  mine(
    @Req() req: { user: AuthActor },
    @Query('restaurantId') restaurantId?: string,
  ) {
    return this.navMenus.listMine(req.user, restaurantId || null);
  }

  @Roles(Role.SUPER_ADMIN)
  @Get()
  listAll() {
    return this.navMenus.listAll();
  }

  @Roles(Role.SUPER_ADMIN)
  @Post()
  create(@Body() dto: CreateNavMenuDto) {
    return this.navMenus.create(dto);
  }

  @Roles(Role.SUPER_ADMIN)
  @Patch(':id')
  update(@Param('id') id: string, @Body() dto: UpdateNavMenuDto) {
    return this.navMenus.update(id, dto);
  }

  @Roles(Role.SUPER_ADMIN)
  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.navMenus.remove(id);
  }
}
