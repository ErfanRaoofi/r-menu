import {
  CanActivate,
  ExecutionContext,
  Injectable,
  SetMetadata,
  UnauthorizedException,
  ForbiddenException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Role } from '@prisma/client';

export const ROLES_KEY = 'roles';
export const Roles = (...roles: Role[]) => SetMetadata(ROLES_KEY, roles);

export const PUBLIC_KEY = 'isPublic';
export const Public = () => SetMetadata(PUBLIC_KEY, true);

export const RESTAURANT_SCOPED_KEY = 'restaurantScoped';
export const RestaurantScoped = () => SetMetadata(RESTAURANT_SCOPED_KEY, true);

@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const isPublic = this.reflector.getAllAndOverride<boolean>(PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) {
      return true;
    }

    const requiredRoles = this.reflector.getAllAndOverride<Role[]>(ROLES_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    const request = context.switchToHttp().getRequest();
    const user = request.user as
      | {
          id: string;
          roles: Array<{ role: Role; restaurantId: string | null }>;
        }
      | undefined;

    if (!user) {
      throw new UnauthorizedException();
    }

    if (!requiredRoles?.length) {
      return true;
    }

    const restaurantId =
      request.params?.restaurantId ||
      request.body?.restaurantId ||
      request.query?.restaurantId;

    const hasRole = user.roles.some((r) => {
      if (!requiredRoles.includes(r.role)) {
        return false;
      }
      if (r.role === Role.SUPER_ADMIN) {
        return true;
      }
      if (!restaurantId) {
        return true;
      }
      return r.restaurantId === restaurantId;
    });

    if (!hasRole) {
      throw new ForbiddenException('Insufficient role');
    }

    return true;
  }
}
