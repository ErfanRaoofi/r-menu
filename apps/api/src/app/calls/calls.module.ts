import { Module } from '@nestjs/common';
import { CallsController } from './calls.controller';
import { RealtimeModule } from '../realtime/realtime.module';

@Module({
  imports: [RealtimeModule],
  controllers: [CallsController],
})
export class CallsModule {}
