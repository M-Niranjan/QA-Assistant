import {
  DataState,
  InspectionEvidence,
  MemorySlotModule,
  RamUpgradeInfo,
  TrackedValue,
} from '../../common/types/hardware.types';

export interface ParsedProcMeminfo {
  totalBytes: number | null;
  freeBytes: number | null;
  availableBytes: number | null;
  cachedBytes: number | null;
  buffersBytes: number | null;
  swapTotalBytes: number | null;
  swapFreeBytes: number | null;
}

export interface ParsedDmidecodeMemory {
  arrayMaxCapacityBytes: number | null;
  numberOfSlots: number | null;
  errorCorrection: string | null;
  modules: MemorySlotModule[];
}

export function parseProcMeminfo(content: string): ParsedProcMeminfo {
  const values = new Map<string, number>();
  for (const line of content.split(/\r?\n/)) {
    const match = line.match(/^([A-Za-z0-9_()]+):\s+(\d+)\s*(kB)?/i);
    if (match) {
      const valKb = parseInt(match[2], 10);
      if (Number.isFinite(valKb)) {
        values.set(match[1], valKb * 1024);
      }
    }
  }

  return {
    totalBytes: values.get('MemTotal') ?? null,
    freeBytes: values.get('MemFree') ?? null,
    availableBytes: values.get('MemAvailable') ?? null,
    cachedBytes: values.get('Cached') ?? null,
    buffersBytes: values.get('Buffers') ?? null,
    swapTotalBytes: values.get('SwapTotal') ?? null,
    swapFreeBytes: values.get('SwapFree') ?? null,
  };
}

export function parseFreeBytes(stdout: string): {
  totalBytes: number | null;
  usedBytes: number | null;
  freeBytes: number | null;
  availableBytes: number | null;
  swapTotalBytes: number | null;
  swapUsedBytes: number | null;
} | null {
  if (!stdout.trim()) return null;
  const lines = stdout.split(/\r?\n/);
  let totalBytes: number | null = null;
  let usedBytes: number | null = null;
  let freeBytes: number | null = null;
  let availableBytes: number | null = null;
  let swapTotalBytes: number | null = null;
  let swapUsedBytes: number | null = null;

  for (const line of lines) {
    const memMatch = line.match(/^Mem:\s+(\d+)\s+(\d+)\s+(\d+)\s+\d+\s+\d+\s+(\d+)/i);
    if (memMatch) {
      totalBytes = Number(memMatch[1]);
      usedBytes = Number(memMatch[2]);
      freeBytes = Number(memMatch[3]);
      availableBytes = Number(memMatch[4]);
    }
    const swapMatch = line.match(/^Swap:\s+(\d+)\s+(\d+)\s+(\d+)/i);
    if (swapMatch) {
      swapTotalBytes = Number(swapMatch[1]);
      swapUsedBytes = Number(swapMatch[2]);
    }
  }

  if (totalBytes === null) return null;
  return { totalBytes, usedBytes, freeBytes, availableBytes, swapTotalBytes, swapUsedBytes };
}

export function parseDmiCapacityToBytes(raw: string | undefined): number | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (/no module installed|unknown|not specified/i.test(trimmed)) {
    return null;
  }
  const match = trimmed.match(/^([\d.]+)\s*(B|KB|KiB|MB|MiB|GB|GiB|TB|TiB)$/i);
  if (!match) return null;
  const val = parseFloat(match[1]);
  if (!Number.isFinite(val)) return null;
  const unit = match[2].toLowerCase();
  if (unit === 'b') return Math.round(val);
  if (unit === 'kb' || unit === 'kib') return Math.round(val * 1024);
  if (unit === 'mb' || unit === 'mib') return Math.round(val * 1024 * 1024);
  if (unit === 'gb' || unit === 'gib') return Math.round(val * 1024 * 1024 * 1024);
  if (unit === 'tb' || unit === 'tib') return Math.round(val * 1024 * 1024 * 1024 * 1024);
  return null;
}

function parseSpeedMt(raw: string | undefined): number | null {
  if (!raw) return null;
  const match = raw.match(/(\d+)\s*(MT\/s|MHz)/i);
  return match ? parseInt(match[1], 10) : null;
}

function sanitizeDmiField(val: string | undefined): string | null {
  if (!val) return null;
  const trimmed = val.trim();
  if (
    !trimmed ||
    /^(unknown|not specified|to be filled by o\.e\.m\.|none|\[redacted\])$/i.test(trimmed)
  ) {
    return null;
  }
  return trimmed;
}

