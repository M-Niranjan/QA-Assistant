import { Module } from '@nestjs/common';
import { ThermalController } from './thermal.controller';
import { ThermalService } from './thermal.service';
import { HardwareCacheService } from '../hardware/hardware-cache.service';

@Module({
  controllers: [ThermalController],
  providers: [ThermalService, HardwareCacheService],
  exports: [ThermalService],
})
export class ThermalModule {}
