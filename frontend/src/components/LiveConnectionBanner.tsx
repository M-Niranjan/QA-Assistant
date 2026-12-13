import { useNavigate } from 'react-router-dom';
import { AlertTriangle, FlaskConical, RefreshCw, ServerOff, Settings, Smartphone } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { useAppStore } from '@/stores/useAppStore';
import { isMobileLoopbackTarget } from '@/utils/device';

export function DemoModeBanner() {
  const navigate = useNavigate();
  const setMode = useAppStore((s) => s.setMode);
  const liveApiUrl = useAppStore((s) => s.liveApiUrl);
  const mobileLoopback = isMobileLoopbackTarget(liveApiUrl);

  return (
    <div className="theme-transition mb-4 flex flex-wrap items-center justify-between gap-2.5 rounded-xl border border-primary/25 bg-primary/8 px-3.5 py-2.5 text-xs sm:mb-5 sm:px-4">
      <div className="flex items-start gap-2.5 text-foreground sm:items-center">
        <FlaskConical className="mt-0.5 h-4 w-4 shrink-0 text-primary sm:mt-0" />
        <span>
          <strong>Online Demo Mode:</strong> Displaying simulated sample data for a Linux
          workstation. These figures do not represent your physical device.
        </span>
      </div>
      {mobileLoopback ? (
        <Button
          size="sm"
          variant="outline"
          className="min-h-[40px] w-full sm:min-h-[32px] sm:w-auto"
          onClick={() => navigate('/settings')}
        >
          <Settings className="h-3.5 w-3.5" />
          Pair Laptop Backend
        </Button>
      ) : (
        <Button
          size="sm"
          variant="outline"
          className="min-h-[40px] w-full sm:min-h-[32px] sm:w-auto"
          onClick={() => setMode('live')}
        >
          Connect Local Backend
        </Button>
      )}
    </div>
  );
}

export function LiveBackendUnavailableCard({
  error,
  onRetry,
}: {
  error?: unknown;
  onRetry?: () => void;
}) {
  const navigate = useNavigate();
  const liveApiUrl = useAppStore((s) => s.liveApiUrl);
  const setMode = useAppStore((s) => s.setMode);
  const isHttpsHosted =
    typeof window !== 'undefined' &&
    window.location.protocol === 'https:' &&
    liveApiUrl.startsWith('http://');
  const isMobileLoopback = isMobileLoopbackTarget(liveApiUrl);

  const message =
    error instanceof Error ? error.message : 'Unable to reach local NestJS hardware backend.';

  return (
    <Card className="border-amber-500/35 bg-amber-500/5 p-4 sm:p-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex items-start gap-3">
          <div className="rounded-lg bg-amber-500/15 p-2.5 text-amber-600 dark:text-amber-400">
            {isMobileLoopback ? (
              <Smartphone className="h-5 w-5" />
            ) : (
              <ServerOff className="h-5 w-5" />
            )}
          </div>
          <div className="min-w-0 space-y-1.5">
            <h3 className="text-sm font-semibold text-foreground">
              {isMobileLoopback
                ? 'Mobile Browser Cannot Reach Laptop Localhost'
                : 'Local Hardware Backend Disconnected'}
            </h3>
            <p className="break-words text-xs text-muted-foreground">
              Live Hardware Mode requires an authorized NestJS backend at{' '}
              <code className="break-all rounded bg-secondary px-1.5 py-0.5 font-mono text-[11px] text-foreground">
                {liveApiUrl}
              </code>
              . HardwareIQ never substitutes simulated data while in Live Mode.
            </p>
            <p className="break-words text-xs text-amber-700 dark:text-amber-400">{message}</p>

            {isMobileLoopback && (
              <div className="mt-2 flex items-start gap-2 rounded-lg border border-border bg-secondary/70 p-2.5 text-[11px] text-muted-foreground">
                <Smartphone className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" />
                <span>
                  On an Android phone, <code>127.0.0.1</code> refers to the phone itself—not your
                  Linux laptop—and mobile browsers cannot run Linux hardware commands directly.
                  Use <strong>Enter Demo Mode</strong> on mobile, or pair your laptop&apos;s
                  backend over an HTTPS tunnel URL in <strong>Settings</strong>.
                </span>
              </div>
            )}

            {isHttpsHosted && !isMobileLoopback && (
              <div className="mt-2 flex items-start gap-2 rounded-lg border border-border bg-secondary/70 p-2.5 text-[11px] text-muted-foreground">
                <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600 dark:text-amber-400" />
                <span>
                  You are viewing the HTTPS-hosted site. Some browsers block HTTPS pages from
                  calling local <code>http://127.0.0.1</code> APIs (Mixed Content / Private Network
                  Access). Run the frontend locally at <code>http://127.0.0.1:5173</code> or configure
                  an HTTPS tunnel URL in Settings, or explore Online Demo Mode below.
                </span>
              </div>
            )}
          </div>
        </div>
        <div className="flex shrink-0 flex-wrap items-center gap-2">
          {onRetry && !isMobileLoopback && (
            <Button
              size="sm"
              variant="outline"
              className="min-h-[44px] flex-1 sm:min-h-[36px] sm:flex-initial"
              onClick={onRetry}
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Retry
            </Button>
          )}
          <Button
            size="sm"
            variant="outline"
            className="min-h-[44px] flex-1 sm:min-h-[36px] sm:flex-initial"
            onClick={() => navigate('/settings')}
          >
            <Settings className="h-3.5 w-3.5" />
            Settings
          </Button>
          <Button
            size="sm"
            className="min-h-[44px] flex-1 sm:min-h-[36px] sm:flex-initial"
            onClick={() => setMode('demo')}
          >
            <FlaskConical className="h-3.5 w-3.5" />
            Enter Demo Mode
          </Button>
        </div>
      </div>
    </Card>
  );
}
