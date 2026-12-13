import { MonitorCog } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { DataStateBadge } from '@/components/DataStateBadge';
import { DemoModeBanner, LiveBackendUnavailableCard } from '@/components/LiveConnectionBanner';
import { useGpuData } from '@/hooks/useHardwareData';
import { useAppStore } from '@/stores/useAppStore';

export default function GpuPage() {
  const mode = useAppStore((s) => s.mode);
  const isDemo = mode === 'demo';
  const { data, isLoading, isError, error, refetch } = useGpuData();

  return (
    <div className="mx-auto max-w-7xl space-y-4 p-3 sm:space-y-6 sm:p-5 lg:p-6">
      {isDemo && <DemoModeBanner />}

      <div>
        <h1 className="heading-page font-semibold tracking-tight">Graphics Analysis</h1>
        <p className="text-xs text-muted-foreground">
          Detected integrated, discrete, and virtual display adapters with verified PCI/driver metadata
        </p>
      </div>

      {mode === 'live' && isError && (
        <LiveBackendUnavailableCard error={error} onRetry={() => refetch()} />
      )}

      {isLoading && <Skeleton className="h-64 w-full" />}

      {data && (
        <div className="grid gap-4 md:grid-cols-2">
          {data.devices.length === 0 ? (
            <Card className="p-6 text-xs text-muted-foreground">
              No graphics controllers were returned by PCI or systeminformation enumeration.
            </Card>
          ) : (
            data.devices.map((gpu) => (
              <Card key={gpu.id}>
                <CardHeader>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <CardTitle className="flex items-center gap-2 text-sm">
                      <MonitorCog className="h-4 w-4 text-primary" />
                      {gpu.model}
                    </CardTitle>
                    <div className="flex items-center gap-1.5">
                      <Badge variant={gpu.deviceType === 'dedicated' ? 'default' : 'secondary'}>
                        {gpu.deviceType}
                      </Badge>
                      <DataStateBadge state={gpu.state} isDemo={isDemo} />
                    </div>
                  </div>
                  <CardDescription>
                    Vendor: {gpu.vendor} · PCI Bus: {gpu.bus ?? 'N/A'} · ID: {gpu.pciId ?? 'N/A'}
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-3 text-xs">
                  <div className="flex items-center justify-between border-b border-border/60 pb-2">
                    <span className="text-muted-foreground">Kernel Driver</span>
                    <span className="font-mono">{gpu.driver ?? 'Unavailable'}</span>
                  </div>
                  <div className="flex items-center justify-between border-b border-border/60 pb-2">
                    <span className="text-muted-foreground">Reported VRAM</span>
                    <div className="flex items-center gap-2">
                      <span className="font-medium">
                        {gpu.vramTotalMb.value !== null ? `${gpu.vramTotalMb.value} MiB` : 'Unavailable'}
                      </span>
                      <DataStateBadge state={gpu.vramTotalMb.state} />
                    </div>
                  </div>
                  <div className="flex items-center justify-between border-b border-border/60 pb-2">
                    <span className="text-muted-foreground">GPU Utilization</span>
                    <div className="flex items-center gap-2">
                      <span className="font-medium">
                        {gpu.utilizationPercent.value !== null
                          ? `${gpu.utilizationPercent.value}%`
                          : 'Unsupported'}
                      </span>
                      <DataStateBadge state={gpu.utilizationPercent.state} />
                    </div>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-muted-foreground">GPU Temperature</span>
                    <div className="flex items-center gap-2">
                      <span className="font-medium">
                        {gpu.temperatureCelsius.value !== null
                          ? `${gpu.temperatureCelsius.value}°C`
                          : 'Unavailable'}
                      </span>
                      <DataStateBadge state={gpu.temperatureCelsius.state} />
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))
          )}
        </div>
      )}
    </div>
  );
}
