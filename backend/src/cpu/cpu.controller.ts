import { Controller, Get, UseGuards } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { LocalApiGuard } from '../security/local-api.guard';
import { CpuService } from './cpu.service';

@ApiTags('hardware')
@UseGuards(LocalApiGuard)
@Controller('hardware/cpu')
export class CpuController {
  constructor(private readonly cpuService: CpuService) {}

  @Get()
  @ApiOperation({ summary: 'Get verified CPU specifications and live utilization' })
  async getCpu() {
    const [info, usage] = await Promise.all([
      this.cpuService.getCpuInfo(),
      this.cpuService.getCpuUsage(),
    ]);
    return { info, usage };
  }
}
