export interface ParsedLscpuData {
  vendorId: string | null;
  modelName: string | null;
  architecture: string | null;
  physicalCores: number | null;
  logicalThreads: number | null;
  maxMhz: number | null;
  minMhz: number | null;
  currentMhz: number | null;
  l1dKb: number | null;
  l1iKb: number | null;
  l2Kb: number | null;
  l3Kb: number | null;
  virtualization: string | null;
  flags: string[];
}

interface LscpuEntry {
  field?: string;
  data?: string;
  children?: LscpuEntry[];
}

export function parseSizeToKb(raw: string | undefined): number | null {
  if (!raw) return null;
  const match = raw.trim().match(/^([\d.]+)\s*(B|K|KB|KiB|M|MB|MiB|G|GB|GiB)?(?:\s*\(.*\))?$/i);
  if (!match) return null;
  const num = parseFloat(match[1]);
  if (!Number.isFinite(num)) return null;
  const unit = (match[2] ?? 'B').toLowerCase();
  if (unit === 'b') return Math.round(num / 1024);
  if (unit === 'k' || unit === 'kb' || unit === 'kib') return Math.round(num);
  if (unit === 'm' || unit === 'mb' || unit === 'mib') return Math.round(num * 1024);
  if (unit === 'g' || unit === 'gb' || unit === 'gib') return Math.round(num * 1024 * 1024);
  return null;
}

function flattenEntries(entries: LscpuEntry[], out: Map<string, string>): void {
  for (const entry of entries) {
    if (entry.field && entry.data !== undefined) {
      const normalizedKey = entry.field.replace(/:$/, '').trim().toLowerCase();
      out.set(normalizedKey, entry.data.trim());
    }
    if (Array.isArray(entry.children)) {
      flattenEntries(entry.children, out);
    }
  }
}

export function parseLscpuJson(stdout: string): ParsedLscpuData | null {
  if (!stdout.trim()) return null;
  try {
    const parsed = JSON.parse(stdout) as { lscpu?: LscpuEntry[] };
    if (!Array.isArray(parsed.lscpu)) return null;

    const map = new Map<string, string>();
    flattenEntries(parsed.lscpu, map);

    const num = (key: string): number | null => {
      const val = map.get(key);
      if (!val) return null;
      const parsedNum = parseFloat(val);
      return Number.isFinite(parsedNum) ? parsedNum : null;
    };

    const coresPerSocket = num('core(s) per socket');
    const sockets = num('socket(s)') ?? 1;
    const totalThreads = num('cpu(s)');
    const threadsPerCore = num('thread(s) per core');

    let physicalCores: number | null = null;
    if (coresPerSocket !== null) {
      physicalCores = Math.round(coresPerSocket * sockets);
    } else if (totalThreads !== null && threadsPerCore !== null && threadsPerCore > 0) {
      physicalCores = Math.round(totalThreads / threadsPerCore);
    }

    const flagsRaw = map.get('flags') ?? '';
    const flags = flagsRaw ? flagsRaw.split(/\s+/).filter(Boolean) : [];

    return {
      vendorId: map.get('vendor id') ?? null,
      modelName: map.get('model name') ?? null,
      architecture: map.get('architecture') ?? null,
      physicalCores,
      logicalThreads: totalThreads !== null ? Math.round(totalThreads) : null,
      maxMhz: num('cpu max mhz'),
      minMhz: num('cpu min mhz'),
      currentMhz: num('cpu mhz'),
      l1dKb: parseSizeToKb(map.get('l1d cache')),
      l1iKb: parseSizeToKb(map.get('l1i cache')),
      l2Kb: parseSizeToKb(map.get('l2 cache')),
      l3Kb: parseSizeToKb(map.get('l3 cache')),
      virtualization: map.get('virtualization') ?? null,
      flags,
    };
  } catch {
    return null;
  }
}
