import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useAppStore } from '@/stores/useAppStore';
import { useChatStore } from '@/stores/useChatStore';
import {
  getDemoBatteryInfo,
  getDemoCpuInfo,
  getDemoCpuUsage,
  getDemoDiagnostics,
  getDemoGpuInfo,
  getDemoMemory,
  getDemoOverview,
  getDemoStorage,
  getDemoSystem,
  getDemoThermalInfo,
} from '@/services/demoEngine';
import { liveApi } from '@/services/liveApi';
import { isMobileLoopbackTarget, isRemoteHostedOrigin } from '@/utils/device';

function useLiveOpts() {
  const baseUrl = useAppStore((s) => s.liveApiUrl);
  const apiKey = useAppStore((s) => s.localApiKey);
  return { baseUrl, apiKey };
}

function shouldRetryLiveQuery(baseUrl: string): boolean {
  return !(isMobileLoopbackTarget(baseUrl) && isRemoteHostedOrigin());
}

export function useBackendHealth() {
  const mode = useAppStore((s) => s.mode);
  const opts = useLiveOpts();

  return useQuery({
    queryKey: ['health', mode, opts.baseUrl],
    queryFn: async () => {
      if (mode === 'demo') {
        return {
          status: 'demo',
          service: 'hardwareiq-demo-engine',
          version: '1.0.0',
          platform: 'linux (demo)',
          isLinux: true,
          arch: 'x64',
          uptimeSeconds: 184320,
          ollama: {
            available: false,
            baseUrl: 'demo://deterministic-tools',
            defaultModel: 'Demo Deterministic Tool Engine',
            modelCount: 1,
            error: null,
          },
          timestamp: new Date().toISOString(),
        };
      }
      return liveApi.getHealth(opts);
    },
    refetchInterval: mode === 'live' && shouldRetryLiveQuery(opts.baseUrl) ? 15000 : false,
    retry: () => shouldRetryLiveQuery(opts.baseUrl),
    staleTime: 8000,
  });
}

export function useHardwareOverview() {
  const mode = useAppStore((s) => s.mode);
  const opts = useLiveOpts();

  return useQuery({
    queryKey: ['hardware', 'overview', mode, opts.baseUrl],
    queryFn: async () => {
      if (mode === 'demo') return getDemoOverview();
      return liveApi.getOverview(opts);
    },
    refetchInterval: mode === 'live' && shouldRetryLiveQuery(opts.baseUrl) ? 8000 : false,
    staleTime: 5000,
    retry: () => shouldRetryLiveQuery(opts.baseUrl),
  });
}

export function useCpuData() {
  const mode = useAppStore((s) => s.mode);
  const opts = useLiveOpts();

  return useQuery({
    queryKey: ['hardware', 'cpu', mode, opts.baseUrl],
    queryFn: async () => {
      if (mode === 'demo') {
        return { info: getDemoCpuInfo(), usage: getDemoCpuUsage() };
      }
      return liveApi.getCpu(opts);
    },
    refetchInterval: mode === 'live' && shouldRetryLiveQuery(opts.baseUrl) ? 5000 : false,
    staleTime: 3000,
    retry: () => shouldRetryLiveQuery(opts.baseUrl),
  });
}

export function useMemoryData() {
  const mode = useAppStore((s) => s.mode);
  const opts = useLiveOpts();

  return useQuery({
    queryKey: ['hardware', 'memory', mode, opts.baseUrl],
    queryFn: async () => {
      if (mode === 'demo') return getDemoMemory();
      return liveApi.getMemory(opts);
    },
    refetchInterval: mode === 'live' && shouldRetryLiveQuery(opts.baseUrl) ? 6000 : false,
    staleTime: 4000,
    retry: () => shouldRetryLiveQuery(opts.baseUrl),
  });
}

export function useStorageData() {
  const mode = useAppStore((s) => s.mode);
  const opts = useLiveOpts();

  return useQuery({
    queryKey: ['hardware', 'storage', mode, opts.baseUrl],
    queryFn: async () => {
      if (mode === 'demo') return getDemoStorage();
      return liveApi.getStorage(opts);
    },
    staleTime: 15000,
    retry: () => shouldRetryLiveQuery(opts.baseUrl),
  });
}

export function useGpuData() {
  const mode = useAppStore((s) => s.mode);
  const opts = useLiveOpts();

  return useQuery({
    queryKey: ['hardware', 'gpu', mode, opts.baseUrl],
    queryFn: async () => {
      if (mode === 'demo') return getDemoGpuInfo();
      return liveApi.getGpu(opts);
    },
    staleTime: 20000,
    retry: () => shouldRetryLiveQuery(opts.baseUrl),
  });
}

