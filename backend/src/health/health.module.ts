import { Module } from '@nestjs/common';
import { GeminiService } from '../ai/gemini.service';
import { OllamaModule } from '../ollama/ollama.module';
import { HealthController } from './health.controller';

@Module({
  imports: [OllamaModule],
  controllers: [HealthController],
  providers: [GeminiService],
})
export class HealthModule {}
