import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { OllamaToolSchema } from '../tools/tool.types';

export interface GeminiPart {
  text?: string;
  thoughtSignature?: string;
  functionCall?: {
    id?: string;
    name: string;
    args?: Record<string, unknown>;
  };
  functionResponse?: {
    id?: string;
    name: string;
    response: Record<string, unknown>;
  };
}

export interface GeminiContent {
  role: 'user' | 'model';
  parts: GeminiPart[];
}

export interface GeminiModelSummary {
  name: string;
  sizeBytes: number;
  modifiedAt: string;
  family: string;
  parameterSize: string;
  toolCallingRecommended: boolean;
  provider: 'gemini';
}

export class GeminiError extends Error {
  constructor(
    public readonly code: 'GEMINI_UNAVAILABLE' | 'GEMINI_AUTH_ERROR' | 'GEMINI_TIMEOUT' | 'GEMINI_ERROR',
    message: string,
  ) {
    super(message);
    this.name = 'GeminiError';
  }
}

@Injectable()
export class GeminiService {
  private readonly logger = new Logger(GeminiService.name);

  constructor(private readonly configService: ConfigService) {}

  getApiKey(): string {
    return (this.configService.get<string>('geminiApiKey') ?? '').trim();
  }

  isConfigured(): boolean {
    return this.getApiKey().length > 0;
  }

  getDefaultModel(): string {
    return (this.configService.get<string>('geminiModel') ?? 'gemini-3.5-flash-lite').trim();
  }

  getAvailableModels(): GeminiModelSummary[] {
    if (!this.isConfigured()) {
      return [];
    }
    const now = new Date().toISOString();
    return [
      {
        name: 'gemini-3.5-flash-lite',
        sizeBytes: 0,
        modifiedAt: now,
        family: 'gemini',
        parameterSize: 'Cloud API',
        toolCallingRecommended: true,
        provider: 'gemini',
      },
      {
        name: 'gemini-3.5-flash',
        sizeBytes: 0,
        modifiedAt: now,
        family: 'gemini',
        parameterSize: 'Cloud API',
        toolCallingRecommended: true,
        provider: 'gemini',
      },
      {
        name: 'gemini-flash-latest',
        sizeBytes: 0,
        modifiedAt: now,
        family: 'gemini',
        parameterSize: 'Cloud API',
        toolCallingRecommended: true,
        provider: 'gemini',
      },
      {
        name: 'gemini-pro-latest',
        sizeBytes: 0,
        modifiedAt: now,
        family: 'gemini',
        parameterSize: 'Cloud API',
        toolCallingRecommended: true,
        provider: 'gemini',
      },
    ];
  }

  async generateWithTools(params: {
    model?: string;
    systemPrompt: string;
    contents: GeminiContent[];
    tools?: OllamaToolSchema[];
    signal?: AbortSignal;
  }): Promise<{ parts: GeminiPart[] }> {
    const apiKey = this.getApiKey();
    if (!apiKey) {
      throw new GeminiError(
        'GEMINI_UNAVAILABLE',
        'GEMINI_API_KEY is not configured on the backend.',
      );
    }

    const rawModel = params.model?.trim() || this.getDefaultModel();
    const model = rawModel.replace(/^models\//, '');
    const timeoutMs = this.configService.get<number>('ollamaTimeoutMs') ?? 45000;

    const timeoutController = new AbortController();
    const timer = setTimeout(() => timeoutController.abort(), timeoutMs);
    const combinedSignal = params.signal
      ? AbortSignal.any([params.signal, timeoutController.signal])
      : timeoutController.signal;

    try {
      const functionDeclarations = (params.tools ?? []).map((t) => ({
        name: t.function.name,
        description: t.function.description,
      }));

      const body: Record<string, unknown> = {
        systemInstruction: {
          parts: [{ text: params.systemPrompt }],
        },
        contents: params.contents,
        generationConfig: {
          temperature: 0.1,
        },
      };

      if (functionDeclarations.length > 0) {
        body.tools = [{ functionDeclarations }];
      }

      const response = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-goog-api-key': apiKey,
          },
          body: JSON.stringify(body),
          signal: combinedSignal,
        },
      );

      if (!response.ok) {
        const errText = await response.text().catch(() => '');
        if (response.status === 401 || response.status === 403) {
          throw new GeminiError(
            'GEMINI_AUTH_ERROR',
            'Gemini API key was rejected or lacks permission for this model.',
          );
        }
        throw new GeminiError(
          'GEMINI_ERROR',
          `Gemini API returned HTTP ${response.status}: ${errText.slice(0, 220)}`,
        );
      }

      const json = (await response.json()) as {
        candidates?: Array<{
          content?: {
            parts?: GeminiPart[];
          };
        }>;
      };

      const parts = json.candidates?.[0]?.content?.parts ?? [];
      if (parts.length === 0) {
        throw new GeminiError('GEMINI_ERROR', 'Gemini returned an empty response.');
      }

      return { parts };
    } catch (error) {
      if (error instanceof GeminiError) {
        throw error;
      }
      if (error instanceof Error && error.name === 'AbortError') {
        if (params.signal?.aborted) {
          throw error;
        }
        throw new GeminiError(
          'GEMINI_TIMEOUT',
          `Gemini request timed out after ${timeoutMs}ms.`,
        );
      }
      this.logger.warn(`Gemini request failed: ${String(error)}`);
      throw new GeminiError(
        'GEMINI_UNAVAILABLE',
        'Unable to reach Google Gemini API from the local backend.',
      );
    } finally {
      clearTimeout(timer);
    }
  }
}
