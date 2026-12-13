import { Module } from '@nestjs/common';
import { StorageController } from './storage.controller';
import { StorageService } from './storage.service';
import { HardwareCacheService } from '../hardware/hardware-cache.service';

@Module({
  controllers: [StorageController],
  providers: [StorageService, HardwareCacheService],
  exports: [StorageService],
})
export class StorageModule {}
