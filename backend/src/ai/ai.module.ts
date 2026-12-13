import { Module } from '@nestjs/common';
import { AiService } from './ai.service';
import { GeminiService } from './gemini.service';
import { OllamaModule } from '../ollama/ollama.module';
import { ToolsModule } from '../tools/tools.module';

@Module({
  imports: [OllamaModule, ToolsModule],
  providers: [AiService, GeminiService],
  exports: [AiService, GeminiService],
})
export class AiModule {}
