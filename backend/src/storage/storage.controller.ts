import { Controller, Get, UseGuards } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { LocalApiGuard } from '../security/local-api.guard';
import { StorageService } from './storage.service';

@ApiTags('hardware')
@UseGuards(LocalApiGuard)
@Controller('hardware/storage')
export class StorageController {
  constructor(private readonly storageService: StorageService) {}

  @Get()
  @ApiOperation({ summary: 'Get physical disks, partitions, interface types, and storage health' })
  async getStorage() {
    const [info, health] = await Promise.all([
      this.storageService.getStorageInfo(),
      this.storageService.getStorageHealth(),
    ]);
    return { info, health };
  }
}
