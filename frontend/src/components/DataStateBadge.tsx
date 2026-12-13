import { Badge } from '@/components/ui/badge';
import { DataState } from '@/types/hardware';

const STATE_CONFIG: Record<
  DataState,
  { label: string; variant: 'success' | 'info' | 'warning' | 'destructive' | 'outline' }
> = {
  verified: { label: 'Verified', variant: 'success' },
  estimated: { label: 'Estimated', variant: 'info' },
  unavailable: { label: 'Unavailable', variant: 'outline' },
  permission_required: { label: 'Permission Required', variant: 'warning' },
  unsupported: { label: 'Unsupported', variant: 'outline' },
  stale: { label: 'Stale', variant: 'warning' },
};

export function DataStateBadge({
  state,
  isDemo,
}: {
  state: DataState;
  isDemo?: boolean;
}) {
  const cfg = STATE_CONFIG[state] ?? STATE_CONFIG.unavailable;
  return (
    <div className="inline-flex items-center gap-1.5">
      <Badge variant={cfg.variant}>{cfg.label}</Badge>
      {isDemo && <Badge variant="info">Demo Data</Badge>}
    </div>
  );
}
