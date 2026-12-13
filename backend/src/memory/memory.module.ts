import { Module } from '@nestjs/common';
import { MemoryController } from './memory.controller';
import { MemoryService } from './memory.service';
import { HardwareCacheService } from '../hardware/hardware-cache.service';

@Module({
  controllers: [MemoryController],
  providers: [MemoryService, HardwareCacheService],
  exports: [MemoryService],
})
export class MemoryModule {}
