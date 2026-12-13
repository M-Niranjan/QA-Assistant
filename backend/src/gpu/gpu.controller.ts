import { Controller, Get, UseGuards } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { LocalApiGuard } from '../security/local-api.guard';
import { GpuService } from './gpu.service';

@ApiTags('hardware')
@UseGuards(LocalApiGuard)
@Controller('hardware/gpu')
export class GpuController {
  constructor(private readonly gpuService: GpuService) {}

  @Get()
  @ApiOperation({ summary: 'Get detected integrated and dedicated GPU devices' })
  async getGpu() {
    return this.gpuService.getGpuInfo();
  }
}
