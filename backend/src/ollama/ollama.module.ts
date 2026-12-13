import { Module } from '@nestjs/common';
import { GeminiService } from '../ai/gemini.service';
import { OllamaController } from './ollama.controller';
import { OllamaService } from './ollama.service';

@Module({
  controllers: [OllamaController],
  providers: [OllamaService, GeminiService],
  exports: [OllamaService],
})
export class OllamaModule {}
