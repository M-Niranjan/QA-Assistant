import { Module } from '@nestjs/common';
import { GpuController } from './gpu.controller';
import { GpuService } from './gpu.service';
import { HardwareCacheService } from '../hardware/hardware-cache.service';

@Module({
  controllers: [GpuController],
  providers: [GpuService, HardwareCacheService],
  exports: [GpuService],
})
export class GpuModule {}