export function parseDmidecodeMemory(stdout: string): ParsedDmidecodeMemory {
  const blocks = stdout.split(/\n(?=Handle\s+0x)/);
  let arrayMaxCapacityBytes: number | null = null;
  let numberOfSlots: number | null = null;
  let errorCorrection: string | null = null;
  const modules: MemorySlotModule[] = [];

  for (const block of blocks) {
    const lines = block.split(/\r?\n/);
    const kv = new Map<string, string>();
    for (const line of lines) {
      const m = line.match(/^\s+([^:]+):\s*(.+)$/);
      if (m) {
        kv.set(m[1].trim(), m[2].trim());
      }
    }

    if (block.includes('Physical Memory Array')) {
      const cap = parseDmiCapacityToBytes(kv.get('Maximum Capacity'));
      if (cap !== null) {
        arrayMaxCapacityBytes = (arrayMaxCapacityBytes ?? 0) + cap;
      }
      const numDevices = parseInt(kv.get('Number Of Devices') ?? '', 10);
      if (Number.isFinite(numDevices)) {
        numberOfSlots = (numberOfSlots ?? 0) + numDevices;
      }
      errorCorrection = sanitizeDmiField(kv.get('Error Correction Type')) ?? errorCorrection;
    } else if (block.includes('Memory Device') && !block.includes('Memory Device Mapped Address')) {
      const sizeRaw = kv.get('Size');
      const sizeBytes = parseDmiCapacityToBytes(sizeRaw);
      const populated =
        sizeBytes !== null && sizeBytes > 0 && !/no module installed/i.test(sizeRaw ?? '');
      modules.push({
        locator: sanitizeDmiField(kv.get('Locator')) ?? `Slot ${modules.length + 1}`,
        bankLocator: sanitizeDmiField(kv.get('Bank Locator')),
        populated,
        sizeBytes,
        type: sanitizeDmiField(kv.get('Type')),
        speedMtPerSec: parseSpeedMt(kv.get('Speed')),
        configuredSpeedMtPerSec: parseSpeedMt(kv.get('Configured Memory Speed')),
        formFactor: sanitizeDmiField(kv.get('Form Factor')),
        manufacturer: sanitizeDmiField(kv.get('Manufacturer')),
        partNumber: sanitizeDmiField(kv.get('Part Number')),
        state: 'verified',
      });
    }
  }

  return {
    arrayMaxCapacityBytes,
    numberOfSlots: numberOfSlots ?? (modules.length > 0 ? modules.length : null),
    errorCorrection,
    modules,
  };
}

