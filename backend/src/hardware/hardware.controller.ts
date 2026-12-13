import { Controller, Get, UseGuards } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { LocalApiGuard } from '../security/local-api.guard';
import { HardwareService } from './hardware.service';

@ApiTags('hardware')
@UseGuards(LocalApiGuard)
@Controller('hardware')
export class HardwareController {
  constructor(private readonly hardwareService: HardwareService) {}

  @Get('overview')
  @ApiOperation({ summary: 'Get aggregated live hardware overview across all subsystems' })
  async getOverview() {
    return this.hardwareService.getOverview();
  }

  @Get('system')
  @ApiOperation({ summary: 'Get OS, kernel, motherboard, and uptime information' })
  async getSystem() {
    const [system, motherboard, uptime] = await Promise.all([
      this.hardwareService.getSystemInfo(),
      this.hardwareService.getMotherboardInfo(),
      this.hardwareService.getSystemUptime(),
    ]);
    return { system, motherboard, uptime };
  }
}
