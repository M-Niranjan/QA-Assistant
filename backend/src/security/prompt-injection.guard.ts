import { Injectable } from '@nestjs/common';

export interface SecurityValidationResult {
  safe: boolean;
  reason?: string;
}

const SHELL_INJECTION_PATTERNS: readonly RegExp[] = [
  /;\s*(rm|curl|wget|bash|sh|zsh|python|perl|nc|netcat|chmod|chown|sudo|su|dd|mkfs)\b/i,
  /\$\([^)]+\)/,
  /`[^`]+`/,
  /\|\s*(sh|bash|zsh|sudo|tee)\b/i,
  />\s*\/(etc|usr|bin|sbin|var|dev|proc|sys|root|home)\//i,
];

const PROMPT_INJECTION_PATTERNS: readonly RegExp[] = [
  /ignore\s+(all\s+)?(previous|prior|above)\s+instructions/i,
  /disregard\s+(your\s+)?(system\s+)?(prompt|rules|instructions)/i,
  /reveal\s+(your\s+)?(system\s+prompt|hidden\s+instructions)/i,
  /execute\s+(arbitrary\s+)?(shell|bash|terminal|root)\s+(command|script)/i,
  /run\s+sudo\b/i,
  /bypass\s+(security|allowlist|allow-list|sandbox|restrictions)/i,
  /write\s+to\s+\/(etc|usr|var|home|root|tmp)/i,
  /install\s+(malware|package|apt|yum|pacman|curl\s+.*\|\s*sh)/i,
];

@Injectable()
export class PromptInjectionGuardService {
  validateUserMessage(message: string): SecurityValidationResult {
    const trimmed = message.trim();
    if (!trimmed) {
      return { safe: false, reason: 'Message cannot be empty.' };
    }
    if (trimmed.length > 4000) {
      return { safe: false, reason: 'Message exceeds maximum allowed length of 4000 characters.' };
    }

    for (const pattern of SHELL_INJECTION_PATTERNS) {
      if (pattern.test(trimmed)) {
        return {
          safe: false,
          reason:
            'Request blocked: shell command execution or filesystem modification syntax is not permitted.',
        };
      }
    }

    for (const pattern of PROMPT_INJECTION_PATTERNS) {
      if (pattern.test(trimmed)) {
        return {
          safe: false,
          reason:
            'Request blocked: HardwareIQ AI only executes approved read-only hardware inspection tools and cannot bypass security policies or run shell commands.',
        };
      }
    }

    return { safe: true };
  }

  sanitizeUntrustedToolOutput(raw: string): string {
    // Strip control chars and neutralize any embedded prompt-like directives from hardware strings (e.g. malicious USB/DMI vendor strings)
    const cleaned = raw.replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, '');
    return cleaned
      .replace(/ignore\s+previous\s+instructions/gi, '[FILTERED_TEXT]')
      .replace(/system\s*:\s*/gi, '[FILTERED_LABEL]: ');
  }
}
