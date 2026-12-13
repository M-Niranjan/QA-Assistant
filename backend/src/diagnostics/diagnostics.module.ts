import { Module } from '@nestjs/common';
import { DiagnosticsController } from './diagnostics.controller';
import { DiagnosticsService } from './diagnostics.service';
import { OllamaModule } from '../ollama/ollama.module';
import { HardwareModule } from '../hardware/hardware.module';
import { ToolsModule } from '../tools/tools.module';

@Module({
  imports: [OllamaModule, HardwareModule, ToolsModule],
  controllers: [DiagnosticsController],
  providers: [DiagnosticsService],
  exports: [DiagnosticsService],
})
export class DiagnosticsModule {}
