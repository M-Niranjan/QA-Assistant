import { BatteryCharging, Flame, Thermometer } from 'lucide-react';
import {
  Bar,
  BarChart,
  ResponsiveContainer,
  Tooltip as RechartsTooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { DataStateBadge } from '@/components/DataStateBadge';
import { DemoModeBanner, LiveBackendUnavailableCard } from '@/components/LiveConnectionBanner';
import { useBatteryData, useThermalData } from '@/hooks/useHardwareData';
import { useAppStore } from '@/stores/useAppStore';

export default function BatteryThermalPage() {
  const mode = useAppStore((s) => s.mode);
  const isDemo = mode === 'demo';
  const battery = useBatteryData();
  const thermal = useThermalData();

  const hasError = mode === 'live' && (battery.isError || thermal.isError);

  return (
    <div className="mx-auto max-w-7xl space-y-4 p-3 sm:space-y-6 sm:p-5 lg:p-6">
      {isDemo && <DemoModeBanner />}

      <div>
        <h1 className="heading-page font-semibold tracking-tight">
          Battery &amp; Thermal Analysis
        </h1>
        <p className="text-xs text-muted-foreground">
          Power supply capacity, wear health estimation, and Linux hardware thermal sensor telemetry
        </p>
      </div>

      {hasError && (
        <LiveBackendUnavailableCard
          error={battery.error || thermal.error}
          onRetry={() => {
            battery.refetch();
            thermal.refetch();
          }}
        />
      )}

      {(battery.isLoading || thermal.isLoading) && <Skeleton className="h-80 w-full" />}

      {battery.data && thermal.data && (
        <div className="grid gap-4 lg:grid-cols-2">
          {/* Battery Section */}
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle className="flex items-center gap-2">
                  <BatteryCharging className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                  Battery Subsystem
                </CardTitle>
                <DataStateBadge state={battery.data.state} isDemo={isDemo} />
              </div>
              <CardDescription>
                {battery.data.hasBattery
                  ? `${battery.data.manufacturer.value ?? 'Internal'} · ${
                      battery.data.technology.value ?? 'Battery'
                    }`
                  : 'No internal battery detected (AC desktop or virtual machine)'}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3 text-xs">
              {!battery.data.hasBattery ? (
                <div className="rounded-lg border border-border/70 bg-muted/40 p-4 text-muted-foreground">
                  Battery telemetry is unsupported on this device because no battery power supply was
                  detected in <code>/sys/class/power_supply</code> or ACPI.
                </div>
              ) : (
                <>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="rounded-lg border border-border/60 p-3">
                      <div className="text-muted-foreground">Current Charge</div>
                      <div className="mt-1 text-2xl font-bold">
                        {battery.data.percent.value !== null
                          ? `${battery.data.percent.value}%`
                          : 'N/A'}
                      </div>
                      <div className="capitalize text-muted-foreground">
                        {battery.data.status.value ?? 'unknown'}
                      </div>
                    </div>
                    <div className="rounded-lg border border-border/60 p-3">
                      <div className="text-muted-foreground">Estimated Health</div>
                      <div className="mt-1 text-2xl font-bold">
                        {battery.data.healthPercent.value !== null
                          ? `${battery.data.healthPercent.value}%`
                          : 'Unavailable'}
                      </div>
                      <div className="text-muted-foreground">
                        {battery.data.cycleCount.value !== null
                          ? `${battery.data.cycleCount.value} cycles`
                          : 'Cycle count unavailable'}
                      </div>
                    </div>
                  </div>

                  <div className="space-y-2 pt-1">
                    <div className="flex justify-between border-b border-border/60 pb-1.5">
                      <span className="text-muted-foreground">Design Capacity</span>
                      <span className="font-medium">
                        {battery.data.designCapacityWh.value !== null
                          ? `${battery.data.designCapacityWh.value} Wh`
                          : 'Unavailable'}
                      </span>
                    </div>
                    <div className="flex justify-between border-b border-border/60 pb-1.5">
                      <span className="text-muted-foreground">Full-Charge Capacity</span>
                      <span className="font-medium">
                        {battery.data.fullChargeCapacityWh.value !== null
                          ? `${battery.data.fullChargeCapacityWh.value} Wh`
                          : 'Unavailable'}
                      </span>
                    </div>
                    <div className="flex justify-between border-b border-border/60 pb-1.5">
                      <span className="text-muted-foreground">Voltage / Power Draw</span>
                      <span className="font-medium">
                        {battery.data.voltageVolts.value !== null
                          ? `${battery.data.voltageVolts.value} V`
                          : 'N/A'}{' '}
                        ·{' '}
                        {battery.data.powerWatts.value !== null
                          ? `${battery.data.powerWatts.value} W`
                          : 'N/A'}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">AC Adapter</span>
                      <span className="font-medium">
                        {battery.data.acConnected.value === true
                          ? 'Connected'
                          : battery.data.acConnected.value === false
                            ? 'On Battery'
                            : 'Unknown'}
                      </span>
                    </div>
                  </div>
                </>
              )}
            </CardContent>
          </Card>

          {/* Thermal Section */}
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle className="flex items-center gap-2">
                  <Thermometer className="h-4 w-4 text-amber-600 dark:text-amber-400" />
                  Thermal Sensors
                </CardTitle>
                <DataStateBadge state={thermal.data.state} isDemo={isDemo} />
              </div>
              <CardDescription>
                CPU Package:{' '}
                {thermal.data.cpuPackageCelsius.value !== null
                  ? `${thermal.data.cpuPackageCelsius.value}°C`
                  : 'Unavailable'}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {thermal.data.sensors.length === 0 ? (
                <div className="rounded-lg border border-border/70 bg-muted/40 p-4 text-xs text-muted-foreground">
                  {thermal.data.cpuPackageCelsius.reason ||
                    'No accessible hardware thermal sensors were detected on this system.'}
                </div>
              ) : (
                <>
                  <div className="h-48">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart
                        data={thermal.data.sensors.map((s) => ({
                          name: s.label.slice(0, 14),
                          temp: s.currentCelsius,
                        }))}
                      >
                        <XAxis dataKey="name" tick={{ fontSize: 10 }} stroke="hsl(var(--muted-foreground))" />
                        <YAxis domain={[0, 110]} tick={{ fontSize: 10 }} stroke="hsl(var(--muted-foreground))" />
                        <RechartsTooltip
                          formatter={(val: number) => `${val}°C`}
                          contentStyle={{
                            backgroundColor: 'hsl(var(--card))',
                            borderColor: 'hsl(var(--border))',
                            borderRadius: '0.5rem',
                          }}
                        />
                        <Bar dataKey="temp" fill="var(--accent-primary)" radius={[4, 4, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>

                  <div className="space-y-1.5 text-xs">
                    {thermal.data.sensors.map((sensor) => (
                      <div
                        key={sensor.id}
                        className="flex items-center justify-between rounded-lg border border-border/60 px-3 py-2"
                      >
                        <div>
                          <div className="font-medium">{sensor.label}</div>
                          <div className="font-mono text-[10px] text-muted-foreground">
                            {sensor.adapter}
                          </div>
                        </div>
                        <div className="flex items-center gap-2 font-semibold">
                          <Flame className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400" />
                          {sensor.currentCelsius}°C
                        </div>
                      </div>
                    ))}
                  </div>
                </>
              )}
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
