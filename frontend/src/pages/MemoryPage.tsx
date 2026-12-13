import { AlertCircle, CheckCircle2, HelpCircle, Lock, MemoryStick } from 'lucide-react';
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip as RechartsTooltip } from 'recharts';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { DataStateBadge } from '@/components/DataStateBadge';
import { DemoModeBanner, LiveBackendUnavailableCard } from '@/components/LiveConnectionBanner';
import { useMemoryData } from '@/hooks/useHardwareData';
import { useAppStore } from '@/stores/useAppStore';
import { formatBytes } from '@/utils/format';

export default function MemoryPage() {
  const mode = useAppStore((s) => s.mode);
  const isDemo = mode === 'demo';
  const { data, isLoading, isError, error, refetch } = useMemoryData();

  const chartData = data
    ? [
        { name: 'Active Used', value: data.info.usedBytes.value ?? 0, color: 'var(--accent-primary)' },
        { name: 'Available', value: data.info.availableBytes.value ?? 0, color: 'var(--chart-secondary)' },
      ]
    : [];

  return (
    <div className="mx-auto max-w-7xl space-y-4 p-3 sm:space-y-6 sm:p-5 lg:p-6">
      {isDemo && <DemoModeBanner />}

      <div>
        <h1 className="heading-page font-semibold tracking-tight">Memory Analysis</h1>
        <p className="text-xs text-muted-foreground">
          RAM utilization, SMBIOS DIMM slot population, and evidence-grounded upgrade analysis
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
                  <span>Total Installed</span>
                  <DataStateBadge state={data.info.totalBytes.state} isDemo={isDemo} />
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{formatBytes(data.info.totalBytes.value)}</div>
                <div className="mt-1 text-xs text-muted-foreground">
                  Type: {data.upgrade.detectedMemoryType.value ?? 'Unavailable'}
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="flex items-center justify-between text-xs text-muted-foreground">
                  <span>Available RAM</span>
                  <DataStateBadge state={data.info.availableBytes.state} isDemo={isDemo} />
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">
                  {formatBytes(data.info.availableBytes.value)}
                </div>
                <div className="mt-1 text-xs text-muted-foreground">
                  {data.info.utilizationPercent.value ?? '?'}% currently utilized
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="flex items-center justify-between text-xs text-muted-foreground">
                  <span>DIMM Slots</span>
                  <DataStateBadge state={data.slots.totalSlots.state} isDemo={isDemo} />
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">
                  {data.slots.occupiedSlots.value ?? '?'} / {data.slots.totalSlots.value ?? '?'}
                </div>
                <div className="mt-1 text-xs text-muted-foreground">
                  {data.slots.availableSlots.value !== null
                    ? `${data.slots.availableSlots.value} slot(s) available`
                    : 'Slot availability unverified'}
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="flex items-center justify-between text-xs text-muted-foreground">
                  <span>SMBIOS Max Capacity</span>
                  <DataStateBadge state={data.slots.maxCapacityBytes.state} isDemo={isDemo} />
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">
                  {formatBytes(data.slots.maxCapacityBytes.value)}
                </div>
                <div className="mt-1 text-xs text-muted-foreground">
                  Form Factor: {data.upgrade.detectedFormFactor.value ?? 'Unavailable'}
                </div>
              </CardContent>
            </Card>
          </div>

          <div className="grid gap-4 lg:grid-cols-3">
            {/* Memory Breakdown Chart */}
            <Card>
              <CardHeader>
                <CardTitle>Memory Allocation</CardTitle>
                <CardDescription>
                  Swap: {formatBytes(data.info.swapUsedBytes.value)} /{' '}
                  {formatBytes(data.info.swapTotalBytes.value)}
                </CardDescription>
              </CardHeader>
              <CardContent className="h-56">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={chartData}
                      dataKey="value"
                      nameKey="name"
                      innerRadius={52}
                      outerRadius={78}
                      paddingAngle={3}
                    >
                      {chartData.map((entry) => (
                        <Cell key={entry.name} fill={entry.color} />
                      ))}
                    </Pie>
                    <RechartsTooltip
                      formatter={(val: number) => formatBytes(val)}
                      contentStyle={{
                        backgroundColor: 'hsl(var(--card))',
                        borderColor: 'hsl(var(--border))',
                        borderRadius: '0.5rem',
                      }}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>

            {/* Upgradeability Analysis */}
            <Card className="lg:col-span-2">
              <CardHeader>
                <CardTitle className="flex items-center justify-between">
                  <span className="flex items-center gap-2">
                    <MemoryStick className="h-4 w-4 text-primary" />
                    RAM Upgradeability Assessment
                  </span>
                  <Badge
                    variant={
                      data.upgrade.upgradePossible === 'yes'
                        ? 'success'
                        : data.upgrade.upgradePossible === 'no'
                          ? 'destructive'
                          : 'warning'
                    }
                  >
                    {data.upgrade.upgradePossible.replace('_', ' ')} ({data.upgrade.confidence}{' '}
                    confidence)
                  </Badge>
                </CardTitle>
                <CardDescription>
                  Verified slot layout and firmware limits without assuming per-slot density division
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-3 text-xs">
                <div className="flex items-start gap-2.5 rounded-lg border border-border/70 bg-background/60 p-3">
                  {data.upgrade.upgradePossible === 'yes' ? (
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                  ) : data.upgrade.upgradePossible === 'permission_required' ? (
                    <Lock className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
                  ) : data.upgrade.upgradePossible === 'no' ? (
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600 dark:text-red-400" />
                  ) : (
                    <HelpCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
                  )}
                  <p className="text-foreground">{data.upgrade.summary}</p>
                </div>

                {data.upgrade.limitations.length > 0 && (
                  <div>
                    <div className="mb-1 font-medium text-muted-foreground">
                      Limitations & Uncertainty
                    </div>
                    <ul className="list-disc space-y-1 pl-4 text-muted-foreground">
                      {data.upgrade.limitations.map((lim, i) => (
                        <li key={i}>{lim}</li>
                      ))}
                    </ul>
                  </div>
                )}

                {data.upgrade.recommendations.length > 0 && (
                  <div>
                    <div className="mb-1 font-medium text-muted-foreground">Recommendations</div>
                    <ul className="list-disc space-y-1 pl-4 text-foreground">
                      {data.upgrade.recommendations.map((rec, i) => (
                        <li key={i}>{rec}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>

          {/* Physical DIMM Slots Table */}
          <Card>
            <CardHeader>
              <CardTitle>Physical Memory Slots</CardTitle>
              <CardDescription>
                Inspected via {data.slots.totalSlots.source}
              </CardDescription>
            </CardHeader>
            <CardContent>
              {data.slots.modules.length === 0 ? (
                <div className="rounded-lg border border-border/70 p-4 text-xs text-muted-foreground">
                  {data.slots.permissionRequired
                    ? 'SMBIOS memory slot details require elevated privileges on Linux (dmidecode -t memory). HardwareIQ does not elevate privileges automatically.'
                    : 'No individual DIMM slot descriptors were reported.'}
                </div>
              ) : (
                <>
                  {/* Mobile Card Layout */}
                  <div className="space-y-2.5 md:hidden">
                    {data.slots.modules.map((mod, idx) => (
                      <div
                        key={idx}
                        className="rounded-xl border border-border bg-secondary/40 p-3 text-xs"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono font-semibold">{mod.locator}</span>
                          <Badge variant={mod.populated ? 'success' : 'outline'}>
                            {mod.populated ? 'Populated' : 'Empty'}
                          </Badge>
                        </div>
                        <div className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1 text-[11px]">
                          <div>
                            <span className="text-muted-foreground">Capacity: </span>
                            <span className="font-medium">{formatBytes(mod.sizeBytes)}</span>
                          </div>
                          <div>
                            <span className="text-muted-foreground">Type: </span>
                            <span className="font-medium">{mod.type ?? '—'}</span>
                          </div>
                          <div>
                            <span className="text-muted-foreground">Speed: </span>
                            <span className="font-medium">
                              {mod.speedMtPerSec ? `${mod.speedMtPerSec} MT/s` : '—'}
                            </span>
                          </div>
                          <div>
                            <span className="text-muted-foreground">Form: </span>
                            <span className="font-medium">{mod.formFactor ?? '—'}</span>
                          </div>
                        </div>
                        {mod.manufacturer && (
                          <div className="mt-1 text-[11px] text-muted-foreground">
                            Vendor: {mod.manufacturer}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>

                  {/* Desktop/Tablet Table */}
                  <div className="hidden overflow-x-auto md:block">
                    <table className="w-full text-left text-xs">
                      <thead>
                        <tr className="border-b border-border text-muted-foreground">
                          <th className="py-2 pr-4 font-medium">Locator</th>
                          <th className="py-2 pr-4 font-medium">Status</th>
                          <th className="py-2 pr-4 font-medium">Capacity</th>
                          <th className="py-2 pr-4 font-medium">Type</th>
                          <th className="py-2 pr-4 font-medium">Speed</th>
                          <th className="py-2 pr-4 font-medium">Form Factor</th>
                          <th className="py-2 font-medium">Manufacturer</th>
                        </tr>
                      </thead>
                      <tbody>
                        {data.slots.modules.map((mod, idx) => (
                          <tr key={idx} className="border-b border-border/50">
                            <td className="py-2.5 pr-4 font-mono">{mod.locator}</td>
                            <td className="py-2.5 pr-4">
                              <Badge variant={mod.populated ? 'success' : 'outline'}>
                                {mod.populated ? 'Populated' : 'Empty'}
                              </Badge>
                            </td>
                            <td className="py-2.5 pr-4">{formatBytes(mod.sizeBytes)}</td>
                            <td className="py-2.5 pr-4">{mod.type ?? '—'}</td>
                            <td className="py-2.5 pr-4">
                              {mod.speedMtPerSec ? `${mod.speedMtPerSec} MT/s` : '—'}
                            </td>
                            <td className="py-2.5 pr-4">{mod.formFactor ?? '—'}</td>
                            <td className="py-2.5">{mod.manufacturer ?? '—'}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </>
              )}
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}
