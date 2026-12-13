import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { OllamaToolSchema } from '../tools/tool.types';

export interface OllamaToolCall {
  function: {
    name: string;
    arguments?: Record<string, unknown>;
  };
}

export interface OllamaMessage {
  role: 'system' | 'user' | 'assistant' | 'tool';
  content: string;
  tool_calls?: OllamaToolCall[];
}

export interface OllamaModelInfo {
  name: string;
  sizeBytes: number;
  modifiedAt: string;
  family?: string;
  parameterSize?: string;
  toolCallingRecommended: boolean;
}

export interface OllamaModelsResponse {
  available: boolean;
  baseUrl: string;
  defaultModel: string;
  models: OllamaModelInfo[];
  error?: string;
}

export interface OllamaChatResponse {
  message: OllamaMessage;
  done: boolean;
}

export class OllamaError extends Error {
  constructor(
    public readonly code: 'OLLAMA_UNAVAILABLE' | 'MODEL_NOT_FOUND' | 'OLLAMA_TIMEOUT' | 'OLLAMA_ERROR',
    message: string,
  ) {
    super(message);
    this.name = 'OllamaError';
  }
}

@Injectable()
export class OllamaService {
  private readonly logger = new Logger(OllamaService.name);

  constructor(private readonly configService: ConfigService) {}

  getBaseUrl(): string {
    return this.configService.get<string>('ollamaBaseUrl') ?? 'http://127.0.0.1:11434';
  }

  getDefaultModel(): string {
    return this.configService.get<string>('ollamaModel') ?? 'qwen2.5:7b-instruct';
  }

  async listModels(): Promise<OllamaModelsResponse> {
    const baseUrl = this.getBaseUrl();
    const defaultModel = this.getDefaultModel();

    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 3000);
      const response = await fetch(`${baseUrl}/api/tags`, {
        method: 'GET',
        signal: controller.signal,
      }).finally(() => clearTimeout(timer));

      if (!response.ok) {
        return {
          available: false,
          baseUrl,
          defaultModel,
          models: [],
          error: `Ollama responded with HTTP ${response.status}.`,
        };
      }

      const data = (await response.json()) as {
        models?: Array<{
          name: string;
          size: number;
          modified_at: string;
          details?: { family?: string; parameter_size?: string };
        }>;
      };

      const models: OllamaModelInfo[] = (data.models ?? []).map((m) => ({
        name: m.name,
        sizeBytes: m.size,
        modifiedAt: m.modified_at,
        family: m.details?.family,
        parameterSize: m.details?.parameter_size,
        toolCallingRecommended: /qwen2\.5|qwen3|llama3\.1|llama3\.2|mistral/i.test(m.name),
      }));

      return {
        available: true,
        baseUrl,
        defaultModel,
        models,
      };
    } catch (error) {
      const msg =
        error instanceof Error && error.name === 'AbortError'
          ? 'Timed out connecting to local Ollama service.'
          : 'Local Ollama service is not reachable at ' + baseUrl;
      return {
        available: false,
        baseUrl,
        defaultModel,
        models: [],
        error: msg,
      };
    }
  }

  async chatCompletion(params: {
    model?: string;
    messages: OllamaMessage[];
    tools?: OllamaToolSchema[];
    signal?: AbortSignal;
  }): Promise<OllamaChatResponse> {
    const baseUrl = this.getBaseUrl();
    const model = params.model?.trim() || this.getDefaultModel();
    const timeoutMs = this.configService.get<number>('ollamaTimeoutMs') ?? 45000;

    const timeoutController = new AbortController();
    const timer = setTimeout(() => timeoutController.abort(), timeoutMs);
    const combinedSignal = params.signal
      ? AbortSignal.any([params.signal, timeoutController.signal])
      : timeoutController.signal;

    try {
      const body: Record<string, unknown> = {
        model,
        messages: params.messages,
        stream: false,
        options: {
          temperature: 0.1,
        },
      };
      if (params.tools && params.tools.length > 0) {
        body.tools = params.tools;
      }

      const response = await fetch(`${baseUrl}/api/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
        signal: combinedSignal,
      });

      if (!response.ok) {
        const text = await response.text().catch(() => '');
        if (response.status === 404 || /model.*not found/i.test(text)) {
          throw new OllamaError(
            'MODEL_NOT_FOUND',
            `Ollama model '${model}' is not pulled locally. Run 'ollama pull ${model}' and retry.`,
          );
        }
        throw new OllamaError(
          'OLLAMA_ERROR',
          `Ollama returned HTTP ${response.status}: ${text.slice(0, 200)}`,
        );
      }

      const json = (await response.json()) as {
        message?: OllamaMessage;
        done?: boolean;
      };
      if (!json.message) {
        throw new OllamaError('OLLAMA_ERROR', 'Ollama returned an empty response payload.');
      }

      return {
        message: json.message,
        done: Boolean(json.done ?? true),
      };
    } catch (error) {
      if (error instanceof OllamaError) {
        throw error;
      }
      if (error instanceof Error && error.name === 'AbortError') {
        if (params.signal?.aborted) {
          throw error;
        }
        throw new OllamaError(
          'OLLAMA_TIMEOUT',
          `Ollama request timed out after ${timeoutMs}ms.`,
        );
      }
      this.logger.warn(`Ollama request failed: ${String(error)}`);
      throw new OllamaError(
        'OLLAMA_UNAVAILABLE',
        `Cannot connect to Ollama at ${baseUrl}. Ensure Ollama is installed and running ('ollama serve').`,
      );
    } finally {
      clearTimeout(timer);
    }
  }

  async *streamFinalChat(params: {
    model?: string;
    messages: OllamaMessage[];
    signal?: AbortSignal;
  }): AsyncGenerator<string, void, unknown> {
    const baseUrl = this.getBaseUrl();
    const model = params.model?.trim() || this.getDefaultModel();
    const timeoutMs = this.configService.get<number>('ollamaTimeoutMs') ?? 45000;

    const timeoutController = new AbortController();
    const timer = setTimeout(() => timeoutController.abort(), timeoutMs);
    const combinedSignal = params.signal
      ? AbortSignal.any([params.signal, timeoutController.signal])
      : timeoutController.signal;

    try {
      const response = await fetch(`${baseUrl}/api/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model,
          messages: params.messages,
          stream: true,
          options: { temperature: 0.1 },
        }),
        signal: combinedSignal,
      });

      if (!response.ok || !response.body) {
        throw new OllamaError('OLLAMA_ERROR', `Ollama streaming failed with HTTP ${response.status}.`);
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() ?? '';

        for (const line of lines) {
          const trimmed = line.trim();
          if (!trimmed) continue;
          try {
            const chunk = JSON.parse(trimmed) as { message?: { content?: string }; done?: boolean };
            if (chunk.message?.content) {
              yield chunk.message.content;
            }
          } catch {
            // Skip malformed partial chunk
          }
        }
      }
    } finally {
      clearTimeout(timer);
    }
  }
}
