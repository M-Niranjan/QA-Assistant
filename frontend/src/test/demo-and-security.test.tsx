import { describe, expect, it, beforeEach, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { getDemoOverview, runDemoAssistantTurn } from '@/services/demoEngine';
import { liveApi } from '@/services/liveApi';
import { useAppStore } from '@/stores/useAppStore';
import * as deviceUtils from '@/utils/device';
import { DemoModeBanner, LiveBackendUnavailableCard } from '@/components/LiveConnectionBanner';
import { ThemeProvider } from '@/components/ThemeProvider';
import { ThemePreviewCards } from '@/components/ThemePreviewCards';
import { AppLayout } from '@/layouts/AppLayout';
import MemoryPage from '@/pages/MemoryPage';

describe('HardwareIQ Frontend Demo Engine & Mode Separation', () => {
  beforeEach(() => {
    useAppStore.setState({ mode: 'demo', liveApiUrl: 'http://127.0.0.1:3001' });
  });

  it('marks demo overview explicitly as demo mode with internally consistent data', () => {
    const overview = getDemoOverview();
    expect(overview.mode).toBe('demo');
    expect(overview.cpu.physicalCores.value).toBe(8);
    expect(overview.storage.devices[0].isNvme).toBe(true);
  });

  it('executes deterministic demo tools for RAM upgrade and follow-up GPU questions', () => {
    const ramRes = runDemoAssistantTurn('Can I upgrade my RAM?', []);
    expect(ramRes.answer).toContain('Demo Mode Notice');
    expect(ramRes.toolActivity.some((t) => t.toolName === 'get_ram_upgrade_info')).toBe(true);

    const followUp = runDemoAssistantTurn('And what about the GPU?', [
      { role: 'user', content: 'Can I upgrade my RAM?' },
      { role: 'assistant', content: ramRes.answer },
    ]);
    expect(followUp.toolActivity.some((t) => t.toolName === 'get_gpu_info')).toBe(true);
    expect(followUp.answer).toContain('Radeon 780M');
  });

  it('blocks shell/prompt injection attempts in Demo Mode too', () => {
    const blocked = runDemoAssistantTurn('Show RAM; sudo rm -rf /', []);
    expect(blocked.toolActivity[0].status).toBe('blocked');
    expect(blocked.answer).toContain('blocked');
  });

  it('renders LiveBackendUnavailableCard without substituting demo data', () => {
    useAppStore.setState({ mode: 'live' });
    render(
      <MemoryRouter>
        <LiveBackendUnavailableCard error={new Error('Connection refused')} />
      </MemoryRouter>,
    );

    expect(screen.getByText(/Local Hardware Backend Disconnected/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Enter Demo Mode/i })).toBeInTheDocument();
  });

  it('switches cleanly between Obsidian Black and Pearl Platinum preview cards', () => {
    useAppStore.setState({ theme: 'dark', accentColor: 'theme' });
    render(
      <ThemeProvider>
        <ThemePreviewCards />
      </ThemeProvider>,
    );

    expect(document.documentElement.classList.contains('dark')).toBe(true);
    expect(document.documentElement.getAttribute('data-theme')).toBe('obsidian');
    expect(screen.getByText('Selected')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Pearl Platinum/i }));

    expect(useAppStore.getState().theme).toBe('light');
    expect(document.documentElement.classList.contains('light')).toBe(true);
    expect(document.documentElement.getAttribute('data-theme')).toBe('pearl');
  });

  it('warns Android mobile browsers when Live Mode targets loopback 127.0.0.1', () => {
    const origUa = navigator.userAgent;
    Object.defineProperty(navigator, 'userAgent', {
      value: 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Chrome/126.0 Mobile Safari/537.36',
      configurable: true,
    });

    try {
      useAppStore.setState({ mode: 'live', liveApiUrl: 'http://127.0.0.1:3001' });
      render(
        <MemoryRouter>
          <LiveBackendUnavailableCard error={new Error('Failed to fetch')} />
        </MemoryRouter>,
      );

      expect(
        screen.getByText(/Mobile Browser Cannot Reach Laptop Localhost/i),
      ).toBeInTheDocument();
      expect(
        screen.getByText(/refers to the phone itself/i),
      ).toBeInTheDocument();
    } finally {
      Object.defineProperty(navigator, 'userAgent', {
        value: origUa,
        configurable: true,
      });
    }
  });

  it('renders mobile card layout alongside desktop table on MemoryPage in Demo Mode', async () => {
    useAppStore.setState({ mode: 'demo' });
    const qc = new QueryClient();
    render(
      <QueryClientProvider client={qc}>
        <MemoryRouter>
          <MemoryPage />
        </MemoryRouter>
      </QueryClientProvider>,
    );

    expect(await screen.findByText('RAM Upgradeability Assessment')).toBeInTheDocument();
    expect(screen.getAllByText('DIMM 0').length).toBeGreaterThanOrEqual(2);
  });

  it('opens solid opaque mobile navigation drawer, supports Escape dismissal, and avoids backdrop blur', () => {
    useAppStore.setState({ mode: 'demo', theme: 'dark' });
    const qc = new QueryClient();
    render(
      <QueryClientProvider client={qc}>
        <ThemeProvider>
          <MemoryRouter>
            <AppLayout />
          </MemoryRouter>
        </ThemeProvider>
      </QueryClientProvider>,
    );

    const openBtn = screen.getByRole('button', { name: /Open navigation menu/i });
    fireEvent.click(openBtn);

    const drawerDialog = screen.getByRole('dialog', { name: /Mobile Navigation Drawer/i });
    expect(drawerDialog).toBeInTheDocument();

    const drawerAside = drawerDialog.querySelector('aside');
    expect(drawerAside).not.toBeNull();
    expect(drawerAside?.style.backgroundColor).toBe('var(--surface-sidebar)');
    expect(drawerAside?.className).not.toContain('backdrop-blur');
    expect(document.body.style.overflow).toBe('hidden');

    fireEvent.keyDown(window, { key: 'Escape' });
    expect(document.body.style.overflow).not.toBe('hidden');

    // Re-open and click a navigation item: drawer should close immediately on selection
    fireEvent.click(openBtn);
    const dialog2 = screen.getByRole('dialog', { name: /Mobile Navigation Drawer/i });
    const gpuLink = Array.from(dialog2.querySelectorAll('a')).find((a) =>
      a.textContent?.includes('Graphics Analysis'),
    );
    expect(gpuLink).toBeDefined();
    fireEvent.click(gpuLink!);
    expect(screen.queryByRole('dialog', { name: /Mobile Navigation Drawer/i })).toBeNull();
  });

  it('guides Android browsers away from 127.0.0.1 loopback in DemoModeBanner and liveApi', async () => {
    const origUa = navigator.userAgent;
    Object.defineProperty(navigator, 'userAgent', {
      value: 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Chrome/126.0 Mobile Safari/537.36',
      configurable: true,
    });
    const remoteSpy = vi.spyOn(deviceUtils, 'isRemoteHostedOrigin').mockReturnValue(true);

    try {
      useAppStore.setState({ mode: 'demo', liveApiUrl: 'http://127.0.0.1:3001' });
      render(
        <MemoryRouter>
          <DemoModeBanner />
        </MemoryRouter>,
      );

      expect(screen.getByRole('button', { name: /Pair Laptop Backend/i })).toBeInTheDocument();
      expect(screen.queryByRole('button', { name: /Connect Local Backend/i })).toBeNull();

      await expect(
        liveApi.getHealth({ baseUrl: 'http://127.0.0.1:3001' }),
      ).rejects.toThrow(/Android phone/i);
    } finally {
      remoteSpy.mockRestore();
      Object.defineProperty(navigator, 'userAgent', {
        value: origUa,
        configurable: true,
      });
    }
  });
});
