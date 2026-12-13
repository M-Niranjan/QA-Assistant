import {
  Body,
  Controller,
  HttpStatus,
  Post,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import { ApiBody, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { Request, Response } from 'express';
import { ZodValidationPipe } from '../common/pipes/zod-validation.pipe';
import { LocalApiGuard } from '../security/local-api.guard';
import { AiService } from '../ai/ai.service';
import { GeminiError } from '../ai/gemini.service';
import { OllamaError } from '../ollama/ollama.service';
import { ChatRequestDto, ChatRequestSchema } from './chat.dto';

@ApiTags('chat')
@UseGuards(LocalApiGuard)
@Controller('chat')
export class ChatController {
  constructor(private readonly aiService: AiService) {}

  @Post()
  @Throttle({ default: { limit: 30, ttl: 60000 } })
  @ApiOperation({
    summary: 'Send a natural-language hardware question to Qwen with secure tool calling (supports SSE streaming)',
  })
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        message: { type: 'string', example: 'Can I upgrade my RAM?' },
        model: { type: 'string', example: 'qwen2.5:7b-instruct' },
        stream: { type: 'boolean', example: true },
        history: { type: 'array', items: { type: 'object' } },
      },
      required: ['message'],
    },
  })
  async chat(
    @Body(new ZodValidationPipe(ChatRequestSchema)) body: ChatRequestDto,
    @Req() req: Request,
    @Res() res: Response,
  ): Promise<void> {
    const abortController = new AbortController();
    req.on('close', () => {
      if (!res.writableEnded) {
        abortController.abort();
      }
    });

    if (!body.stream) {
      try {
        const result = await this.aiService.runConversation({
          message: body.message,
          history: body.history,
          model: body.model,
          signal: abortController.signal,
        });
        res.status(HttpStatus.OK).json(result);
      } catch (error) {
        const status =
          error instanceof OllamaError && error.code === 'OLLAMA_UNAVAILABLE'
            ? HttpStatus.SERVICE_UNAVAILABLE
            : error instanceof GeminiError && error.code === 'GEMINI_AUTH_ERROR'
              ? HttpStatus.UNAUTHORIZED
              : HttpStatus.BAD_GATEWAY;
        res.status(status).json({
          error:
            error instanceof OllamaError || error instanceof GeminiError
              ? error.code
              : 'CHAT_ERROR',
          message: error instanceof Error ? error.message : 'Chat execution failed.',
        });
      }
      return;
    }

    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();

    const writeSse = (event: string, data: unknown) => {
      if (!res.writableEnded) {
        res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
      }
    };

    try {
      await this.aiService.runConversation({
        message: body.message,
        history: body.history,
        model: body.model,
        signal: abortController.signal,
        onEvent: (evt) => {
          writeSse(evt.type, evt.data);
        },
      });
    } catch (error) {
      if (!abortController.signal.aborted) {
        writeSse('error', {
          code:
            error instanceof OllamaError || error instanceof GeminiError
              ? error.code
              : 'CHAT_ERROR',
          message: error instanceof Error ? error.message : 'AI generation failed.',
        });
      }
    } finally {
      if (!res.writableEnded) {
        res.end();
      }
    }
  }
}