export function evaluateRamUpgrade(params: {
  installedBytes: TrackedValue<number>;
  maxCapacityBytes: TrackedValue<number>;
  totalSlots: TrackedValue<number>;
  occupiedSlots: TrackedValue<number>;
  availableSlots: TrackedValue<number>;
  modules: MemorySlotModule[];
  permissionRequired: boolean;
  evidence: InspectionEvidence[];
  inspectedAt: string;
}): RamUpgradeInfo {
  const populatedModules = params.modules.filter((m) => m.populated);
  const firstType = populatedModules.find((m) => m.type)?.type ?? null;
  const firstFormFactor = populatedModules.find((m) => m.formFactor)?.formFactor ?? null;

  const isLikelySoldered =
    firstFormFactor !== null
      ? /row of chips|bga|onboard/i.test(firstFormFactor)
      : null;

  const detectedMemoryType: TrackedValue<string> = {
    value: firstType,
    state: firstType ? 'verified' : params.permissionRequired ? 'permission_required' : 'unavailable',
    source: 'dmidecode / systeminformation',
  };

  const detectedFormFactor: TrackedValue<string> = {
    value: firstFormFactor,
    state: firstFormFactor
      ? 'verified'
      : params.permissionRequired
        ? 'permission_required'
        : 'unavailable',
    source: 'dmidecode / systeminformation',
  };

  const limitations: string[] = [];
  const recommendations: string[] = [];

  if (params.permissionRequired) {
    limitations.push(
      'SMBIOS/DMI memory tables require elevated privileges on Linux; slot population and board maximum capacity could not be fully verified.',
    );
    recommendations.push(
      'To inspect physical DIMM slots locally without granting backend root access, run `sudo dmidecode -t memory` in your own terminal and verify empty slots and form factor.',
    );
  }

  const installed = params.installedBytes.value;
  const maxCap = params.maxCapacityBytes.value;
  const totalSlots = params.totalSlots.value;
  const availSlots = params.availableSlots.value;

  if (isLikelySoldered === true && (availSlots === null || availSlots === 0)) {
    limitations.push(
      'Detected memory form factor ("Row of Chips") indicates onboard/soldered memory with no free upgradeable DIMM slots.',
    );
    return {
      upgradePossible: 'no',
      confidence: 'high',
      installedBytes: params.installedBytes,
      maxSupportedBytes: params.maxCapacityBytes,
      totalSlots: params.totalSlots,
      occupiedSlots: params.occupiedSlots,
      availableSlots: params.availableSlots,
      detectedMemoryType,
      detectedFormFactor,
      isLikelySoldered: true,
      summary:
        'Memory appears to be soldered to the motherboard ("Row of Chips") with no available DIMM expansion slots, so RAM upgrades are not supported.',
      limitations,
      recommendations,
      evidence: params.evidence,
      inspectedAt: params.inspectedAt,
    };
  }

  if (totalSlots === null || availSlots === null) {
    limitations.push(
      'Exact physical slot count or free slot availability could not be verified from SMBIOS.',
    );
    return {
      upgradePossible: params.permissionRequired ? 'permission_required' : 'uncertain',
      confidence: 'low',
      installedBytes: params.installedBytes,
      maxSupportedBytes: params.maxCapacityBytes,
      totalSlots: params.totalSlots,
      occupiedSlots: params.occupiedSlots,
      availableSlots: params.availableSlots,
      detectedMemoryType,
      detectedFormFactor,
      isLikelySoldered,
      summary: params.permissionRequired
        ? 'RAM upgradeability cannot be confirmed because SMBIOS slot and board-limit data requires elevated permissions.'
        : 'RAM upgradeability is uncertain because physical slot layout could not be verified.',
      limitations,
      recommendations,
      evidence: params.evidence,
      inspectedAt: params.inspectedAt,
    };
  }

  // Note: Never assume maxCap / totalSlots automatically equals compatible per-DIMM module capacity.
  if (maxCap !== null && installed !== null && installed >= maxCap && availSlots === 0) {
    limitations.push(
      'Reported SMBIOS maximum memory array capacity is already reached or exceeded, and zero empty slots remain.',
    );
    return {
      upgradePossible: 'no',
      confidence: 'medium',
      installedBytes: params.installedBytes,
      maxSupportedBytes: params.maxCapacityBytes,
      totalSlots: params.totalSlots,
      occupiedSlots: params.occupiedSlots,
      availableSlots: params.availableSlots,
      detectedMemoryType,
      detectedFormFactor,
      isLikelySoldered,
      summary:
        'All detected memory slots are populated and installed memory already meets the SMBIOS-reported board maximum.',
      limitations,
      recommendations,
      evidence: params.evidence,
      inspectedAt: params.inspectedAt,
    };
  }

  if (availSlots > 0) {
    limitations.push(
      'SMBIOS Maximum Capacity reflects controller/firmware descriptors and does not guarantee OEM BIOS support for every higher-density DIMM module; verify vendor QVL.',
    );
    if (firstType && firstFormFactor) {
      recommendations.push(
        `Match ${firstType} ${firstFormFactor} specifications and confirm per-slot module limits with the laptop manufacturer datasheet before purchasing.`,
      );
    }
    return {
      upgradePossible: 'yes',
      confidence: maxCap !== null ? 'high' : 'medium',
      installedBytes: params.installedBytes,
      maxSupportedBytes: params.maxCapacityBytes,
      totalSlots: params.totalSlots,
      occupiedSlots: params.occupiedSlots,
      availableSlots: params.availableSlots,
      detectedMemoryType,
      detectedFormFactor,
      isLikelySoldered: false,
      summary: `${availSlots} of ${totalSlots} memory slot(s) appear available for expansion.`,
      limitations,
      recommendations,
      evidence: params.evidence,
      inspectedAt: params.inspectedAt,
    };
  }

  // availSlots === 0, might be replaceable if SODIMM
  if (firstFormFactor && /sodimm|dimm/i.test(firstFormFactor)) {
    if (maxCap !== null && installed !== null && installed < maxCap) {
      limitations.push(
        'All slots are currently occupied, so upgrading requires replacing existing modules. SMBIOS maximum capacity alone does not confirm per-slot density limits.',
      );
      recommendations.push(
        `Confirm OEM per-slot ${firstType ?? ''} ${firstFormFactor} capacity limits before replacing existing modules.`.trim(),
      );
      return {
        upgradePossible: 'yes',
        confidence: 'medium',
        installedBytes: params.installedBytes,
        maxSupportedBytes: params.maxCapacityBytes,
        totalSlots: params.totalSlots,
        occupiedSlots: params.occupiedSlots,
        availableSlots: params.availableSlots,
        detectedMemoryType,
        detectedFormFactor,
        isLikelySoldered: false,
        summary: `All ${totalSlots} ${firstFormFactor} slot(s) are occupied, but installed memory is below the SMBIOS-reported array maximum; upgrading requires replacing existing modules.`,
        limitations,
        recommendations,
        evidence: params.evidence,
        inspectedAt: params.inspectedAt,
      };
    }
  }

  limitations.push(
    'All slots are occupied and firmware maximum capacity either matches installed RAM or is unavailable; replacement compatibility cannot be confirmed from hardware tables alone.',
  );
  return {
    upgradePossible: 'uncertain',
    confidence: 'low',
    installedBytes: params.installedBytes,
    maxSupportedBytes: params.maxCapacityBytes,
    totalSlots: params.totalSlots,
    occupiedSlots: params.occupiedSlots,
    availableSlots: params.availableSlots,
    detectedMemoryType,
    detectedFormFactor,
    isLikelySoldered,
    summary:
      'Upgrade compatibility cannot be confirmed because all detected slots are occupied and firmware limits are inconclusive.',
    limitations,
    recommendations,
    evidence: params.evidence,
    inspectedAt: params.inspectedAt,
  };
}

export function buildUnavailableTrackedNumber(
  state: DataState,
  source: string,
  reason?: string,
): TrackedValue<number> {
  return { value: null, state, source, reason };
}
