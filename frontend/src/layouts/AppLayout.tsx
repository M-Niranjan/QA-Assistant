import { Suspense, useEffect, useRef, useState } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import {
  Activity,
  BatteryCharging,
  Bot,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Cpu,
  FlaskConical,
  HardDrive,
  LayoutDashboard,
  LogOut,
  MemoryStick,
  Menu,
  MonitorCog,
  Moon,
  Radio,
  Settings,
  ShieldCheck,
  Sparkles,
  Stethoscope,
  Sun,
  TerminalSquare,
  UserCircle2,
  X,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { useTheme } from '@/components/ThemeProvider';
import { useAuth } from '@/hooks/useAuth';
import { useBackendHealth } from '@/hooks/useHardwareData';
import { useVisualViewport } from '@/hooks/useVisualViewport';
import { useAppStore } from '@/stores/useAppStore';
import { cn } from '@/utils/format';
import { AuthModal } from '@/components/AuthModal';

const ROUTE_PREFETCHERS: Record<string, () => Promise<unknown>> = {
  '/': () => import('@/pages/OverviewPage'),
  '/assistant': () => import('@/pages/AssistantPage'),
  '/cpu': () => import('@/pages/CpuPage'),
  '/memory': () => import('@/pages/MemoryPage'),
  '/storage': () => import('@/pages/StoragePage'),
  '/gpu': () => import('@/pages/GpuPage'),
  '/battery-thermal': () => import('@/pages/BatteryThermalPage'),
  '/diagnostics': () => import('@/pages/DiagnosticsPage'),
  '/tools': () => import('@/pages/ToolActivityPage'),
  '/settings': () => import('@/pages/SettingsPage'),
};

interface NavGroup {
  title: string;
  items: Array<{
    to: string;
    label: string;
    icon: typeof LayoutDashboard;
  }>;
}

const NAV_GROUPS: NavGroup[] = [
  {
    title: 'Intelligence',
    items: [
      { to: '/', label: 'System Overview', icon: LayoutDashboard },
      { to: '/assistant', label: 'AI Hardware Assistant', icon: Sparkles },
    ],
  },
  {
    title: 'Subsystems',
    items: [
      { to: '/cpu', label: 'Processor Analysis', icon: Cpu },
      { to: '/memory', label: 'Memory Analysis', icon: MemoryStick },
      { to: '/storage', label: 'Storage Analysis', icon: HardDrive },
      { to: '/gpu', label: 'Graphics Analysis', icon: MonitorCog },
      { to: '/battery-thermal', label: 'Battery & Thermal', icon: BatteryCharging },
    ],
  },
  {
    title: 'System & Audit',
    items: [
      { to: '/diagnostics', label: 'Diagnostics', icon: Stethoscope },
      { to: '/tools', label: 'Tool Activity', icon: TerminalSquare },
      { to: '/settings', label: 'Settings', icon: Settings },
    ],
  },
];

const MOBILE_BOTTOM_TABS = [
  { to: '/', label: 'Overview', icon: LayoutDashboard },
  { to: '/assistant', label: 'Assistant', icon: Sparkles },
  { to: '/memory', label: 'Memory', icon: MemoryStick },
  { to: '/tools', label: 'Tools', icon: TerminalSquare },
];

function WorkspaceFallback() {
  return (
    <div className="mx-auto max-w-7xl space-y-4 p-4 sm:p-6">
      <Skeleton className="h-8 w-52" />
      <div className="grid grid-cols-1 gap-3 min-[480px]:grid-cols-2 lg:grid-cols-4">
        <Skeleton className="h-28 w-full" />
        <Skeleton className="h-28 w-full" />
        <Skeleton className="h-28 w-full" />
        <Skeleton className="h-28 w-full" />
      </div>
      <Skeleton className="h-64 w-full" />
    </div>
  );
}

export function AppLayout() {
  const location = useLocation();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const closeBtnRef = useRef<HTMLButtonElement | null>(null);
  const profileRef = useRef<HTMLDivElement | null>(null);
  const mainRef = useRef<HTMLElement | null>(null);

  const mode = useAppStore((s) => s.mode);
  const setMode = useAppStore((s) => s.setMode);
  const sidebarCollapsed = useAppStore((s) => s.sidebarCollapsed);
  const toggleSidebar = useAppStore((s) => s.toggleSidebar);
  const selectedModel = useAppStore((s) => s.selectedModel);

  const { resolvedTheme, isDark, setTheme } = useTheme();
  const { user, setAuthModalOpen, logout } = useAuth();
  const healthQuery = useBackendHealth();
  const { keyboardOpen } = useVisualViewport();

  const isLiveConnected = mode === 'live' && healthQuery.isSuccess && healthQuery.data?.status === 'ok';
  const geminiReady = Boolean(healthQuery.data?.gemini?.available);
  const ollamaAvailable =
    mode === 'demo'
      ? true
      : Boolean(healthQuery.data?.aiReady ?? (healthQuery.data?.ollama?.available || geminiReady));
  const activeModelDisplay =
    mode === 'demo'
      ? 'Demo Tool Engine'
      : selectedModel !== 'auto'
        ? selectedModel
        : healthQuery.data?.aiProvider === 'gemini' && healthQuery.data?.gemini?.defaultModel
          ? healthQuery.data.gemini.defaultModel
          : healthQuery.data?.ollama?.available
            ? healthQuery.data.ollama.defaultModel
            : 'AI Offline';

  const toggleTheme = () => {
    setTheme(isDark ? 'light' : 'dark');
  };

  const prefetchRoute = (path: string) => {
    ROUTE_PREFETCHERS[path]?.().catch(() => undefined);
  };

  // Warm-prefetch routes on idle for instant switching
  useEffect(() => {
    const timer = window.setTimeout(() => {
      Object.values(ROUTE_PREFETCHERS).forEach((fn) => fn().catch(() => undefined));
    }, 300);
    return () => window.clearTimeout(timer);
  }, []);

  // Always close mobile drawer & profile menu and reset scroll when route changes
  useEffect(() => {
    setMobileMenuOpen(false);
    setProfileOpen(false);
    if (mainRef.current) {
      mainRef.current.scrollTop = 0;
    }
  }, [location.pathname]);

  // Close profile dropdown on outside click or Escape
  useEffect(() => {
    if (!profileOpen) return undefined;
    const onPointerDown = (e: MouseEvent) => {
      if (profileRef.current && !profileRef.current.contains(e.target as Node)) {
        setProfileOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setProfileOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [profileOpen]);

  // Body scroll lock, Escape dismissal & accessible focus when mobile drawer opens
  useEffect(() => {
    if (!mobileMenuOpen) return undefined;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const focusTimer = window.setTimeout(() => {
      closeBtnRef.current?.focus();
    }, 50);

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMobileMenuOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);

    return () => {
      window.clearTimeout(focusTimer);
      window.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = prevOverflow;
    };
  }, [mobileMenuOpen]);

  const renderGroupedNav = (collapsed: boolean, onNavigate?: () => void) => (
    <nav
      aria-label="Primary Navigation"
      className="scroll-touch flex-1 min-h-0 overflow-y-auto overflow-x-hidden px-2.5 py-3 space-y-4"
    >
      {NAV_GROUPS.map((group) => (
        <div key={group.title} className="space-y-0.5">
          {!collapsed && (
            <div className="px-2.5 pb-1 text-[10px] font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
              {group.title}
            </div>
          )}
          {group.items.map((item) => {
            const Icon = item.icon;
            const active =
              item.to === '/'
                ? location.pathname === '/'
                : location.pathname.startsWith(item.to);

            return (
              <NavLink
                key={item.to}
                to={item.to}
                onClick={onNavigate}
                onMouseEnter={() => prefetchRoute(item.to)}
                onTouchStart={() => prefetchRoute(item.to)}
                title={collapsed ? item.label : undefined}
                className={cn(
                  'relative flex min-h-[44px] lg:min-h-[38px] items-center gap-3 rounded-lg px-3 py-2 text-[13px] font-medium transition-colors duration-100',
                  active
                    ? 'bg-[var(--accent-selected-bg)] text-[var(--accent-selected-fg)]'
                    : 'text-[var(--text-secondary)] hover:bg-[var(--surface-hover)] hover:text-[var(--text-primary)]',
                  collapsed && 'justify-center px-2',
                )}
              >
                {active && !collapsed && (
                  <span
                    aria-hidden="true"
                    className="absolute left-0 top-1.5 bottom-1.5 w-[3px] rounded-r-full bg-[var(--accent-primary)]"
                  />
                )}
                <Icon
                  className={cn(
                    'h-4 w-4 shrink-0',
                    active ? 'text-[var(--accent-primary)]' : '',
                  )}
                />
                {!collapsed && <span className="truncate">{item.label}</span>}
              </NavLink>
            );
          })}
        </div>
      ))}
    </nav>
  );

  return (
    <div className="flex h-[100dvh] w-full overflow-hidden bg-[var(--surface-main)] text-[var(--text-primary)]">
      {/* Persistent Stationary Desktop Sidebar */}
      <aside
        style={{ backgroundColor: 'var(--surface-sidebar)' }}
        className={cn(
          'hidden h-full shrink-0 flex-col border-r border-[var(--border-subtle)] bg-[var(--surface-sidebar)] transition-[width] duration-150 ease-out lg:flex relative z-30',
          sidebarCollapsed ? 'w-[72px]' : 'w-64',
        )}
      >
        <div className="flex h-14 shrink-0 items-center justify-between border-b border-[var(--border-subtle)] px-3.5">
          <div className={cn('flex items-center gap-2.5 overflow-hidden', sidebarCollapsed && 'mx-auto')}>
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[var(--accent-selected-bg)] text-[var(--accent-primary)]">
              <Activity className="h-4 w-4" />
            </div>
            {!sidebarCollapsed && (
              <div className="truncate">
                <div className="text-sm font-semibold tracking-tight text-[var(--text-primary)]">
                  HardwareIQ AI
                </div>
                <div className="text-[10px] text-[var(--text-secondary)]">System Intelligence</div>
              </div>
            )}
          </div>
          {!sidebarCollapsed && (
            <button
              type="button"
              onClick={toggleSidebar}
              aria-label="Collapse sidebar"
              className="flex h-8 w-8 items-center justify-center rounded-lg text-[var(--text-secondary)] hover:bg-[var(--surface-hover)] hover:text-[var(--text-primary)]"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
          )}
        </div>

        {sidebarCollapsed && (
          <div className="flex shrink-0 justify-center border-b border-[var(--border-subtle)] py-2">
            <button
              type="button"
              onClick={toggleSidebar}
              aria-label="Expand sidebar"
              className="flex h-8 w-8 items-center justify-center rounded-lg text-[var(--text-secondary)] hover:bg-[var(--surface-hover)] hover:text-[var(--text-primary)]"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        )}

        {renderGroupedNav(sidebarCollapsed)}

        {!sidebarCollapsed && (
          <div className="mt-auto shrink-0 border-t border-[var(--border-subtle)] bg-[var(--surface-sidebar)] p-3">
            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-secondary)] p-3 text-xs">
              <div className="flex items-center justify-between font-medium">
                <span className="flex items-center gap-1.5 text-[var(--text-primary)]">
                  <ShieldCheck className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                  Read-Only Guard
                </span>
                <Badge variant="success">Active</Badge>
              </div>
              <p className="mt-1 text-[11px] text-[var(--text-secondary)]">
                13 allow-listed hardware tools. Zero shell interpolation.
              </p>
            </div>
          </div>
        )}
      </aside>

      {/* Solid Opaque Android Mobile Navigation Drawer */}
      {mobileMenuOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Mobile Navigation Drawer"
          className="fixed inset-0 z-50 flex lg:hidden"
        >
          {/* Subtle dark backdrop overlay behind the drawer */}
          <div
            onClick={() => setMobileMenuOpen(false)}
            className="fixed inset-0 bg-black/65"
          />

          {/* Fully opaque solid drawer — instant dismissal, zero transparency or blur */}
          <aside
            style={{ backgroundColor: 'var(--surface-sidebar)' }}
            className="safe-pt safe-pb relative z-10 flex h-full w-[288px] max-w-[85vw] flex-col rounded-r-xl border-r border-[var(--border-subtle)] bg-[var(--surface-sidebar)] shadow-2xl animate-in slide-in-from-left duration-150"
          >
            {/* Stable Sidebar Header */}
            <div className="flex h-14 shrink-0 items-center justify-between gap-2 border-b border-[var(--border-subtle)] bg-[var(--surface-sidebar)] px-4">
              <div className="flex min-w-0 items-center gap-2.5">
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[var(--accent-selected-bg)] text-[var(--accent-primary)]">
                  <Activity className="h-4 w-4" />
                </div>
                <div className="min-w-0">
                  <div className="truncate text-sm font-semibold text-[var(--text-primary)]">
                    HardwareIQ AI
                  </div>
                  <div className="flex items-center gap-1.5 text-[11px] text-[var(--text-secondary)]">
                    <span
                      className={cn(
                        'inline-block h-1.5 w-1.5 shrink-0 rounded-full',
                        mode === 'demo'
                          ? 'bg-[var(--accent-primary)]'
                          : isLiveConnected
                            ? 'bg-emerald-500'
                            : 'bg-red-500',
                      )}
                    />
                    <span className="truncate">
                      {mode === 'demo'
                        ? 'Demo Mode'
                        : isLiveConnected
                          ? 'Live Connected'
                          : 'Backend Offline'}
                    </span>
                    {mode === 'live' && !isLiveConnected && (
                      <button
                        type="button"
                        onClick={() => {
                          setMode('demo');
                          setMobileMenuOpen(false);
                        }}
                        className="ml-1 shrink-0 rounded-md bg-primary/15 px-1.5 py-0.5 text-[10px] font-medium text-primary hover:bg-primary/25"
                      >
                        Use Demo
                      </button>
                    )}
                  </div>
                </div>
              </div>
              <button
                ref={closeBtnRef}
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Close navigation menu"
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-[var(--text-secondary)] hover:bg-[var(--surface-hover)] hover:text-[var(--text-primary)]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Independently Scrollable Grouped Navigation */}
            {renderGroupedNav(false, () => setMobileMenuOpen(false))}

            {/* Solid Bottom-Anchored Sidebar Footer */}
            <div
              style={{ backgroundColor: 'var(--surface-sidebar)' }}
              className="mt-auto shrink-0 space-y-2.5 border-t border-[var(--border-subtle)] bg-[var(--surface-sidebar)] p-3 text-xs"
            >
              {/* AI Model & User Profile Summary */}
              <div className="space-y-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-secondary)] px-3 py-2">
                <div className="flex items-center gap-2">
                  <Bot
                    className={cn(
                      'h-4 w-4 shrink-0',
                      ollamaAvailable
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : 'text-amber-600 dark:text-amber-400',
                    )}
                  />
                  <span className="truncate font-medium text-[var(--text-primary)]">
                    {ollamaAvailable ? activeModelDisplay : 'AI Engine Offline'}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2 border-t border-[var(--border-subtle)] pt-1.5 text-[11px] text-[var(--text-secondary)]">
                  <span className="truncate">
                    {user ? user.displayName || user.email : 'Local Guest Mode'}
                  </span>
                  <span className="shrink-0 font-medium text-[var(--accent-primary)]">
                    {user ? 'Cloud Ready' : 'Guest'}
                  </span>
                </div>
              </div>

              {/* Theme Toggle & Auth Controls */}
              <div className="grid grid-cols-2 gap-2">
                <Button
                  type="button"
                  variant="outline"
                  className="min-h-[44px] justify-center text-xs"
                  onClick={toggleTheme}
                >
                  {isDark ? (
                    <Moon className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
                  ) : (
                    <Sun className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
                  )}
                  <span>{resolvedTheme === 'obsidian' ? 'Obsidian' : 'Pearl'}</span>
                </Button>
                {user ? (
                  <Button
                    type="button"
                    variant="outline"
                    className="min-h-[44px] justify-center text-xs"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      void logout();
                    }}
                  >
                    <LogOut className="h-3.5 w-3.5" />
                    <span>Sign Out</span>
                  </Button>
                ) : (
                  <Button
                    type="button"
                    variant="outline"
                    className="min-h-[44px] justify-center text-xs"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      setAuthModalOpen(true);
                    }}
                  >
                    <UserCircle2 className="h-3.5 w-3.5" />
                    <span>Sign In</span>
                  </Button>
                )}
              </div>
            </div>
          </aside>
        </div>
      )}

      {/* Main Column */}
      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        {/* Top Fixed Header */}
        <header
          style={{ backgroundColor: 'var(--surface-header)' }}
          className="safe-pt relative z-30 flex h-14 shrink-0 items-center justify-between gap-2 border-b border-[var(--border-subtle)] bg-[var(--surface-header)] px-2.5 sm:px-4"
        >
          <div className="flex min-w-0 items-center gap-1.5 sm:gap-2.5">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-secondary)] text-[var(--text-primary)] hover:bg-[var(--surface-hover)] lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>

            {/* Mode Switch */}
            <div className="flex shrink-0 items-center rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-secondary)] p-0.5 text-xs">
              <button
                type="button"
                onClick={() => setMode('live')}
                className={cn(
                  'flex min-h-[36px] items-center gap-1 rounded-lg px-2.5 py-1 font-medium transition-colors duration-150 sm:px-3',
                  mode === 'live'
                    ? 'bg-primary text-primary-foreground shadow-sm'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]',
                )}
              >
                <Radio className="h-3 w-3" />
                <span>Live</span>
              </button>
              <button
                type="button"
                onClick={() => setMode('demo')}
                className={cn(
                  'flex min-h-[36px] items-center gap-1 rounded-lg px-2.5 py-1 font-medium transition-colors duration-150 sm:px-3',
                  mode === 'demo'
                    ? 'bg-primary text-primary-foreground shadow-sm'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]',
                )}
              >
                <FlaskConical className="h-3 w-3" />
                <span>Demo</span>
              </button>
            </div>

            {/* Compact Status Pill on Mobile / Full Badge on Tablet+ */}
            <div className="flex min-w-0 items-center">
              {mode === 'demo' ? (
                <>
                  <Badge variant="info" className="hidden sm:inline-flex">
                    Demo Mode · Sample Linux Laptop
                  </Badge>
                  <Badge variant="info" className="sm:hidden">
                    Demo
                  </Badge>
                </>
              ) : isLiveConnected ? (
                <>
                  <Badge variant="success" className="hidden sm:inline-flex">
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 dark:bg-emerald-400" />
                    Live Connected ({healthQuery.data.platform})
                  </Badge>
                  <span
                    className="inline-flex h-2.5 w-2.5 rounded-full bg-emerald-500 sm:hidden"
                    title="Backend Connected"
                  />
                </>
              ) : (
                <>
                  <Badge variant="destructive" className="hidden sm:inline-flex">
                    <span className="h-1.5 w-1.5 rounded-full bg-red-500 dark:bg-red-400" />
                    Backend Offline
                  </Badge>
                  <button
                    type="button"
                    onClick={() => setMode('demo')}
                    title="Backend Offline — tap to switch to Online Demo Mode"
                    className="inline-flex min-h-[32px] items-center gap-1 rounded-full border border-destructive/30 bg-destructive/10 px-2 py-0.5 text-[11px] font-medium text-destructive sm:hidden"
                  >
                    <span className="h-1.5 w-1.5 rounded-full bg-red-500" />
                    <span>Offline</span>
                  </button>
                </>
              )}
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            {/* AI Model Availability Indicator */}
            <div
              className="hidden items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-secondary)] px-2.5 py-1 text-xs md:flex"
              title={
                mode === 'demo'
                  ? 'Deterministic sample tool engine active in Demo Mode'
                  : ollamaAvailable
                    ? `Active AI model: ${activeModelDisplay}`
                    : 'No local Ollama or Gemini AI engine available'
              }
            >
              <Bot
                className={cn(
                  'h-3.5 w-3.5',
                  ollamaAvailable
                    ? 'text-emerald-600 dark:text-emerald-400'
                    : 'text-amber-600 dark:text-amber-400',
                )}
              />
              <span className="max-w-[150px] truncate text-[var(--text-secondary)]">
                {ollamaAvailable ? activeModelDisplay : 'AI Offline'}
              </span>
            </div>

            {/* Theme Switcher */}
            <Button
              variant="outline"
              size="sm"
              onClick={toggleTheme}
              title={`Active theme: ${
                resolvedTheme === 'obsidian' ? 'Obsidian Black' : 'Pearl Platinum'
              } (click to switch)`}
              aria-label="Toggle color theme"
              className="h-10 w-10 p-0 sm:h-9 sm:w-auto sm:gap-1.5 sm:px-2.5"
            >
              {isDark ? (
                <Moon className="h-4 w-4 text-[var(--accent-primary)] sm:h-3.5 sm:w-3.5" />
              ) : (
                <Sun className="h-4 w-4 text-[var(--accent-primary)] sm:h-3.5 sm:w-3.5" />
              )}
              <span className="hidden xl:inline text-xs">
                {resolvedTheme === 'obsidian' ? 'Obsidian' : 'Pearl'}
              </span>
            </Button>

            {/* User Profile Menu */}
            {user ? (
              <div ref={profileRef} className="relative">
                <button
                  type="button"
                  onClick={() => setProfileOpen((o) => !o)}
                  aria-label="Open user profile menu"
                  aria-expanded={profileOpen}
                  className="flex h-10 items-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-secondary)] px-1.5 text-xs hover:bg-[var(--surface-hover)] sm:h-9 sm:pl-1.5 sm:pr-2.5"
                >
                  {user.photoURL ? (
                    <img
                      src={user.photoURL}
                      alt={user.displayName || user.email || 'User avatar'}
                      className="h-7 w-7 rounded-lg border border-[var(--border-subtle)] object-cover sm:h-6 sm:w-6"
                    />
                  ) : (
                    <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-primary text-[11px] font-bold text-primary-foreground sm:h-6 sm:w-6">
                      {(user.displayName || user.email || 'U').slice(0, 1).toUpperCase()}
                    </div>
                  )}
                  <span className="hidden max-w-[120px] truncate font-medium text-[var(--text-primary)] sm:inline">
                    {user.displayName || user.email}
                  </span>
                  <ChevronDown className="hidden h-3.5 w-3.5 text-[var(--text-secondary)] sm:inline" />
                </button>

                {profileOpen && (
                  <div
                    role="menu"
                    aria-label="User Profile Menu"
                    style={{ backgroundColor: 'var(--surface-card)' }}
                    className="page-fade-in absolute right-0 top-full z-40 mt-2 w-64 space-y-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-3 text-xs shadow-2xl"
                  >
                    <div className="flex items-center gap-2.5 border-b border-[var(--border-subtle)] pb-2.5">
                      {user.photoURL ? (
                        <img
                          src={user.photoURL}
                          alt={user.displayName || user.email || 'User avatar'}
                          className="h-9 w-9 shrink-0 rounded-xl border border-[var(--border-subtle)] object-cover"
                        />
                      ) : (
                        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary text-xs font-bold text-primary-foreground">
                          {(user.displayName || user.email || 'U').slice(0, 1).toUpperCase()}
                        </div>
                      )}
                      <div className="min-w-0">
                        <div className="truncate font-semibold text-[var(--text-primary)]">
                          {user.displayName || 'HardwareIQ User'}
                        </div>
                        <div className="truncate text-[11px] text-[var(--text-secondary)]">
                          {user.email}
                        </div>
                      </div>
                    </div>

                    <NavLink
                      to="/settings"
                      onClick={() => setProfileOpen(false)}
                      className="flex min-h-[40px] items-center gap-2 rounded-lg px-2.5 py-2 text-[var(--text-primary)] hover:bg-[var(--surface-hover)]"
                    >
                      <Settings className="h-3.5 w-3.5 text-[var(--text-secondary)]" />
                      <span>Profile &amp; Settings</span>
                    </NavLink>

                    <button
                      type="button"
                      onClick={() => {
                        setProfileOpen(false);
                        void logout();
                      }}
                      className="flex min-h-[40px] w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-red-600 hover:bg-red-500/10 dark:text-red-400"
                    >
                      <LogOut className="h-3.5 w-3.5" />
                      <span>Sign Out</span>
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <Button
                variant="outline"
                size="sm"
                onClick={() => setAuthModalOpen(true)}
                aria-label="Sign in"
                className="h-10 w-10 p-0 sm:h-9 sm:w-auto sm:px-3"
              >
                <UserCircle2 className="h-4 w-4 sm:h-3.5 sm:w-3.5" />
                <span className="hidden sm:inline">Sign In</span>
              </Button>
            )}
          </div>
        </header>

        {/* Independently Scrollable Workspace (Suspense inside layout so shell never freezes) */}
        <main
          ref={mainRef}
          className="scroll-touch min-h-0 flex-1 overflow-y-auto overflow-x-hidden bg-[var(--surface-main)]"
        >
          <Suspense fallback={<WorkspaceFallback />}>
            <div key={location.pathname} className="page-fade-in h-full">
              <Outlet />
            </div>
          </Suspense>
        </main>

        {/* Persistent Android Bottom Navigation Bar (auto-hides while virtual keyboard is open) */}
        {!keyboardOpen && (
          <nav
            aria-label="Mobile Bottom Navigation"
            style={{ backgroundColor: 'var(--surface-header)' }}
            className="lg:hidden shrink-0 z-30 border-t border-[var(--border-subtle)] bg-[var(--surface-header)] px-1 py-1 pb-[max(0.375rem,env(safe-area-inset-bottom))]"
          >
            <div className="grid grid-cols-5 items-center gap-0.5">
              {MOBILE_BOTTOM_TABS.map((tab) => {
                const Icon = tab.icon;
                const active =
                  tab.to === '/'
                    ? location.pathname === '/'
                    : location.pathname.startsWith(tab.to);
                return (
                  <NavLink
                    key={tab.to}
                    to={tab.to}
                    onTouchStart={() => prefetchRoute(tab.to)}
                    className={cn(
                      'flex min-h-[44px] flex-col items-center justify-center gap-0.5 rounded-lg py-1 text-[10px] font-medium transition-colors',
                      active
                        ? 'bg-[var(--accent-selected-bg)] text-[var(--accent-selected-fg)]'
                        : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]',
                    )}
                  >
                    <Icon className={cn('h-4 w-4', active ? 'text-[var(--accent-primary)]' : '')} />
                    <span className="truncate">{tab.label}</span>
                  </NavLink>
                );
              })}
              <button
                type="button"
                onClick={() => setMobileMenuOpen(true)}
                aria-label="Open all modules menu"
                className="flex min-h-[44px] flex-col items-center justify-center gap-0.5 rounded-lg py-1 text-[10px] font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              >
                <Menu className="h-4 w-4" />
                <span>Menu</span>
              </button>
            </div>
          </nav>
        )}
      </div>

      <AuthModal />
    </div>
  );
}
