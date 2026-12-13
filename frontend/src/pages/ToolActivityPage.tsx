import { useState } from 'react';
import { ChevronDown, ChevronRight, ShieldAlert, TerminalSquare, Trash2 } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { DemoModeBanner, LiveBackendUnavailableCard } from '@/components/LiveConnectionBanner';
import { useToolActivity } from '@/hooks/useHardwareData';
import { liveApi } from '@/services/liveApi';
import { useAppStore } from '@/stores/useAppStore';
import { useChatStore } from '@/stores/useChatStore';
import { formatRelativeTime } from '@/utils/format';

export default function ToolActivityPage() {
  const mode = useAppStore((s) => s.mode);
  const liveApiUrl = useAppStore((s) => s.liveApiUrl);
  const localApiKey = useAppStore((s) => s.localApiKey);
  const clearDemoActivity = useChatStore((s) => s.clearDemoActivity);
  const { data, isError, error, refetch } = useToolActivity();
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<string>('all');

  const handleClear = async () => {
    if (mode === 'demo') {
      clearDemoActivity();
    } else {
      await liveApi.clearToolActivity({ baseUrl: liveApiUrl, apiKey: localApiKey });
      refetch();
    }
  };

  const entries = (data?.entries ?? []).filter(
    (e) => statusFilter === 'all' || e.status === statusFilter,
  );

  return (
    <div className="mx-auto max-w-7xl space-y-4 p-3 sm:space-y-6 sm:p-5 lg:p-6">
      {mode === 'demo' && <DemoModeBanner />}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="heading-page font-semibold tracking-tight">
            Tool Activity &amp; Security Audit
          </h1>
          <p className="text-xs text-muted-foreground">
            Transparent real-time log of LLM tool selections, approved commands, execution durations, and blocked requests
          </p>
        </div>
        <Button
          size="sm"
          variant="outline"
          className="min-h-[44px] sm:min-h-[36px]"
          onClick={handleClear}
        >
          <Trash2 className="h-3.5 w-3.5" />
          Clear Audit Log
        </Button>
      </div>

      {mode === 'live' && isError && (
        <LiveBackendUnavailableCard error={error} onRetry={() => refetch()} />
      )}

      {data && (
        <>
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <ShieldAlert className="h-4 w-4 text-primary" />
                Approved Read-Only Tool Registry ({data.registeredTools.length})
              </CardTitle>
              <CardDescription>
                Only these schema-validated tools can ever be invoked by the AI orchestrator
              </CardDescription>
            </CardHeader>
            <CardContent className="flex flex-wrap gap-1.5">
              {data.registeredTools.map((tool) => (
                <Badge key={tool} variant="secondary" className="font-mono text-[11px]">
                  {tool}
                </Badge>
              ))}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3">
              <div>
                <CardTitle className="flex items-center gap-2">
                  <TerminalSquare className="h-4 w-4 text-primary" />
                  Execution Audit Stream ({entries.length})
                </CardTitle>
                <CardDescription>
                  Click any entry to inspect its sanitized structured output
                </CardDescription>
              </div>
              <div className="flex flex-wrap gap-1.5 text-xs">
                {['all', 'success', 'permission_required', 'blocked', 'error'].map((f) => (
                  <Button
                    key={f}
                    size="sm"
                    variant={statusFilter === f ? 'default' : 'outline'}
                    onClick={() => setStatusFilter(f)}
                    className="min-h-[38px] px-2.5 text-[11px] capitalize sm:min-h-[28px]"
                  >
                    {f.replace('_', ' ')}
                  </Button>
                ))}
              </div>
            </CardHeader>

            <CardContent className="space-y-2.5">
              {entries.length === 0 ? (
                <div className="rounded-xl border border-dashed border-border p-8 text-center text-xs text-muted-foreground">
                  No tool execution records yet. Ask a question in the AI Hardware Assistant to
                  observe live tool selection and verification here.
                </div>
              ) : (
                entries.map((entry) => {
                  const isExpanded = expandedId === entry.id;
                  return (
                    <div
                      key={entry.id}
                      className="rounded-xl border border-border/70 bg-background/50 text-xs"
                    >
                      <button
                        type="button"
                        onClick={() => setExpandedId(isExpanded ? null : entry.id)}
                        className="flex min-h-[44px] w-full flex-col gap-2 p-3 text-left hover:bg-hoverSurface sm:flex-row sm:items-center sm:justify-between"
                      >
                        <div className="flex min-w-0 items-start gap-2.5 sm:items-center">
                          {isExpanded ? (
                            <ChevronDown className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground sm:mt-0" />
                          ) : (
                            <ChevronRight className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground sm:mt-0" />
                          )}
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <code className="break-all font-mono font-semibold text-primary">
                                {entry.toolName}
                              </code>
                              <span className="break-all font-mono text-[11px] text-muted-foreground">
                                [{entry.approvedCommand}]
                              </span>
                            </div>
                            <div className="mt-0.5 break-words text-[11px] text-muted-foreground">
                              {entry.reason}
                            </div>
                          </div>
                        </div>

                        <div className="flex shrink-0 flex-wrap items-center gap-2 pl-6 sm:pl-0">
                          <Badge
                            variant={
                              entry.status === 'success'
                                ? 'success'
                                : entry.status === 'blocked'
                                  ? 'destructive'
                                  : 'warning'
                            }
                          >
                            {entry.status.replace('_', ' ')}
                          </Badge>
                          <span className="font-mono text-[11px] text-muted-foreground">
                            {entry.durationMs}ms
                          </span>
                          <span className="text-[11px] text-muted-foreground">
                            {formatRelativeTime(entry.timestamp)}
                          </span>
                        </div>
                      </button>

                      {isExpanded && (
                        <div className="space-y-2 border-t border-border/60 bg-card/60 p-3">
                          <div className="text-[11px] text-muted-foreground">
                            <strong>Data Source:</strong> {entry.dataSource}
                          </div>
                          {entry.errorMessage && (
                            <div className="rounded-lg border border-destructive/30 bg-destructive/10 p-2 text-[11px] text-destructive">
                              {entry.errorMessage}
                            </div>
                          )}
                          <pre className="max-h-60 overflow-auto rounded-lg border border-border/60 bg-background p-2.5 font-mono text-[11px]">
                            {entry.rawResult
                              ? JSON.stringify(entry.rawResult, null, 2)
                              : entry.sanitizedResultSummary}
                          </pre>
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}
