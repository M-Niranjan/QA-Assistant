import { Controller, Get, Post, UseGuards } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { LocalApiGuard } from '../security/local-api.guard';
import { DiagnosticsService } from './diagnostics.service';

@ApiTags('diagnostics')
@UseGuards(LocalApiGuard)
@Controller('diagnostics')
export class DiagnosticsController {
  constructor(private readonly diagnosticsService: DiagnosticsService) {}

  @Post()
  @ApiOperation({ summary: 'Run a fresh read-only hardware and tool availability diagnostic sweep' })
  async runDiagnostics() {
    return this.diagnosticsService.runDiagnostics();
  }

  @Get()
  @ApiOperation({ summary: 'Get latest diagnostic report and recent history' })
  async getDiagnostics() {
    return this.diagnosticsService.getDiagnosticsHistory();
  }
}
