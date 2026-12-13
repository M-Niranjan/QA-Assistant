import { Controller, Get, UseGuards } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { LocalApiGuard } from '../security/local-api.guard';
import { MemoryService } from './memory.service';

@ApiTags('hardware')
@UseGuards(LocalApiGuard)
@Controller('hardware/memory')
export class MemoryController {
  constructor(private readonly memoryService: MemoryService) {}

  @Get()
  @ApiOperation({ summary: 'Get memory usage, physical DIMM slots, and upgradeability analysis' })
  async getMemory() {
    const [info, slots, upgrade] = await Promise.all([
      this.memoryService.getMemoryInfo(),
      this.memoryService.getMemorySlots(),
      this.memoryService.getRamUpgradeInfo(),
    ]);
    return { info, slots, upgrade };
  }
}
