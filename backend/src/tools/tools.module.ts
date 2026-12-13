import { Module } from '@nestjs/common';
import { ToolsController } from './tools.controller';
import { ToolsService } from './tools.service';
import { CpuModule } from '../cpu/cpu.module';
import { MemoryModule } from '../memory/memory.module';
import { StorageModule } from '../storage/storage.module';
import { GpuModule } from '../gpu/gpu.module';
import { BatteryModule } from '../battery/battery.module';
import { ThermalModule } from '../thermal/thermal.module';
import { HardwareModule } from '../hardware/hardware.module';

@Module({
  imports: [
    CpuModule,
    MemoryModule,
    StorageModule,
    GpuModule,
    BatteryModule,
    ThermalModule,
    HardwareModule,
  ],
  controllers: [ToolsController],
  providers: [ToolsService],
  exports: [ToolsService],
})
export class ToolsModule {}
