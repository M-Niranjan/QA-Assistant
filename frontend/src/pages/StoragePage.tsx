import { HardDrive, ShieldCheck } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { DataStateBadge } from '@/components/DataStateBadge';
import { DemoModeBanner, LiveBackendUnavailableCard } from '@/components/LiveConnectionBanner';
import { useStorageData } from '@/hooks/useHardwareData';
import { useAppStore } from '@/stores/useAppStore';
import { formatDecimalStorageBytes } from '@/utils/format';

export default function StoragePage() {
  const mode = useAppStore((s) => s.mode);
  const isDemo = mode === 'demo';
  const { data, isLoading, isError, error, refetch } = useStorageData();

  return (
    <div className="mx-auto max-w-7xl space-y-4 p-3 sm:space-y-6 sm:p-5 lg:p-6">
      {isDemo && <DemoModeBanner />}

      <div>
        <h1 className="heading-page font-semibold tracking-tight">Storage Analysis</h1>
        <p className="text-xs text-muted-foreground">
          Physical drives, NVMe/SATA interfaces, mounted partitions, and supported health telemetry
        </p>
      </div>

      {mode === 'live' && isError && (
        <LiveBackendUnavailableCard error={error} onRetry={() => refetch()} />
      )}

      {isLoading && <Skeleton className="h-80 w-full" />}

      {data && (
        <>
          <div className="grid grid-cols-1 gap-3 min-[480px]:grid-cols-3 sm:gap-4">
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="flex items-center justify-between text-xs text-muted-foreground">
                  <span>Total Capacity</span>
                  <DataStateBadge state={data.info.totalCapacityBytes.state} isDemo={isDemo} />
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">
                  {formatDecimalStorageBytes(data.info.totalCapacityBytes.value)}
                </div>
                <p className="mt-1 text-xs text-muted-foreground">
                  Across {data.info.devices.length} physical device(s)
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="flex items-center justify-between text-xs text-muted-foreground">
                  <span>Available Space</span>
                  <DataStateBadge state={data.info.totalAvailableBytes.state} isDemo={isDemo} />
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">
                  {formatDecimalStorageBytes(data.info.totalAvailableBytes.value)}
                </div>
                <p className="mt-1 text-xs text-muted-foreground">Across mounted filesystems</p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="flex items-center justify-between text-xs text-muted-foreground">
                  <span>Used Space</span>
                  <DataStateBadge state={data.info.totalUsedBytes.state} isDemo={isDemo} />
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">
                  {formatDecimalStorageBytes(data.info.totalUsedBytes.value)}
                </div>
                <p className="mt-1 text-xs text-muted-foreground">
                  SMART Health: {data.health.supported ? 'Supported' : 'Restricted / Unavailable'}
                </p>
              </CardContent>
            </Card>
          </div>

          <div className="space-y-4">
            {data.info.devices.map((dev) => {
              const health = data.health.devices.find((h) => h.device === dev.devicePath);
              return (
                <Card key={dev.devicePath}>
                  <CardHeader>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <CardTitle className="flex items-center gap-2 text-sm">
                          <HardDrive className="h-4 w-4 text-primary" />
                          {dev.model || dev.devicePath}
                        </CardTitle>
                        <CardDescription className="mt-1 font-mono text-[11px]">
                          {dev.devicePath} · Capacity {formatDecimalStorageBytes(dev.sizeBytes)}
                        </CardDescription>
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Badge variant={dev.isNvme ? 'info' : 'secondary'}>{dev.mediaType}</Badge>
                        <Badge variant="outline">{dev.interfaceType}</Badge>
                        <DataStateBadge state={dev.state} isDemo={isDemo} />
                      </div>
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    {dev.partitions.length > 0 && (
                      <div className="space-y-2">
                        <div className="text-xs font-medium text-muted-foreground">Partitions</div>
                        {dev.partitions.map((p) => (
                          <div
                            key={p.name}
                            className="rounded-lg border border-border/60 bg-background/60 p-3 text-xs"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <span className="font-mono font-medium">
                                /dev/{p.name} {p.mountPoint ? `→ ${p.mountPoint}` : '(unmounted)'}
                              </span>
                              <span className="text-muted-foreground">
                                {p.fsType ?? 'unknown'} · {formatDecimalStorageBytes(p.sizeBytes)}
                              </span>
                            </div>
                            {p.usePercent !== null && (
                              <div className="mt-2">
                                <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
                                  <div
                                    className="h-full rounded-full bg-primary"
                                    style={{ width: `${Math.min(100, p.usePercent)}%` }}
                                  />
                                </div>
                                <div className="mt-1 flex justify-between text-[11px] text-muted-foreground">
                                  <span>{p.usePercent}% used</span>
                                  <span>{formatDecimalStorageBytes(p.availableBytes)} free</span>
                                </div>
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    )}

                    {health && (
                      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border/60 bg-muted/40 p-3 text-xs">
                        <div className="flex items-center gap-2">
                          <ShieldCheck className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                          <span>{health.notes}</span>
                        </div>
                        <DataStateBadge state={health.state} isDemo={isDemo} />
                      </div>
                    )}
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}
