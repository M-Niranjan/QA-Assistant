import { Controller, Get, UseGuards } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { LocalApiGuard } from '../security/local-api.guard';
import { GeminiService } from '../ai/gemini.service';
import { OllamaService } from './ollama.service';

@ApiTags('ai')
@UseGuards(LocalApiGuard)
@Controller('ai')
export class OllamaController {
  constructor(
    private readonly ollamaService: OllamaService,
    private readonly geminiService: GeminiService,
    private readonly configService: ConfigService,
  ) {}

  @Get('models')
  @ApiOperation({ summary: 'List available Gemini and local Ollama models' })
  async listModels() {
    const ollama = await this.ollamaService.listModels();
    const geminiModels = this.geminiService.getAvailableModels();
    const provider = (this.configService.get<string>('aiProvider') ?? 'auto').toLowerCase();
    const useGeminiDefault =
      this.geminiService.isConfigured() &&
      (provider === 'gemini' || (provider === 'auto' && !ollama.available));

    return {
      available: ollama.available || geminiModels.length > 0,
      baseUrl: useGeminiDefault ? 'https://generativelanguage.googleapis.com' : ollama.baseUrl,
      defaultModel: useGeminiDefault
        ? this.geminiService.getDefaultModel()
        : ollama.defaultModel,
      provider: useGeminiDefault ? 'gemini' : 'ollama',
      models: [...geminiModels, ...ollama.models],
      error: ollama.available || geminiModels.length > 0 ? undefined : ollama.error,
    };
  }
}
