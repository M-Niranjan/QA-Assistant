import { z } from 'zod';

export const ChatRequestSchema = z.object({
  message: z.string().min(1, 'Message is required').max(4000),
  conversationId: z.string().max(120).optional(),
  model: z.string().max(120).optional(),
  stream: z.boolean().optional().default(true),
  history: z
    .array(
      z.object({
        role: z.enum(['user', 'assistant']),
        content: z.string().max(4000),
      }),
    )
    .max(20)
    .optional()
    .default([]),
});

export type ChatRequestDto = z.infer<typeof ChatRequestSchema>;
