import { Controller, Delete, Get, Query, UseGuards } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { LocalApiGuard } from '../security/local-api.guard';
import { ToolsService } from './tools.service';

@ApiTags('tools')
@UseGuards(LocalApiGuard)
@Controller('tools')
export class ToolsController {
  constructor(private readonly toolsService: ToolsService) {}

  @Get('activity')
  @ApiOperation({ summary: 'Get recent AI hardware tool execution activity and security audit logs' })
  getActivity(@Query('limit') limit?: string) {
    const parsedLimit = Math.min(Math.max(parseInt(limit ?? '50', 10) || 50, 1), 200);
    return {
      registeredTools: this.toolsService.getRegisteredToolNames(),
      entries: this.toolsService.getActivityLog(parsedLimit),
    };
  }

  @Delete('activity')
  @ApiOperation({ summary: 'Clear in-memory tool activity audit buffer' })
  clearActivity() {
    this.toolsService.clearActivityLog();
    return { cleared: true };
  }
}
