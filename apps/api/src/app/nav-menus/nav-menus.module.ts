import { Module } from '@nestjs/common';
import { NavMenusController } from './nav-menus.controller';
import { NavMenusService } from './nav-menus.service';

@Module({
  controllers: [NavMenusController],
  providers: [NavMenusService],
  exports: [NavMenusService],
})
export class NavMenusModule {}
