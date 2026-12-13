import { Module } from '@nestjs/common';
import { CpuController } from './cpu.controller';
import { CpuService } from './cpu.service';
import { HardwareCacheService } from '../hardware/hardware-cache.service';

@Module({
  controllers: [CpuController],
  providers: [CpuService, HardwareCacheService],
  exports: [CpuService],
})
export class CpuModule {}
