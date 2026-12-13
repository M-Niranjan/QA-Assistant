import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { APP_CONFIG } from '@/config/env';
import { AccentColor, OperatingMode, ThemeMode } from '@/types/hardware';
import { isLoopbackUrl, isMobileDevice, isRemoteHostedOrigin } from '@/utils/device';

interface AppState {
  mode: OperatingMode;
  theme: ThemeMode;
  accentColor: AccentColor;
  sidebarCollapsed: boolean;
  liveApiUrl: string;
  localApiKey: string;
  selectedModel: string;
  animationsEnabled: boolean;
  reducedMotion: boolean;
  cloudSyncEnabled: boolean;
  privacyExcludeSensitive: boolean;
  setMode: (mode: OperatingMode) => void;
  setTheme: (theme: ThemeMode) => void;
  setAccentColor: (accent: AccentColor) => void;
  toggleSidebar: () => void;
  setSidebarCollapsed: (collapsed: boolean) => void;
  setLiveApiUrl: (url: string) => void;
  setLocalApiKey: (key: string) => void;
  setSelectedModel: (model: string) => void;
  setAnimationsEnabled: (enabled: boolean) => void;
  setReducedMotion: (reduced: boolean) => void;
  setCloudSyncEnabled: (enabled: boolean) => void;
  setPrivacyExcludeSensitive: (exclude: boolean) => void;
}

export const useAppStore = create<AppState>()(
  persist(
    (set) => ({
      mode: APP_CONFIG.defaultMode,
      theme: 'dark',
      accentColor: 'theme',
      sidebarCollapsed: false,
      liveApiUrl: APP_CONFIG.defaultLiveApiUrl,
      localApiKey: APP_CONFIG.defaultLocalApiKey,
      selectedModel: 'auto',
      animationsEnabled: true,
      reducedMotion: false,
      cloudSyncEnabled: false,
      privacyExcludeSensitive: true,
      setMode: (mode) => set({ mode }),
      setTheme: (theme) => set({ theme }),
      setAccentColor: (accentColor) => set({ accentColor }),
      toggleSidebar: () => set((s) => ({ sidebarCollapsed: !s.sidebarCollapsed })),
      setSidebarCollapsed: (sidebarCollapsed) => set({ sidebarCollapsed }),
      setLiveApiUrl: (liveApiUrl) => set({ liveApiUrl: liveApiUrl.replace(/\/+$/, '') }),
      setLocalApiKey: (localApiKey) => set({ localApiKey }),
      setSelectedModel: (selectedModel) => set({ selectedModel }),
      setAnimationsEnabled: (animationsEnabled) => set({ animationsEnabled }),
      setReducedMotion: (reducedMotion) => set({ reducedMotion }),
      setCloudSyncEnabled: (cloudSyncEnabled) => set({ cloudSyncEnabled }),
      setPrivacyExcludeSensitive: (privacyExcludeSensitive) => set({ privacyExcludeSensitive }),
    }),
    {
      name: 'hardwareiq-preferences',
      version: 3,
      migrate: (persistedState: unknown, version: number) => {
        const st = (persistedState ?? {}) as Record<string, unknown>;
        if (st.selectedModel === 'qwen2.5:7b-instruct') {
          st.selectedModel = 'auto';
        }
        // Recover mobile browsers previously left in Live Mode against unreachable loopback 127.0.0.1
        if (version < 3 && isMobileDevice() && isRemoteHostedOrigin()) {
          const url =
            typeof st.liveApiUrl === 'string'
              ? st.liveApiUrl
              : APP_CONFIG.defaultLiveApiUrl;
          if (st.mode === 'live' && isLoopbackUrl(url)) {
            st.mode = APP_CONFIG.defaultMode;
          }
        }
        return st;
      },
      partialize: (state) => ({
        mode: state.mode,
        theme: state.theme,
        accentColor: state.accentColor,
        sidebarCollapsed: state.sidebarCollapsed,
        liveApiUrl: state.liveApiUrl,
        selectedModel: state.selectedModel,
        animationsEnabled: state.animationsEnabled,
        reducedMotion: state.reducedMotion,
        cloudSyncEnabled: state.cloudSyncEnabled,
        privacyExcludeSensitive: state.privacyExcludeSensitive,
      }),
    },
  ),
);