export function useBatteryData() {
  const mode = useAppStore((s) => s.mode);
  const opts = useLiveOpts();

  return useQuery({
    queryKey: ['hardware', 'battery', mode, opts.baseUrl],
    queryFn: async () => {
      if (mode === 'demo') return getDemoBatteryInfo();
      return liveApi.getBattery(opts);
    },
    refetchInterval: mode === 'live' && shouldRetryLiveQuery(opts.baseUrl) ? 10000 : false,
    staleTime: 5000,
    retry: () => shouldRetryLiveQuery(opts.baseUrl),
  });
}

export function useThermalData() {
  const mode = useAppStore((s) => s.mode);
  const opts = useLiveOpts();

  return useQuery({
    queryKey: ['hardware', 'thermal', mode, opts.baseUrl],
    queryFn: async () => {
      if (mode === 'demo') return getDemoThermalInfo();
      return liveApi.getThermal(opts);
    },
    refetchInterval: mode === 'live' && shouldRetryLiveQuery(opts.baseUrl) ? 5000 : false,
    staleTime: 3000,
    retry: () => shouldRetryLiveQuery(opts.baseUrl),
  });
}

export function useSystemData() {
  const mode = useAppStore((s) => s.mode);
  const opts = useLiveOpts();

  return useQuery({
    queryKey: ['hardware', 'system', mode, opts.baseUrl],
    queryFn: async () => {
      if (mode === 'demo') return getDemoSystem();
      return liveApi.getSystem(opts);
    },
    staleTime: 30000,
    retry: () => shouldRetryLiveQuery(opts.baseUrl),
  });
}

export function useAiModels() {
  const mode = useAppStore((s) => s.mode);
  const opts = useLiveOpts();

  return useQuery({
    queryKey: ['ai', 'models', mode, opts.baseUrl],
    queryFn: async () => {
      if (mode === 'demo') {
        return {
          available: true,
          baseUrl: 'demo://deterministic',
          defaultModel: 'Demo Deterministic Tool Engine',
          models: [
            {
              name: 'Demo Deterministic Tool Engine',
              sizeBytes: 0,
              modifiedAt: new Date().toISOString(),
              family: 'deterministic',
              parameterSize: 'Sample Fixtures',
              toolCallingRecommended: true,
            },
          ],
        };
      }
      return liveApi.getAiModels(opts);
    },
    staleTime: 15000,
    retry: () => shouldRetryLiveQuery(opts.baseUrl),
  });
}

export function useToolActivity() {
  const mode = useAppStore((s) => s.mode);
  const opts = useLiveOpts();
  const demoEntries = useChatStore((s) => s.demoToolActivity);

  return useQuery({
    queryKey: ['tools', 'activity', mode, opts.baseUrl, demoEntries.length],
    queryFn: async () => {
      if (mode === 'demo') {
        return {
          registeredTools: [
            'get_cpu_info',
            'get_cpu_usage',
            'get_memory_info',
            'get_memory_slots',
            'get_ram_upgrade_info',
            'get_storage_info',
            'get_storage_health',
            'get_gpu_info',
            'get_battery_info',
            'get_temperature_info',
            'get_motherboard_info',
            'get_system_info',
            'get_system_uptime',
          ],
          entries: demoEntries,
        };
      }
      return liveApi.getToolActivity(opts);
    },
    refetchInterval: mode === 'live' && shouldRetryLiveQuery(opts.baseUrl) ? 4000 : false,
    staleTime: 2000,
    retry: () => shouldRetryLiveQuery(opts.baseUrl),
  });
}

export function useDiagnostics() {
  const mode = useAppStore((s) => s.mode);
  const opts = useLiveOpts();
  const queryClient = useQueryClient();

  const query = useQuery({
    queryKey: ['diagnostics', mode, opts.baseUrl],
    queryFn: async () => {
      if (mode === 'demo') {
        const rep = getDemoDiagnostics();
        return { latest: rep, history: [rep] };
      }
      return liveApi.getDiagnostics(opts);
    },
    staleTime: 20000,
    retry: () => shouldRetryLiveQuery(opts.baseUrl),
  });

  const runMutation = useMutation({
    mutationFn: async () => {
      if (mode === 'demo') {
        return getDemoDiagnostics();
      }
      return liveApi.runDiagnostics(opts);
    },
    onSuccess: (report) => {
      queryClient.setQueryData(
        ['diagnostics', mode, opts.baseUrl],
        (prev: { latest: typeof report; history: typeof report[] } | undefined) => ({
          latest: report,
          history: [report, ...(prev?.history ?? [])].slice(0, 20),
        }),
      );
    },
  });

  return { ...query, runDiagnostics: runMutation };
}
