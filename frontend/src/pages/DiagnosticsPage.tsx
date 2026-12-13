import { Download, RefreshCw, Stethoscope } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { DemoModeBanner, LiveBackendUnavailableCard } from '@/components/LiveConnectionBanner';
import { useAuth } from '@/hooks/useAuth';
import { useDiagnostics } from '@/hooks/useHardwareData';
import { firebaseClient } from '@/services/firebaseClient';
import { useAppStore } from '@/stores/useAppStore';
import { formatRelativeTime } from '@/utils/format';

export default function DiagnosticsPage() {
  const mode = useAppStore((s) => s.mode);
  const cloudSyncEnabled = useAppStore((s) => s.cloudSyncEnabled);
  const { user } = useAuth();
  const { data, isLoading, isError, error, refetch, runDiagnostics } = useDiagnostics();

  const report = data?.latest;

  const handleRunSweep = async () => {
    const res = await runDiagnostics.mutateAsync();
    if (cloudSyncEnabled && user && res) {
      firebaseClient.syncSanitizedDiagnosticSummary(user.uid, res).catch(() => undefined);
    }
  };

  const handleExport = () => {
    if (!report) return;
    const blob = new Blob([JSON.stringify(report, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `hardwareiq-diagnostics-${report.id}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="mx-auto max-w-7xl space-y-4 p-3 sm:space-y-6 sm:p-5 lg:p-6">
      {mode === 'demo' && <DemoModeBanner />}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="heading-page font-semibold tracking-tight">Diagnostics</h1>
          <p className="text-xs text-muted-foreground">
            Read-only utility availability, permission boundary checks, and hardware detection report
          </p>
        </div>
        <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
          <Button
            size="sm"
            variant="outline"
            className="min-h-[44px] flex-1 sm:min-h-[36px] sm:flex-initial"
            onClick={handleExport}
            disabled={!report}
          >
            <Download className="h-3.5 w-3.5" />
            Export Summary
          </Button>
          <Button
            size="sm"
            className="min-h-[44px] flex-1 sm:min-h-[36px] sm:flex-initial"
            onClick={handleRunSweep}
            disabled={runDiagnostics.isPending}
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${runDiagnostics.isPending ? 'animate-spin' : ''}`}
            />
            Run Diagnostic Sweep
          </Button>
        </div>
      </div>

      {mode === 'live' && isError && (
        <LiveBackendUnavailableCard error={error} onRetry={() => refetch()} />
      )}

      {isLoading && <Skeleton className="h-80 w-full" />}

      {report && (
        <>
          <div className="grid grid-cols-1 gap-3 min-[480px]:grid-cols-2 sm:gap-4 lg:grid-cols-4">
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-xs text-muted-foreground">Last Updated</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-lg font-semibold">
                  {formatRelativeTime(report.generatedAt)}
                </div>
                <p className="text-xs text-muted-foreground">Duration: {report.durationMs}ms</p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-xs text-muted-foreground">Missing Utilities</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-lg font-semibold">{report.missingUtilities.length}</div>
                <p className="truncate text-xs text-muted-foreground">
                  {report.missingUtilities.join(', ') || 'All probed utilities present'}
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-xs text-muted-foreground">
                  Permission Restrictions
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-lg font-semibold">
                  {report.permissionRestrictions.length}
                </div>
                <p className="text-xs text-muted-foreground">Unprivileged execution enforced</p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-xs text-muted-foreground">Ollama AI Status</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-lg font-semibold">
                  {report.ollamaAvailable
                    ? 'Connected'
                    : mode === 'demo'
                      ? 'Demo Engine'
                      : 'Unavailable'}
                </div>
                <p className="text-xs text-muted-foreground">
                  {report.availableTools.length} registered AI tools
                </p>
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Stethoscope className="h-4 w-4 text-primary" />
                Inspection Checks
              </CardTitle>
              <CardDescription>{report.summary}</CardDescription>
            </CardHeader>
            <CardContent className="space-y-2">
              {report.checks.map((chk) => (
                <div
                  key={chk.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border/60 bg-background/50 p-3 text-xs"
                >
                  <div>
                    <div className="font-medium text-foreground">{chk.name}</div>
                    <div className="mt-0.5 text-muted-foreground">{chk.detail}</div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-[11px] text-muted-foreground">{chk.source}</span>
                    <Badge
                      variant={
                        chk.status === 'healthy' || chk.status === 'available'
                          ? 'success'
                          : chk.status === 'missing' || chk.status === 'unsupported'
                            ? 'outline'
                            : 'warning'
                      }
                    >
                      {chk.status.replace('_', ' ')}
                    </Badge>
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}
