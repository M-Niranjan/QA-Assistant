import {
  BackendHealth,
  BatteryInfo,
  CpuInfo,
  CpuUsage,
  DiagnosticReport,
  GpuInfo,
  HardwareOverview,
  MemoryInfo,
  MemorySlotsInfo,
  MotherboardInfo,
  OllamaModelsResponse,
  RamUpgradeInfo,
  StorageHealthInfo,
  StorageInfo,
  SystemInfo,
  SystemUptime,
  ThermalInfo,
  ToolActivityEntry,
} from '@/types/hardware';
import { isMobileLoopbackTarget, isRemoteHostedOrigin } from '@/utils/device';

export interface LiveApiOptions {
  baseUrl: string;
  apiKey?: string;
}

const MOBILE_LOOPBACK_ERROR =
  'On an Android phone, 127.0.0.1 refers to the phone itself—not your laptop. Switch to Demo Mode or configure a paired HTTPS laptop tunnel URL in Settings.';

function assertReachableFromMobile(baseUrl: string): void {
  if (isMobileLoopbackTarget(baseUrl) && isRemoteHostedOrigin()) {
    throw new Error(MOBILE_LOOPBACK_ERROR);
  }
}

function buildHeaders(apiKey?: string): Record<string, string> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  if (apiKey && apiKey.trim()) {
    headers['x-hardwareiq-key'] = apiKey.trim();
  }
  return headers;
}

async function fetchJson<T>(
  opts: LiveApiOptions,
  path: string,
  init?: RequestInit,
): Promise<T> {
  assertReachableFromMobile(opts.baseUrl);
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 12000);
  const signal = init?.signal
    ? AbortSignal.any([init.signal, controller.signal])
    : controller.signal;

  try {
    const res = await fetch(`${opts.baseUrl}${path}`, {
      ...init,
      headers: {
        ...buildHeaders(opts.apiKey),
        ...(init?.headers ?? {}),
      },
      signal,
    });

    if (!res.ok) {
      const errBody = await res.json().catch(() => null) as { message?: string } | null;
      throw new Error(errBody?.message || `Backend request failed (${res.status})`);
    }
    return (await res.json()) as T;
  } finally {
    clearTimeout(timeout);
  }
}

export const liveApi = {
  getHealth: (opts: LiveApiOptions) => fetchJson<BackendHealth>(opts, '/api/health'),
  getOverview: (opts: LiveApiOptions) =>
    fetchJson<HardwareOverview>(opts, '/api/hardware/overview'),
  getCpu: (opts: LiveApiOptions) =>
    fetchJson<{ info: CpuInfo; usage: CpuUsage }>(opts, '/api/hardware/cpu'),
  getMemory: (opts: LiveApiOptions) =>
    fetchJson<{ info: MemoryInfo; slots: MemorySlotsInfo; upgrade: RamUpgradeInfo }>(
      opts,
      '/api/hardware/memory',
    ),
  getStorage: (opts: LiveApiOptions) =>
    fetchJson<{ info: StorageInfo; health: StorageHealthInfo }>(
      opts,
      '/api/hardware/storage',
    ),
  getGpu: (opts: LiveApiOptions) => fetchJson<GpuInfo>(opts, '/api/hardware/gpu'),
  getBattery: (opts: LiveApiOptions) =>
    fetchJson<BatteryInfo>(opts, '/api/hardware/battery'),
  getThermal: (opts: LiveApiOptions) =>
    fetchJson<ThermalInfo>(opts, '/api/hardware/thermal'),
  getSystem: (opts: LiveApiOptions) =>
    fetchJson<{ system: SystemInfo; motherboard: MotherboardInfo; uptime: SystemUptime }>(
      opts,
      '/api/hardware/system',
    ),
  getToolActivity: (opts: LiveApiOptions) =>
    fetchJson<{ registeredTools: string[]; entries: ToolActivityEntry[] }>(
      opts,
      '/api/tools/activity',
    ),
  clearToolActivity: (opts: LiveApiOptions) =>
    fetchJson<{ cleared: boolean }>(opts, '/api/tools/activity', { method: 'DELETE' }),
  getAiModels: (opts: LiveApiOptions) =>
    fetchJson<OllamaModelsResponse>(opts, '/api/ai/models'),
  getDiagnostics: (opts: LiveApiOptions) =>
    fetchJson<{ latest: DiagnosticReport; history: DiagnosticReport[] }>(
      opts,
      '/api/diagnostics',
    ),
  runDiagnostics: (opts: LiveApiOptions) =>
    fetchJson<DiagnosticReport>(opts, '/api/diagnostics', { method: 'POST' }),

  async streamChat(
    opts: LiveApiOptions,
    payload: {
      message: string;
      history: Array<{ role: 'user' | 'assistant'; content: string }>;
      model?: string;
    },
    callbacks: {
      signal?: AbortSignal;
      onStatus?: (data: { phase: string; model: string }) => void;
      onToolStart?: (data: { toolName: string; reason: string }) => void;
      onToolResult?: (entry: ToolActivityEntry) => void;
      onToken?: (token: string) => void;
      onDone?: (data: { answer: string; model: string; toolActivity: ToolActivityEntry[] }) => void;
      onError?: (err: { code: string; message: string }) => void;
    },
  ): Promise<void> {
    assertReachableFromMobile(opts.baseUrl);
    let res: Response;
    try {
      res = await fetch(`${opts.baseUrl}/api/chat`, {
        method: 'POST',
        headers: buildHeaders(opts.apiKey),
        body: JSON.stringify({ ...payload, stream: true }),
        signal: callbacks.signal,
      });
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') {
        throw err;
      }
      throw new Error(
        `Cannot reach local backend at ${opts.baseUrl}. Start the NestJS server ('npm run dev:backend') or switch to Demo Mode.`,
      );
    }

    if (!res.ok || !res.body) {
      const errBody = await res.json().catch(() => null) as { message?: string } | null;
      throw new Error(errBody?.message || `Chat stream failed (${res.status})`);
    }

    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';

    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const blocks = buffer.split('\n\n');
      buffer = blocks.pop() ?? '';

      for (const block of blocks) {
        const lines = block.split('\n');
        let eventName = 'message';
        let dataLine = '';
        for (const line of lines) {
          if (line.startsWith('event:')) {
            eventName = line.slice(6).trim();
          } else if (line.startsWith('data:')) {
            dataLine += line.slice(5).trim();
          }
        }
        if (!dataLine) continue;
        try {
          const parsed = JSON.parse(dataLine);
          if (eventName === 'status') callbacks.onStatus?.(parsed);
          else if (eventName === 'tool_start') callbacks.onToolStart?.(parsed);
          else if (eventName === 'tool_result') callbacks.onToolResult?.(parsed);
          else if (eventName === 'token') callbacks.onToken?.(parsed.content ?? '');
          else if (eventName === 'done') callbacks.onDone?.(parsed);
          else if (eventName === 'error') callbacks.onError?.(parsed);
        } catch {
          // Ignore incomplete JSON line
        }
      }
    }
  },
};
