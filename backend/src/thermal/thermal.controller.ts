import { Controller, Get, UseGuards } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { LocalApiGuard } from '../security/local-api.guard';
import { ThermalService } from './thermal.service';

@ApiTags('hardware')
@UseGuards(LocalApiGuard)
@Controller('hardware/thermal')
export class ThermalController {
  constructor(private readonly thermalService: ThermalService) {}

  @Get()
  @ApiOperation({ summary: 'Get thermal sensor readings and CPU package temperature' })
  async getThermal() {
    return this.thermalService.getThermalInfo();
  }
}
