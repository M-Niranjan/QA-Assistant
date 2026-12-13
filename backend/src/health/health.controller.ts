import { Controller, Get } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import * as os from 'os';
import { GeminiService } from '../ai/gemini.service';
import { OllamaService } from '../ollama/ollama.service';

@ApiTags('health')
@Controller('health')
export class HealthController {
  constructor(
    private readonly ollamaService: OllamaService,
    private readonly geminiService: GeminiService,
    private readonly configService: ConfigService,
  ) {}

  @Get()
  @ApiOperation({ summary: 'Check local HardwareIQ backend, Ollama, and Gemini AI status' })
  async getHealth() {
    const ollama = await this.ollamaService.listModels();
    const geminiAvailable = this.geminiService.isConfigured();
    const provider = (this.configService.get<string>('aiProvider') ?? 'auto').toLowerCase();
    const activeProvider =
      geminiAvailable && (provider === 'gemini' || (provider === 'auto' && !ollama.available))
        ? 'gemini'
        : 'ollama';

    return {
      status: 'ok',
      service: 'hardwareiq-backend',
      version: '1.0.0',
      platform: os.platform(),
      isLinux: os.platform() === 'linux',
      arch: os.arch(),
      uptimeSeconds: Math.floor(process.uptime()),
      aiProvider: activeProvider,
      aiReady: ollama.available || geminiAvailable,
      gemini: {
        available: geminiAvailable,
        defaultModel: this.geminiService.getDefaultModel(),
      },
      ollama: {
        available: ollama.available,
        baseUrl: ollama.baseUrl,
        defaultModel: ollama.defaultModel,
        modelCount: ollama.models.length,
        error: ollama.error ?? null,
      },
      timestamp: new Date().toISOString(),
    };
  }
}
