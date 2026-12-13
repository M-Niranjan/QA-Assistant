import { useNavigate } from 'react-router-dom';
import { motion } from 'motion/react';
import {
  BatteryCharging,
  Clock,
  Cpu,
  HardDrive,
  MemoryStick,
  MonitorCog,
  RefreshCw,
  Server,
  Sparkles,
  Thermometer,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  ResponsiveContainer,
  Tooltip as RechartsTooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { DataStateBadge } from '@/components/DataStateBadge';
import { DemoModeBanner, LiveBackendUnavailableCard } from '@/components/LiveConnectionBanner';
import { useHardwareOverview } from '@/hooks/useHardwareData';
import { useAppStore } from '@/stores/useAppStore';
import { formatBytes, formatDecimalStorageBytes, formatRelativeTime } from '@/utils/format';

const QUICK_QUESTIONS = [
  'How much RAM do I have?',
  'Can I upgrade my RAM?',
  'How many CPU cores does my laptop have?',
  'Is my SSD NVMe?',
  'Which graphics card am I using?',
  'How healthy is my battery?',
];

export default function OverviewPage() {
  const navigate = useNavigate();
  const mode = useAppStore((s) => s.mode);
  const animationsEnabled = useAppStore((s) => s.animationsEnabled);
  const reducedMotion = useAppStore((s) => s.reducedMotion);
  const { data, isLoading, isError, error, refetch, isFetching } = useHardwareOverview();

  const shouldAnimate = animationsEnabled && !reducedMotion;
  const isDemo = mode === 'demo';

  const askQuestion = (q: string) => {
    navigate(`/assistant?q=${encodeURIComponent(q)}`);
  };

  return (
    <div className="mx-auto max-w-7xl space-y-4 p-3 sm:space-y-6 sm:p-5 lg:p-6">
      {isDemo && <DemoModeBanner />}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <h1 className="heading-page font-semibold tracking-tight">System Overview</h1>
          <p className="truncate text-xs text-muted-foreground">
            {data
              ? `Last inspected ${formatRelativeTime(data.inspectedAt)} · ${data.system.distro.value ?? data.platform}`
              : 'Inspecting hardware telemetry across CPU, memory, storage, GPU, and power subsystems'}
          </p>
        </div>
        <Button
          size="sm"
          variant="outline"
          className="min-h-[44px] sm:min-h-[36px]"
          onClick={() => refetch()}
          disabled={isFetching}
        >
          <RefreshCw className={`h-3.5 w-3.5 ${isFetching ? 'animate-spin' : ''}`} />
          Refresh Telemetry
        </Button>
      </div>

      {mode === 'live' && isError && (
        <LiveBackendUnavailableCard error={error} onRetry={() => refetch()} />
      )}

      {isLoading && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <Skeleton key={i} className="h-32 w-full" />
          ))}
        </div>
      )}

      {data && (
        <>
          {/* Primary Metric Grid */}
          <div className="grid grid-cols-1 gap-3 min-[480px]:grid-cols-2 sm:gap-4 xl:grid-cols-4">
            <motion.div
              initial={shouldAnimate ? { opacity: 0, y: 8 } : false}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.16 }}
            >
              <Card
                className="cursor-pointer hover:border-primary/40"
                onClick={() => navigate('/cpu')}
              >
                <CardHeader className="flex flex-row items-center justify-between pb-2">
                  <CardTitle className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
                    <Cpu className="h-4 w-4 text-primary" />
                    Processor
                  </CardTitle>
                  <DataStateBadge state={data.cpuUsage.currentLoadPercent.state} isDemo={isDemo} />
                </CardHeader>
                <CardContent className="space-y-1.5">
                  <div className="text-2xl font-bold tracking-tight">
                    {data.cpuUsage.currentLoadPercent.value !== null
                      ? `${data.cpuUsage.currentLoadPercent.value}%`
                      : 'N/A'}
                  </div>
                  <p className="truncate text-xs font-medium">
                    {data.cpu.brand.value ?? 'Unknown Processor'}
                  </p>
                  <p className="text-[11px] text-muted-foreground">
                    {data.cpu.physicalCores.value ?? '?'} Cores · {data.cpu.logicalThreads.value ?? '?'} Threads ·{' '}
                    {data.cpuUsage.currentSpeedGhz.value ?? data.cpu.baseSpeedGhz.value ?? '?'} GHz
                  </p>
                </CardContent>
              </Card>
            </motion.div>

            <motion.div
              initial={shouldAnimate ? { opacity: 0, y: 8 } : false}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.16, delay: shouldAnimate ? 0.03 : 0 }}
            >
              <Card
                className="cursor-pointer hover:border-primary/40"
                onClick={() => navigate('/memory')}
              >
                <CardHeader className="flex flex-row items-center justify-between pb-2">
                  <CardTitle className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
                    <MemoryStick className="h-4 w-4 text-primary" />
                    Memory (RAM)
                  </CardTitle>
                  <DataStateBadge state={data.memory.totalBytes.state} isDemo={isDemo} />
                </CardHeader>
                <CardContent className="space-y-1.5">
                  <div className="text-2xl font-bold tracking-tight">
                    {data.memory.utilizationPercent.value !== null
                      ? `${data.memory.utilizationPercent.value}%`
                      : 'N/A'}
                  </div>
                  <p className="text-xs font-medium">
                    {formatBytes(data.memory.totalBytes.value)} Installed
                  </p>
                  <p className="text-[11px] text-muted-foreground">
                    {formatBytes(data.memory.availableBytes.value)} available ·{' '}
                    {formatBytes(data.memory.usedBytes.value)} used
                  </p>
                </CardContent>
              </Card>
            </motion.div>

            <motion.div
              initial={shouldAnimate ? { opacity: 0, y: 8 } : false}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.16, delay: shouldAnimate ? 0.06 : 0 }}
            >
              <Card
                className="cursor-pointer hover:border-primary/40"
                onClick={() => navigate('/storage')}
              >
                <CardHeader className="flex flex-row items-center justify-between pb-2">
                  <CardTitle className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
                    <HardDrive className="h-4 w-4 text-sky-600 dark:text-sky-400" />
                    Storage
                  </CardTitle>
                  <DataStateBadge state={data.storage.totalCapacityBytes.state} isDemo={isDemo} />
                </CardHeader>
                <CardContent className="space-y-1.5">
                  <div className="text-2xl font-bold tracking-tight">
                    {formatDecimalStorageBytes(data.storage.totalAvailableBytes.value)}
                  </div>
                  <p className="text-xs font-medium">
                    Free of {formatDecimalStorageBytes(data.storage.totalCapacityBytes.value)}
                  </p>
                  <p className="truncate text-[11px] text-muted-foreground">
                    {data.storage.devices[0]?.mediaType ?? 'Disk'} ({data.storage.devices[0]?.interfaceType ?? 'Unknown'}) ·{' '}
                    {data.storage.devices.length} physical drive(s)
                  </p>
                </CardContent>
              </Card>
            </motion.div>

            <motion.div
              initial={shouldAnimate ? { opacity: 0, y: 8 } : false}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.16, delay: shouldAnimate ? 0.09 : 0 }}
            >
              <Card
                className="cursor-pointer hover:border-primary/40"
                onClick={() => navigate('/battery-thermal')}
              >
                <CardHeader className="flex flex-row items-center justify-between pb-2">
                  <CardTitle className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
                    <BatteryCharging className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                    Battery & Thermal
                  </CardTitle>
                  <DataStateBadge state={data.battery.state} isDemo={isDemo} />
                </CardHeader>
                <CardContent className="space-y-1.5">
                  <div className="text-2xl font-bold tracking-tight">
                    {data.battery.hasBattery && data.battery.percent.value !== null
                      ? `${data.battery.percent.value}%`
                      : 'AC Power'}
                  </div>
                  <p className="text-xs font-medium capitalize">
                    {data.battery.hasBattery
                      ? `${data.battery.status.value ?? 'unknown'} · Health ${
                          data.battery.healthPercent.value ?? 'N/A'
                        }%`
                      : 'No internal battery'}
                  </p>
                  <p className="flex items-center gap-1 text-[11px] text-muted-foreground">
                    <Thermometer className="h-3 w-3" />
                    CPU Temp:{' '}
                    {data.thermal.cpuPackageCelsius.value !== null
                      ? `${data.thermal.cpuPackageCelsius.value}°C`
                      : 'Unavailable'}
                  </p>
                </CardContent>
              </Card>
            </motion.div>
          </div>

          {/* Charts + System Summary */}
          <div className="grid gap-4 lg:grid-cols-3">
            <Card className="lg:col-span-2">
              <CardHeader>
                <CardTitle>Logical Core Utilization</CardTitle>
                <CardDescription>
                  Live per-thread load distribution across {data.cpuUsage.perCore.length} logical CPU(s)
                </CardDescription>
              </CardHeader>
              <CardContent className="h-56">
                {data.cpuUsage.perCore.length > 0 ? (
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={data.cpuUsage.perCore.map((c) => ({
                        name: `C${c.core}`,
                        load: c.loadPercent,
                      }))}
                    >
                      <XAxis dataKey="name" interval="preserveStartEnd" tick={{ fontSize: 10 }} stroke="hsl(var(--muted-foreground))" />
                      <YAxis domain={[0, 100]} tick={{ fontSize: 10 }} stroke="hsl(var(--muted-foreground))" />
                      <RechartsTooltip
                        contentStyle={{
                          backgroundColor: 'hsl(var(--card))',
                          borderColor: 'hsl(var(--border))',
                          borderRadius: '0.5rem',
                          fontSize: '12px',
                        }}
                      />
                      <Bar dataKey="load" fill="hsl(var(--primary))" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                ) : (
                  <div className="flex h-full items-center justify-center text-xs text-muted-foreground">
                    Per-core telemetry unavailable.
                  </div>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Server className="h-4 w-4 text-primary" />
                  Host & Graphics
                </CardTitle>
                <CardDescription>Operating system, kernel, uptime, and GPU</CardDescription>
              </CardHeader>
              <CardContent className="space-y-3 text-xs">
                <div className="flex items-center justify-between border-b border-border/60 pb-2">
                  <span className="text-muted-foreground">OS Distro</span>
                  <span className="font-medium text-right">
                    {data.system.distro.value ?? data.platform}
                  </span>
                </div>
                <div className="flex items-center justify-between border-b border-border/60 pb-2">
                  <span className="text-muted-foreground">Kernel</span>
                  <span className="font-mono text-[11px]">{data.system.kernel.value ?? 'N/A'}</span>
                </div>
                <div className="flex items-center justify-between border-b border-border/60 pb-2">
                  <span className="flex items-center gap-1 text-muted-foreground">
                    <Clock className="h-3.5 w-3.5" />
                    Uptime
                  </span>
                  <span className="font-medium">{data.uptime.formattedUptime}</span>
                </div>
                <div className="flex items-start justify-between gap-2 border-b border-border/60 pb-2">
                  <span className="flex items-center gap-1 text-muted-foreground">
                    <MonitorCog className="h-3.5 w-3.5" />
                    Primary GPU
                  </span>
                  <span className="text-right font-medium">
                    {data.gpu.primaryGpu ?? 'Not detected'}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-muted-foreground">Architecture</span>
                  <span className="font-mono text-[11px]">
                    {data.cpu.architecture.value ?? data.system.arch}
                  </span>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Quick AI Questions */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-primary" />
                Ask HardwareIQ AI
              </CardTitle>
              <CardDescription>
                Launch an evidence-grounded hardware query backed by approved read-only tools
              </CardDescription>
            </CardHeader>
            <CardContent className="flex flex-wrap gap-2">
              {QUICK_QUESTIONS.map((q) => (
                <Button
                  key={q}
                  variant="outline"
                  size="sm"
                  className="min-h-[44px] text-xs sm:min-h-[36px]"
                  onClick={() => askQuestion(q)}
                >
                  {q}
                </Button>
              ))}
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}
