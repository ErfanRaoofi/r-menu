import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { ConfigModule } from '@nestjs/config';
import { PrismaModule } from '@menu/data-access-prisma';
import { AuthModule } from './auth/auth.module';
import { RestaurantsModule } from './restaurants/restaurants.module';
import { UsersModule } from './users/users.module';
import { MenuModule } from './menu/menu.module';
import { TablesModule } from './tables/tables.module';
import { CallsModule } from './calls/calls.module';
import { OrdersModule } from './orders/orders.module';
import { RealtimeModule } from './realtime/realtime.module';
import { UploadsModule } from './uploads/uploads.module';
import { NavMenusModule } from './nav-menus/nav-menus.module';
import { RolesGuard } from './common/roles.decorator';
import { JwtAuthGuard } from './common/jwt-auth.guard';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    PrismaModule,
    AuthModule,
    RestaurantsModule,
    UsersModule,
    MenuModule,
    TablesModule,
    CallsModule,
    OrdersModule,
    RealtimeModule,
    UploadsModule,
    NavMenusModule,
  ],
  providers: [
    { provide: APP_GUARD, useClass: JwtAuthGuard },
    { provide: APP_GUARD, useClass: RolesGuard },
  ],
})
export class AppModule {}
