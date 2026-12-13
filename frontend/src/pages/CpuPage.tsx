import { Cpu, Gauge, Layers, Shield } from 'lucide-react';
import {
  Bar,
  BarChart,
  ResponsiveContainer,
  Tooltip as RechartsTooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { DataStateBadge } from '@/components/DataStateBadge';
import { DemoModeBanner, LiveBackendUnavailableCard } from '@/components/LiveConnectionBanner';
import { useCpuData } from '@/hooks/useHardwareData';
import { useAppStore } from '@/stores/useAppStore';

export default function CpuPage() {
  const mode = useAppStore((s) => s.mode);
  const isDemo = mode === 'demo';
  const { data, isLoading, isError, error, refetch } = useCpuData();

  return (
    <div className="mx-auto max-w-7xl space-y-4 p-3 sm:space-y-6 sm:p-5 lg:p-6">
      {isDemo && <DemoModeBanner />}

      <div>
        <h1 className="heading-page font-semibold tracking-tight">Processor Analysis</h1>
        <p className="text-xs text-muted-foreground">
          Detailed CPU topology, frequencies, cache hierarchy, and per-core utilization
        </p>
      </div>

      {mode === 'live' && isError && (
        <LiveBackendUnavailableCard error={error} onRetry={() => refetch()} />
      )}

      {isLoading && <Skeleton className="h-80 w-full" />}

      {data && (
        <>
          <div className="grid grid-cols-1 gap-3 min-[480px]:grid-cols-2 sm:gap-4 lg:grid-cols-4">
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="flex items-center justify-between text-xs text-muted-foreground">
                  <span className="flex items-center gap-1.5">
                    <Cpu className="h-4 w-4 text-primary" /> Model
                  </span>
                  <DataStateBadge state={data.info.brand.state} isDemo={isDemo} />
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-sm font-semibold">{data.info.brand.value ?? 'Unavailable'}</div>
                <div className="mt-1 text-xs text-muted-foreground">
                  {data.info.manufacturer.value ?? 'Unknown vendor'} · {data.info.architecture.value ?? '?'}
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="flex items-center justify-between text-xs text-muted-foreground">
                  <span className="flex items-center gap-1.5">
                    <Layers className="h-4 w-4 text-primary" /> Cores & Threads
                  </span>
                  <DataStateBadge state={data.info.physicalCores.state} isDemo={isDemo} />
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">
                  {data.info.physicalCores.value ?? '?'} / {data.info.logicalThreads.value ?? '?'}
                </div>
                <div className="mt-1 text-xs text-muted-foreground">Physical Cores / Logical Threads</div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="flex items-center justify-between text-xs text-muted-foreground">
                  <span className="flex items-center gap-1.5">
                    <Gauge className="h-4 w-4 text-sky-600 dark:text-sky-400" /> Frequency
                  </span>
                  <DataStateBadge state={data.usage.currentSpeedGhz.state} isDemo={isDemo} />
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">
                  {data.usage.currentSpeedGhz.value ?? data.info.baseSpeedGhz.value ?? 'N/A'} GHz
                </div>
                <div className="mt-1 text-xs text-muted-foreground">
                  Min {data.info.minSpeedGhz.value ?? '?'} GHz · Max {data.info.maxSpeedGhz.value ?? '?'} GHz
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="flex items-center justify-between text-xs text-muted-foreground">
                  <span className="flex items-center gap-1.5">
                    <Shield className="h-4 w-4 text-emerald-600 dark:text-emerald-400" /> Virtualization
                  </span>
                  <DataStateBadge state={data.info.virtualization.state} isDemo={isDemo} />
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-lg font-semibold">
                  {data.info.virtualization.value ?? 'Unavailable'}
                </div>
                <div className="mt-1 text-xs text-muted-foreground">
                  Load Avg: {data.usage.loadAverage1m.value ?? 'N/A'} / {data.usage.loadAverage5m.value ?? 'N/A'} /{' '}
                  {data.usage.loadAverage15m.value ?? 'N/A'}
                </div>
              </CardContent>
            </Card>
          </div>

          <div className="grid gap-4 lg:grid-cols-3">
            <Card className="lg:col-span-2">
              <CardHeader>
                <CardTitle>Per-Core Load (%)</CardTitle>
                <CardDescription>
                  Total utilization: {data.usage.currentLoadPercent.value ?? 'N/A'}% (User{' '}
                  {data.usage.userLoadPercent.value ?? '?'}%, System{' '}
                  {data.usage.systemLoadPercent.value ?? '?'}%)
                </CardDescription>
              </CardHeader>
              <CardContent className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={data.usage.perCore.map((c) => ({
                      core: `Core ${c.core}`,
                      load: c.loadPercent,
                    }))}
                  >
                    <XAxis dataKey="core" interval="preserveStartEnd" tick={{ fontSize: 10 }} stroke="hsl(var(--muted-foreground))" />
                    <YAxis domain={[0, 100]} tick={{ fontSize: 10 }} stroke="hsl(var(--muted-foreground))" />
                    <RechartsTooltip
                      contentStyle={{
                        backgroundColor: 'hsl(var(--card))',
                        borderColor: 'hsl(var(--border))',
                        borderRadius: '0.5rem',
                      }}
                    />
                    <Bar dataKey="load" fill="hsl(var(--primary))" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Cache Hierarchy & Flags</CardTitle>
                <CardDescription>Verified L1/L2/L3 cache sizes and instruction sets</CardDescription>
              </CardHeader>
              <CardContent className="space-y-3 text-xs">
                <div className="grid grid-cols-2 gap-2">
                  <div className="rounded-lg border border-border/60 p-2.5">
                    <div className="text-muted-foreground">L1 Data</div>
                    <div className="mt-0.5 font-semibold">
                      {data.info.l1dCacheKb.value ? `${data.info.l1dCacheKb.value} KiB` : 'N/A'}
                    </div>
                  </div>
                  <div className="rounded-lg border border-border/60 p-2.5">
                    <div className="text-muted-foreground">L1 Instruction</div>
                    <div className="mt-0.5 font-semibold">
                      {data.info.l1iCacheKb.value ? `${data.info.l1iCacheKb.value} KiB` : 'N/A'}
                    </div>
                  </div>
                  <div className="rounded-lg border border-border/60 p-2.5">
                    <div className="text-muted-foreground">L2 Cache</div>
                    <div className="mt-0.5 font-semibold">
                      {data.info.l2CacheKb.value ? `${data.info.l2CacheKb.value} KiB` : 'N/A'}
                    </div>
                  </div>
                  <div className="rounded-lg border border-border/60 p-2.5">
                    <div className="text-muted-foreground">L3 Cache</div>
                    <div className="mt-0.5 font-semibold">
                      {data.info.l3CacheKb.value ? `${data.info.l3CacheKb.value} KiB` : 'N/A'}
                    </div>
                  </div>
                </div>

                {data.info.flags.length > 0 && (
                  <div>
                    <div className="mb-1.5 text-muted-foreground">Instruction Extensions</div>
                    <div className="flex flex-wrap gap-1">
                      {data.info.flags.slice(0, 18).map((flag) => (
                        <Badge key={flag} variant="secondary" className="font-mono text-[10px]">
                          {flag}
                        </Badge>
                      ))}
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </>
      )}
    </div>
  );
}
