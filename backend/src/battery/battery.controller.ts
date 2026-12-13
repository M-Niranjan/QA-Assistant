import { Controller, Get, UseGuards } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { LocalApiGuard } from '../security/local-api.guard';
import { BatteryService } from './battery.service';

@ApiTags('hardware')
@UseGuards(LocalApiGuard)
@Controller('hardware/battery')
export class BatteryController {
  constructor(private readonly batteryService: BatteryService) {}

  @Get()
  @ApiOperation({ summary: 'Get battery state, capacity, health estimate, and power telemetry' })
  async getBattery() {
    return this.batteryService.getBatteryInfo();
  }
}
