import { Module } from '@nestjs/common';
import { HardwareController } from './hardware.controller';
import { HardwareService } from './hardware.service';
import { HardwareCacheService } from './hardware-cache.service';
import { CpuModule } from '../cpu/cpu.module';
import { MemoryModule } from '../memory/memory.module';
import { StorageModule } from '../storage/storage.module';
import { GpuModule } from '../gpu/gpu.module';
import { BatteryModule } from '../battery/battery.module';
import { ThermalModule } from '../thermal/thermal.module';

@Module({
  imports: [
    CpuModule,
    MemoryModule,
    StorageModule,
    GpuModule,
    BatteryModule,
    ThermalModule,
  ],
  controllers: [HardwareController],
  providers: [HardwareService, HardwareCacheService],
  exports: [HardwareService, HardwareCacheService],
})
export class HardwareModule {}
