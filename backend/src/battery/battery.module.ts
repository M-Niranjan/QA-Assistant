import { Module } from '@nestjs/common';
import { BatteryController } from './battery.controller';
import { BatteryService } from './battery.service';
import { HardwareCacheService } from '../hardware/hardware-cache.service';

@Module({
  controllers: [BatteryController],
  providers: [BatteryService, HardwareCacheService],
  exports: [BatteryService],
})
export class BatteryModule {}
