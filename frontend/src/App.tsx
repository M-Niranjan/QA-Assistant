import { lazy } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ErrorBoundary } from '@/components/ErrorBoundary';
import { ThemeProvider } from '@/components/ThemeProvider';
import { AuthProvider } from '@/hooks/useAuth';
import { AppLayout } from '@/layouts/AppLayout';

const OverviewPage = lazy(() => import('@/pages/OverviewPage'));
const AssistantPage = lazy(() => import('@/pages/AssistantPage'));
const CpuPage = lazy(() => import('@/pages/CpuPage'));
const MemoryPage = lazy(() => import('@/pages/MemoryPage'));
const StoragePage = lazy(() => import('@/pages/StoragePage'));
const GpuPage = lazy(() => import('@/pages/GpuPage'));
const BatteryThermalPage = lazy(() => import('@/pages/BatteryThermalPage'));
const DiagnosticsPage = lazy(() => import('@/pages/DiagnosticsPage'));
const ToolActivityPage = lazy(() => import('@/pages/ToolActivityPage'));
const SettingsPage = lazy(() => import('@/pages/SettingsPage'));

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      refetchOnWindowFocus: false,
      retry: 1,
    },
  },
});

function AppShell() {
  return (
    <ThemeProvider>
      <ErrorBoundary>
        <BrowserRouter>
          <Routes>
            <Route element={<AppLayout />}>
              <Route path="/" element={<OverviewPage />} />
              <Route path="/assistant" element={<AssistantPage />} />
              <Route path="/cpu" element={<CpuPage />} />
              <Route path="/memory" element={<MemoryPage />} />
              <Route path="/storage" element={<StoragePage />} />
              <Route path="/gpu" element={<GpuPage />} />
              <Route path="/battery-thermal" element={<BatteryThermalPage />} />
              <Route path="/diagnostics" element={<DiagnosticsPage />} />
              <Route path="/tools" element={<ToolActivityPage />} />
              <Route path="/settings" element={<SettingsPage />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Route>
          </Routes>
        </BrowserRouter>
      </ErrorBoundary>
    </ThemeProvider>
  );
}

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <AppShell />
      </AuthProvider>
    </QueryClientProvider>
  );
}
