import React, { createContext, useContext, useEffect, useMemo } from 'react';
import { useAuth } from '@/hooks/useAuth';
import { firebaseClient } from '@/services/firebaseClient';
import { useAppStore } from '@/stores/useAppStore';
import { AccentColor, ThemeMode } from '@/types/hardware';

export type ResolvedThemeName = 'obsidian' | 'pearl';

interface ThemeContextValue {
  theme: ThemeMode;
  resolvedTheme: ResolvedThemeName;
  isDark: boolean;
  accentColor: AccentColor;
  setTheme: (theme: ThemeMode) => void;
  setAccentColor: (accent: AccentColor) => void;
}

const ThemeContext = createContext<ThemeContextValue>({
  theme: 'dark',
  resolvedTheme: 'obsidian',
  isDark: true,
  accentColor: 'theme',
  setTheme: () => undefined,
  setAccentColor: () => undefined,
});

function resolveThemeName(mode: ThemeMode): ResolvedThemeName {
  if (mode === 'light') return 'pearl';
  if (mode === 'dark') return 'obsidian';
  if (typeof window !== 'undefined' && window.matchMedia) {
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'obsidian' : 'pearl';
  }
  return 'obsidian';
}

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const theme = useAppStore((s) => s.theme);
  const setThemeStore = useAppStore((s) => s.setTheme);
  const accentColor = useAppStore((s) => s.accentColor);
  const setAccentStore = useAppStore((s) => s.setAccentColor);
  const animationsEnabled = useAppStore((s) => s.animationsEnabled);
  const reducedMotion = useAppStore((s) => s.reducedMotion);
  const cloudSyncEnabled = useAppStore((s) => s.cloudSyncEnabled);
  const { user } = useAuth();

  const [systemPrefersDark, setSystemPrefersDark] = React.useState<boolean>(() =>
    typeof window !== 'undefined' && window.matchMedia
      ? window.matchMedia('(prefers-color-scheme: dark)').matches
      : true,
  );

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return undefined;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = (e: MediaQueryListEvent) => setSystemPrefersDark(e.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  const resolvedTheme: ResolvedThemeName =
    theme === 'system'
      ? systemPrefersDark
        ? 'obsidian'
        : 'pearl'
      : resolveThemeName(theme);

  const isDark = resolvedTheme === 'obsidian';

  useEffect(() => {
    const root = document.documentElement;
    root.classList.remove('dark', 'light');
    root.classList.add(isDark ? 'dark' : 'light');
    root.setAttribute('data-theme', resolvedTheme);
    root.style.colorScheme = isDark ? 'dark' : 'light';

    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) {
      meta.setAttribute('content', isDark ? '#0A0A0A' : '#FFFFFF');
    }
  }, [isDark, resolvedTheme]);

  useEffect(() => {
    document.documentElement.setAttribute('data-accent', accentColor);
  }, [accentColor]);

  useEffect(() => {
    document.documentElement.setAttribute(
      'data-reduced-motion',
      reducedMotion || !animationsEnabled ? 'true' : 'false',
    );
  }, [reducedMotion, animationsEnabled]);

  const syncIfEnabled = (nextTheme: ThemeMode, nextAccent: AccentColor) => {
    if (cloudSyncEnabled && user) {
      firebaseClient
        .syncPreferences(user.uid, {
          theme: nextTheme,
          accentColor: nextAccent,
          animationsEnabled,
          reducedMotion,
          cloudSyncEnabled,
        })
        .catch(() => undefined);
    }
  };

  const setTheme = (nextTheme: ThemeMode) => {
    setThemeStore(nextTheme);
    syncIfEnabled(nextTheme, accentColor);
  };

  const setAccentColor = (nextAccent: AccentColor) => {
    setAccentStore(nextAccent);
    syncIfEnabled(theme, nextAccent);
  };

  const value = useMemo<ThemeContextValue>(
    () => ({
      theme,
      resolvedTheme,
      isDark,
      accentColor,
      setTheme,
      setAccentColor,
    }),
    [theme, resolvedTheme, isDark, accentColor],
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  return useContext(ThemeContext);
}
