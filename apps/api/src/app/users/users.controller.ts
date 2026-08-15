import {
  Body,
  Controller,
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
  IsEmail,
  IsEnum,
  IsOptional,
  IsString,
  MinLength,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';
import { Role } from '@prisma/client';
import { Roles } from '../common/roles.decorator';
import { AuthActor, UsersService, UserRoleInput } from './users.service';

class UserRoleDto implements UserRoleInput {
  @IsEnum(Role)
  role!: Role;

  @IsOptional()
  @IsString()
  restaurantId!: string | null;
}

class CreateUserDto {
  @IsEmail()
  email!: string;

  @IsString()
  @MinLength(6)
  password!: string;

  @IsString()
  @MinLength(2)
  fullName!: string;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => UserRoleDto)
  roles?: UserRoleDto[];
}

class UpdateUserDto {
  @IsOptional()
  @IsEmail()
  email?: string;

  @IsOptional()
  @IsString()
  @MinLength(2)
  fullName?: string;

  @IsOptional()
  @IsString()
  @MinLength(6)
  password?: string;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => UserRoleDto)
  roles?: UserRoleDto[];
}

class AssignRolesDto {
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => UserRoleDto)
  roles!: UserRoleDto[];
}

@Controller('v1/users')
export class UsersController {
  constructor(private readonly users: UsersService) {}

  @Roles(Role.SUPER_ADMIN)
  @Get()
  findAll() {
    return this.users.findAll();
  }

  @Roles(Role.SUPER_ADMIN, Role.RESTAURANT_ADMIN)
  @Get('lookup')
  lookup(@Query('email') email: string) {
    return this.users.lookupByEmail(email || '');
  }

  @Roles(Role.SUPER_ADMIN, Role.RESTAURANT_ADMIN)
  @Get('by-restaurant/:restaurantId')
  findByRestaurant(@Param('restaurantId') restaurantId: string) {
    return this.users.findByRestaurant(restaurantId);
  }

  @Roles(Role.SUPER_ADMIN, Role.RESTAURANT_ADMIN)
  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.users.findOne(id);
  }

  @Roles(Role.SUPER_ADMIN, Role.RESTAURANT_ADMIN)
  @Post()
  create(
    @Req() req: { user: AuthActor },
    @Body() dto: CreateUserDto,
  ) {
    return this.users.create(req.user, {
      ...dto,
      roles: dto.roles || [],
    });
  }

  @Roles(Role.SUPER_ADMIN, Role.RESTAURANT_ADMIN)
  @Patch(':id')
  update(
    @Req() req: { user: AuthActor },
    @Param('id') id: string,
    @Body() dto: UpdateUserDto,
  ) {
    return this.users.update(req.user, id, dto);
  }

  @Roles(Role.SUPER_ADMIN, Role.RESTAURANT_ADMIN)
  @Post(':id/roles')
  assignRoles(
    @Req() req: { user: AuthActor },
    @Param('id') id: string,
    @Body() dto: AssignRolesDto,
  ) {
    return this.users.assignRoles(req.user, id, dto.roles);
  }

  @Roles(Role.SUPER_ADMIN, Role.RESTAURANT_ADMIN)
  @Post(':id/roles/remove')
  removeRoles(
    @Req() req: { user: AuthActor },
    @Param('id') id: string,
    @Body() dto: AssignRolesDto,
  ) {
    return this.users.removeRoles(req.user, id, dto.roles);
  }
}
