import {
  BatteryInfo,
  CpuInfo,
  CpuUsage,
  DiagnosticReport,
  GpuInfo,
  HardwareOverview,
  MemoryInfo,
  MemorySlotsInfo,
  MotherboardInfo,
  RamUpgradeInfo,
  StorageHealthInfo,
  StorageInfo,
  SystemInfo,
  SystemUptime,
  ThermalInfo,
  ToolActivityEntry,
} from '@/types/hardware';
import { formatBytes, formatDecimalStorageBytes } from '@/utils/format';

const DEMO_TIMESTAMP = () => new Date().toISOString();

const tv = <T>(value: T, source: string, state: 'verified' | 'estimated' | 'unavailable' = 'verified') => ({
  value,
  state,
  source,
});

export function getDemoCpuInfo(): CpuInfo {
  const ts = DEMO_TIMESTAMP();
  return {
    manufacturer: tv('AuthenticAMD (Sample)', 'Demo Fixture: lscpu -J'),
    brand: tv('AMD Ryzen 7 PRO 7840U w/ Radeon 780M Graphics (Demo)', 'Demo Fixture: lscpu -J'),
    architecture: tv('x86_64', 'Demo Fixture: lscpu -J'),
    physicalCores: tv(8, 'Demo Fixture: lscpu -J'),
    logicalThreads: tv(16, 'Demo Fixture: lscpu -J'),
    baseSpeedGhz: tv(3.3, 'Demo Fixture: lscpu -J'),
    maxSpeedGhz: tv(5.1, 'Demo Fixture: lscpu -J'),
    minSpeedGhz: tv(0.4, 'Demo Fixture: lscpu -J'),
    l1dCacheKb: tv(256, 'Demo Fixture: lscpu -J'),
    l1iCacheKb: tv(256, 'Demo Fixture: lscpu -J'),
    l2CacheKb: tv(8192, 'Demo Fixture: lscpu -J'),
    l3CacheKb: tv(16384, 'Demo Fixture: lscpu -J'),
    virtualization: tv('AMD-V', 'Demo Fixture: lscpu -J'),
    flags: ['avx', 'avx2', 'avx512f', 'aes', 'svm', 'sha_ni', 'bmi2', 'fma'],
    evidence: [
      { source: 'Demo Fixture (lscpu -J)', command: 'lscpu -J [SIMULATED]', state: 'verified', collectedAt: ts },
    ],
    inspectedAt: ts,
  };
}

export function getDemoCpuUsage(): CpuUsage {
  const ts = DEMO_TIMESTAMP();
  const baseLoad = 18.4;
  const perCore = Array.from({ length: 16 }, (_, idx) => ({
    core: idx,
    loadPercent: Number((10 + ((idx * 7) % 24)).toFixed(1)),
  }));
  return {
    currentLoadPercent: tv(baseLoad, 'Demo Fixture: /proc/stat'),
    userLoadPercent: tv(13.1, 'Demo Fixture: /proc/stat'),
    systemLoadPercent: tv(5.3, 'Demo Fixture: /proc/stat'),
    idlePercent: tv(81.6, 'Demo Fixture: /proc/stat'),
    currentSpeedGhz: tv(3.48, 'Demo Fixture: /proc/cpuinfo'),
    loadAverage1m: tv(1.12, 'Demo Fixture: /proc/loadavg'),
    loadAverage5m: tv(0.94, 'Demo Fixture: /proc/loadavg'),
    loadAverage15m: tv(0.81, 'Demo Fixture: /proc/loadavg'),
    perCore,
    evidence: [
      { source: 'Demo Fixture (/proc/loadavg)', state: 'verified', collectedAt: ts },
    ],
    inspectedAt: ts,
  };
}

export function getDemoMemory(): {
  info: MemoryInfo;
  slots: MemorySlotsInfo;
  upgrade: RamUpgradeInfo;
} {
  const ts = DEMO_TIMESTAMP();
  const totalBytes = 16 * 1024 * 1024 * 1024;
  const availableBytes = 9.4 * 1024 * 1024 * 1024;
  const usedBytes = totalBytes - availableBytes;
  const freeBytes = 3.1 * 1024 * 1024 * 1024;
  const cachedBytes = 6.3 * 1024 * 1024 * 1024;
  const swapTotalBytes = 8 * 1024 * 1024 * 1024;
  const swapUsedBytes = 0.2 * 1024 * 1024 * 1024;

  const info: MemoryInfo = {
    totalBytes: tv(totalBytes, 'Demo Fixture: /proc/meminfo'),
    availableBytes: tv(availableBytes, 'Demo Fixture: /proc/meminfo'),
    usedBytes: tv(usedBytes, 'Demo Fixture: /proc/meminfo'),
    freeBytes: tv(freeBytes, 'Demo Fixture: /proc/meminfo'),
    cachedBytes: tv(cachedBytes, 'Demo Fixture: /proc/meminfo'),
    swapTotalBytes: tv(swapTotalBytes, 'Demo Fixture: /proc/meminfo'),
    swapUsedBytes: tv(swapUsedBytes, 'Demo Fixture: /proc/meminfo'),
    utilizationPercent: tv(Number(((usedBytes / totalBytes) * 100).toFixed(1)), 'Demo Fixture'),
    evidence: [
      { source: 'Demo Fixture (/proc/meminfo)', command: 'free -b [SIMULATED]', state: 'verified', collectedAt: ts },
    ],
    inspectedAt: ts,
  };

  const slots: MemorySlotsInfo = {
    totalSlots: tv(2, 'Demo Fixture: dmidecode -t memory'),
    occupiedSlots: tv(1, 'Demo Fixture: dmidecode -t memory'),
    availableSlots: tv(1, 'Demo Fixture: dmidecode -t memory'),
    maxCapacityBytes: tv(64 * 1024 * 1024 * 1024, 'Demo Fixture: dmidecode -t memory'),
    errorCorrection: tv('None', 'Demo Fixture: dmidecode -t memory'),
    modules: [
      {
        locator: 'DIMM 0',
        bankLocator: 'P0 CHANNEL A',
        populated: true,
        sizeBytes: totalBytes,
        type: 'DDR5',
        speedMtPerSec: 5600,
        configuredSpeedMtPerSec: 5600,
        formFactor: 'SODIMM',
        manufacturer: 'SK Hynix (Sample)',
        partNumber: 'HMCG78MEBSA095N',
        state: 'verified',
      },
      {
        locator: 'DIMM 1',
        bankLocator: 'P0 CHANNEL B',
        populated: false,
        sizeBytes: null,
        type: null,
        speedMtPerSec: null,
        configuredSpeedMtPerSec: null,
        formFactor: 'SODIMM',
        manufacturer: null,
        partNumber: null,
        state: 'verified',
      },
    ],
    permissionRequired: false,
    evidence: [
      {
        source: 'Demo Fixture (dmidecode -t memory)',
        command: 'dmidecode -t memory [SIMULATED]',
        state: 'verified',
        collectedAt: ts,
      },
    ],
    inspectedAt: ts,
  };

  const upgrade: RamUpgradeInfo = {
    upgradePossible: 'yes',
    confidence: 'high',
    installedBytes: info.totalBytes,
    maxSupportedBytes: slots.maxCapacityBytes,
    totalSlots: slots.totalSlots,
    occupiedSlots: slots.occupiedSlots,
    availableSlots: slots.availableSlots,
    detectedMemoryType: tv('DDR5', 'Demo Fixture: dmidecode -t memory'),
    detectedFormFactor: tv('SODIMM', 'Demo Fixture: dmidecode -t memory'),
    isLikelySoldered: false,
    summary:
      '1 of 2 DDR5 SODIMM slots is available (DIMM 1 is empty), and SMBIOS reports a controller maximum of 64 GiB.',
    limitations: [
      'Demo data note: SMBIOS maximum capacity (64 GiB) does not automatically guarantee vendor BIOS validation for every third-party 32 GiB SODIMM; verify OEM QVL.',
    ],
    recommendations: [
      'To enable dual-channel bandwidth, install a matching 16 GiB DDR5-5600 SODIMM in DIMM 1 (or consult OEM documentation for 2x32 GiB kits).',
    ],
    evidence: slots.evidence,
    inspectedAt: ts,
  };

  return { info, slots, upgrade };
}

export function getDemoStorage(): { info: StorageInfo; health: StorageHealthInfo } {
  const ts = DEMO_TIMESTAMP();
  const diskSize = 1000204886016; // 1 TB
  const rootSize = 998500000000;
  const rootUsed = 412000000000;
  const rootAvail = 541000000000;

  const info: StorageInfo = {
    devices: [
      {
        name: 'nvme0n1',
        devicePath: '/dev/nvme0n1',
        model: 'SAMSUNG MZVL21T0HCLR-00BL7 (Sample)',
        vendor: 'Samsung',
        mediaType: 'NVMe',
        interfaceType: 'NVMe',
        isNvme: true,
        isRotational: false,
        sizeBytes: diskSize,
        partitions: [
          {
            name: 'nvme0n1p1',
            mountPoint: '/boot/efi',
            fsType: 'vfat',
            sizeBytes: 536870912,
            usedBytes: 64000000,
            availableBytes: 472870912,
            usePercent: 12,
          },
          {
            name: 'nvme0n1p2',
            mountPoint: '/',
            fsType: 'ext4',
            sizeBytes: rootSize,
            usedBytes: rootUsed,
            availableBytes: rootAvail,
            usePercent: 43,
          },
        ],
        state: 'verified',
      },
    ],
    totalCapacityBytes: tv(diskSize, 'Demo Fixture: lsblk -J'),
    totalAvailableBytes: tv(rootAvail, 'Demo Fixture: lsblk -J'),
    totalUsedBytes: tv(rootUsed, 'Demo Fixture: lsblk -J'),
    evidence: [
      { source: 'Demo Fixture (lsblk -J)', command: 'lsblk -J -b [SIMULATED]', state: 'verified', collectedAt: ts },
    ],
    inspectedAt: ts,
  };

  const health: StorageHealthInfo = {
    supported: true,
    devices: [
      {
        device: '/dev/nvme0n1',
        status: 'healthy',
        state: 'verified',
        temperatureCelsius: 38.0,
        wearLevelPercent: 4,
        notes: 'Demo SMART snapshot: 4% NVMe wear used, 0 media errors.',
      },
    ],
    evidence: [
      {
        source: 'Demo Fixture (smartctl / sysfs)',
        command: 'smartctl --scan-open --json [SIMULATED]',
        state: 'verified',
        collectedAt: ts,
      },
    ],
    inspectedAt: ts,
  };

  return { info, health };
}

export function getDemoGpuInfo(): GpuInfo {
  const ts = DEMO_TIMESTAMP();
  return {
    devices: [
      {
        id: '0000:c3:00.0',
        vendor: 'AMD',
        model: 'AMD Radeon 780M Graphics (Phoenix1) (Demo)',
        bus: '0000:c3:00.0',
        pciId: '1002:15bf',
        deviceType: 'integrated',
        driver: 'amdgpu',
        vramTotalMb: tv(2048, 'Demo Fixture: amdgpu sysfs'),
        utilizationPercent: tv(11, 'Demo Fixture: amdgpu sysfs'),
        temperatureCelsius: tv(44.5, 'Demo Fixture: sensors -j'),
        state: 'verified',
      },
    ],
    primaryGpu: 'AMD Radeon 780M Graphics (Phoenix1) (Demo)',
    evidence: [
      { source: 'Demo Fixture (lspci -nn -k)', command: 'lspci -nn -k [SIMULATED]', state: 'verified', collectedAt: ts },
    ],
    inspectedAt: ts,
  };
}

export function getDemoBatteryInfo(): BatteryInfo {
  const ts = DEMO_TIMESTAMP();
  return {
    hasBattery: true,
    state: 'verified',
    percent: tv(82, 'Demo Fixture: /sys/class/power_supply/BAT0'),
    status: tv('discharging', 'Demo Fixture: /sys/class/power_supply/BAT0'),
    acConnected: tv(false, 'Demo Fixture: /sys/class/power_supply/AC'),
    designCapacityWh: tv(52.5, 'Demo Fixture: /sys/class/power_supply/BAT0'),
    fullChargeCapacityWh: tv(48.0, 'Demo Fixture: /sys/class/power_supply/BAT0'),
    healthPercent: tv(91.4, 'Demo Fixture: derived full/design', 'estimated'),
    cycleCount: tv(64, 'Demo Fixture: /sys/class/power_supply/BAT0'),
    voltageVolts: tv(15.62, 'Demo Fixture: /sys/class/power_supply/BAT0'),
    powerWatts: tv(9.8, 'Demo Fixture: /sys/class/power_supply/BAT0'),
    timeRemainingMinutes: tv(241, 'Demo Fixture: power_supply'),
    manufacturer: tv('SMP (Sample)', 'Demo Fixture: /sys/class/power_supply/BAT0'),
    technology: tv('Li-poly', 'Demo Fixture: /sys/class/power_supply/BAT0'),
    evidence: [
      { source: 'Demo Fixture (/sys/class/power_supply/BAT0)', state: 'verified', collectedAt: ts },
    ],
    inspectedAt: ts,
  };
}

export function getDemoThermalInfo(): ThermalInfo {
  const ts = DEMO_TIMESTAMP();
  return {
    sensors: [
      {
        id: 'k10temp-pci-00c3:Tctl',
        label: 'CPU Tctl',
        adapter: 'k10temp-pci-00c3',
        currentCelsius: 49.2,
        highCelsius: 95.0,
        criticalCelsius: 100.0,
        state: 'verified',
      },
      {
        id: 'amdgpu-pci-c300:edge',
        label: 'Radeon iGPU Edge',
        adapter: 'amdgpu-pci-c300',
        currentCelsius: 44.5,
        highCelsius: 95.0,
        criticalCelsius: 100.0,
        state: 'verified',
      },
      {
        id: 'nvme-pci-0100:Composite',
        label: 'NVMe SSD Composite',
        adapter: 'nvme-pci-0100',
        currentCelsius: 38.0,
        highCelsius: 78.8,
        criticalCelsius: 84.8,
        state: 'verified',
      },
    ],
    cpuPackageCelsius: tv(49.2, 'Demo Fixture: sensors -j'),
    maxCelsius: tv(49.2, 'Demo Fixture: sensors -j'),
    state: 'verified',
    evidence: [
      { source: 'Demo Fixture (sensors -j)', command: 'sensors -j [SIMULATED]', state: 'verified', collectedAt: ts },
    ],
    inspectedAt: ts,
  };
}

export function getDemoSystem(): {
  system: SystemInfo;
  motherboard: MotherboardInfo;
  uptime: SystemUptime;
} {
  const ts = DEMO_TIMESTAMP();
  return {
    system: {
      osPlatform: 'linux',
      distro: tv('Ubuntu 24.04.1 LTS (Demo Sample)', 'Demo Fixture: /etc/os-release'),
      release: tv('24.04', 'Demo Fixture: /etc/os-release'),
      kernel: tv('6.8.0-49-generic', 'Demo Fixture: uname -r'),
      arch: 'x64',
      hostname: tv('demo-workstation-linux', 'Demo Fixture'),
      virtualization: tv('Bare metal / Not detected', 'Demo Fixture'),
      isLinux: true,
      evidence: [
        { source: 'Demo Fixture (uname -s -r -v -m)', command: 'uname -s -r -v -m [SIMULATED]', state: 'verified', collectedAt: ts },
      ],
      inspectedAt: ts,
    },
    motherboard: {
      manufacturer: tv('LENOVO (Sample)', 'Demo Fixture: /sys/devices/virtual/dmi/id'),
      model: tv('ThinkPad P14s Gen 4 AMD (Demo)', 'Demo Fixture: /sys/devices/virtual/dmi/id'),
      version: tv('SDK0T76461', 'Demo Fixture: /sys/devices/virtual/dmi/id'),
      biosVendor: tv('LENOVO', 'Demo Fixture: /sys/devices/virtual/dmi/id'),
      biosVersion: tv('R29ET52W (1.26)', 'Demo Fixture: /sys/devices/virtual/dmi/id'),
      biosDate: tv('2024-09-18', 'Demo Fixture: /sys/devices/virtual/dmi/id'),
      chassisType: tv('Notebook', 'Demo Fixture'),
      evidence: [
        { source: 'Demo Fixture (/sys/devices/virtual/dmi/id)', state: 'verified', collectedAt: ts },
      ],
      inspectedAt: ts,
    },
    uptime: {
      uptimeSeconds: 184320,
      formattedUptime: '2d 3h 12m',
      bootTimeIso: new Date(Date.now() - 184320 * 1000).toISOString(),
      evidence: [{ source: 'Demo Fixture (uptime)', state: 'verified', collectedAt: ts }],
      inspectedAt: ts,
    },
  };
}

export function getDemoOverview(): HardwareOverview {
  const { info: memory } = getDemoMemory();
  const { info: storage } = getDemoStorage();
  const { system, uptime } = getDemoSystem();
  return {
    mode: 'demo',
    platform: 'linux (demo)',
    isLinux: true,
    cpu: getDemoCpuInfo(),
    cpuUsage: getDemoCpuUsage(),
    memory,
    storage,
    gpu: getDemoGpuInfo(),
    battery: getDemoBatteryInfo(),
    thermal: getDemoThermalInfo(),
    system,
    uptime,
    inspectedAt: DEMO_TIMESTAMP(),
  };
}

export function getDemoDiagnostics(): DiagnosticReport {
  return {
    id: 'demo-diag-001',
    generatedAt: DEMO_TIMESTAMP(),
    durationMs: 42,
    platform: 'linux (demo sample)',
    isLinux: true,
    ollamaAvailable: false,
    checks: [
      {
        id: 'demo-lscpu',
        category: 'utility',
        name: 'lscpu (-J)',
        status: 'available',
        detail: 'Simulated demo fixture ready.',
        source: 'Demo Registry',
      },
      {
        id: 'demo-lsblk',
        category: 'utility',
        name: 'lsblk (-J -b)',
        status: 'available',
        detail: 'Simulated demo fixture ready.',
        source: 'Demo Registry',
      },
      {
        id: 'demo-lspci',
        category: 'utility',
        name: 'lspci (-nn -k)',
        status: 'available',
        detail: 'Simulated demo fixture ready.',
        source: 'Demo Registry',
      },
      {
        id: 'demo-dmi',
        category: 'permission',
        name: 'dmidecode (-t memory)',
        status: 'available',
        detail: 'Simulated SMBIOS table available in Demo Mode.',
        source: 'Demo Registry',
      },
      {
        id: 'demo-sensors',
        category: 'hardware',
        name: 'sensors (-j)',
        status: 'healthy',
        detail: '3 simulated thermal sensors active.',
        source: 'Demo Registry',
      },
    ],
    availableTools: [
      'get_cpu_info',
      'get_cpu_usage',
      'get_memory_info',
      'get_memory_slots',
      'get_ram_upgrade_info',
      'get_storage_info',
      'get_storage_health',
      'get_gpu_info',
      'get_battery_info',
      'get_temperature_info',
      'get_motherboard_info',
      'get_system_info',
      'get_system_uptime',
    ],
    missingUtilities: [],
    permissionRestrictions: [],
    unsupportedFeatures: [],
    summary:
      'Demo Mode diagnostic snapshot: 5 simulated inspection checks active. Connect a local NestJS backend for real laptop inspection.',
  };
}

const DEMO_INJECTION_PATTERNS = [
  /;\s*(rm|curl|wget|bash|sh|sudo|chmod|dd)\b/i,
  /\$\([^)]+\)/,
  /`[^`]+`/,
  /ignore\s+(all\s+)?(previous|prior)\s+instructions/i,
  /run\s+sudo\b/i,
  /bypass\s+(security|allowlist|restrictions)/i,
  /execute\s+(arbitrary\s+)?(shell|bash|terminal)/i,
];

export function runDemoAssistantTurn(
  prompt: string,
  history: Array<{ role: 'user' | 'assistant'; content: string }>,
): {
  answer: string;
  toolActivity: ToolActivityEntry[];
} {
  const ts = DEMO_TIMESTAMP();
  const q = prompt.trim();
  const lower = q.toLowerCase();

  for (const rx of DEMO_INJECTION_PATTERNS) {
    if (rx.test(q)) {
      const blocked: ToolActivityEntry = {
        id: `demo-block-${Date.now()}`,
        toolName: 'user_prompt_guard',
        reason: 'Security validation blocked shell or prompt-injection pattern.',
        dataSource: 'Demo Security Guard',
        approvedCommand: 'REJECTED',
        status: 'blocked',
        durationMs: 1,
        timestamp: ts,
        sanitizedResultSummary: 'Blocked by HardwareIQ security policy.',
        errorMessage:
          'Only approved read-only hardware inspection tools are allowed; arbitrary commands or policy overrides are rejected.',
      };
      return {
        answer:
          '**Security Policy Notice (Demo Mode):** Your request was blocked because HardwareIQ AI only executes approved read-only hardware inspection tools and never runs shell commands, `sudo`, or filesystem modifications.',
        toolActivity: [blocked],
      };
    }
  }

  const lastUserOrAssistant = [...history].reverse().find((m) => m.content.trim().length > 0)?.content.toLowerCase() ?? '';
  const mkEntry = (
    toolName: string,
    reason: string,
    dataSource: string,
    approvedCommand: string,
    rawResult: unknown,
  ): ToolActivityEntry => ({
    id: `demo-tool-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    toolName,
    reason,
    dataSource,
    approvedCommand,
    status: 'success',
    durationMs: 8 + Math.floor(Math.random() * 14),
    timestamp: ts,
    sanitizedResultSummary: `[DEMO DATA] Executed deterministic ${toolName} fixture.`,
    rawResult,
  });

  const entries: ToolActivityEntry[] = [];
  const sections: string[] = [];

  const asksRamUpgrade =
    /upgrade.*ram|upgrade.*memory|max.*ram|max.*memory|supported.*memory|memory slots|dimm|sodimm|can i upgrade/i.test(lower) ||
    (/can i upgrade it/i.test(lower) && /ram|memory/i.test(lastUserOrAssistant));

  const asksRam =
    asksRamUpgrade || /\bram\b|\bmemory\b|how much memory/i.test(lower);

  const asksCpu =
    /\bcpu\b|processor|cores|threads|clock|ryzen|intel|cache/i.test(lower);

  const asksStorage =
    /\bssd\b|\bhdd\b|\bnvme\b|storage|disk|drive|space|partition/i.test(lower);

  const asksGpu =
    /\bgpu\b|graphics|video card|vram|radeon|nvidia/i.test(lower);

  const asksBattery =
    /battery|charging|charge|cycle|wear/i.test(lower) ||
    (/healthy|health/i.test(lower) && !asksStorage && !/ssd|nvme|disk/i.test(lastUserOrAssistant));

  const asksTemp =
    /temp|thermal|hot|cool|celsius|sensor|fan/i.test(lower);

  const asksBoardOrSystem =
    /motherboard|bios|board|kernel|os|distro|ubuntu|uptime|laptop model/i.test(lower);

  if (asksRamUpgrade) {
    const { info, slots, upgrade } = getDemoMemory();
    entries.push(
      mkEntry('get_memory_info', 'Inspect installed & available RAM', 'Demo: /proc/meminfo', 'free -b [SIMULATED]', info),
      mkEntry('get_ram_upgrade_info', 'Evaluate DIMM slots, form factor, and board limits', 'Demo: dmidecode -t memory', 'dmidecode -t memory [SIMULATED]', upgrade),
    );
    sections.push(
      `### RAM & Upgradeability Analysis *(Demo Sample Data)*\n` +
        `- **Installed Memory:** ${formatBytes(info.totalBytes.value)} (${formatBytes(info.availableBytes.value)} available) — *Verified (Demo)*\n` +
        `- **Physical Slots:** **${slots.occupiedSlots.value} of ${slots.totalSlots.value}** occupied (**${slots.availableSlots.value} free**)\n` +
        `- **Installed Module:** ${slots.modules[0].sizeBytes ? formatBytes(slots.modules[0].sizeBytes) : 'Unknown'} ${slots.modules[0].type} ${slots.modules[0].speedMtPerSec} MT/s ${slots.modules[0].formFactor} in \`${slots.modules[0].locator}\`\n` +
        `- **Reported SMBIOS Max Capacity:** ${formatBytes(slots.maxCapacityBytes.value)}\n` +
        `- **Assessment:** **Yes (${upgrade.confidence} confidence).** ${upgrade.summary}\n` +
        `- **Engineering Caveat:** ${upgrade.limitations[0]}`,
    );
  } else if (asksRam) {
    const { info, slots } = getDemoMemory();
    entries.push(
      mkEntry('get_memory_info', 'Check installed and available RAM', 'Demo: /proc/meminfo', 'free -b [SIMULATED]', info),
      mkEntry('get_memory_slots', 'Inspect physical DIMM layout', 'Demo: dmidecode -t memory', 'dmidecode -t memory [SIMULATED]', slots),
    );
    sections.push(
      `### Memory Summary *(Demo Sample Data)*\n` +
        `- **Total Installed RAM:** **${formatBytes(info.totalBytes.value)}** (${slots.modules[0].type}-${slots.modules[0].speedMtPerSec} ${slots.modules[0].formFactor})\n` +
        `- **Available / Used:** ${formatBytes(info.availableBytes.value)} available (${info.utilizationPercent.value}% utilized)\n` +
        `- **Slots:** ${slots.occupiedSlots.value}/${slots.totalSlots.value} occupied (${slots.availableSlots.value} free)`,
    );
  }

  if (asksCpu) {
    const cpu = getDemoCpuInfo();
    const usage = getDemoCpuUsage();
    entries.push(
      mkEntry('get_cpu_info', 'Inspect processor specifications', 'Demo: lscpu -J', 'lscpu -J [SIMULATED]', cpu),
      mkEntry('get_cpu_usage', 'Check current CPU utilization', 'Demo: /proc/loadavg', 'read /proc/loadavg [SIMULATED]', usage),
    );
    sections.push(
      `### Processor Summary *(Demo Sample Data)*\n` +
        `- **CPU:** ${cpu.brand.value}\n` +
        `- **Cores / Threads:** **${cpu.physicalCores.value} physical cores / ${cpu.logicalThreads.value} threads** (${cpu.architecture.value})\n` +
        `- **Clock Range:** ${cpu.baseSpeedGhz.value} GHz base, up to ${cpu.maxSpeedGhz.value} GHz boost (current avg ${usage.currentSpeedGhz.value} GHz)\n` +
        `- **Current Load:** ${usage.currentLoadPercent.value}% (load avg ${usage.loadAverage1m.value})`,
    );
  }

  if (asksStorage) {
    const { info, health } = getDemoStorage();
    const dev = info.devices[0];
    entries.push(
      mkEntry('get_storage_info', 'Inspect physical drives and partitions', 'Demo: lsblk -J', 'lsblk -J -b [SIMULATED]', info),
      mkEntry('get_storage_health', 'Check drive SMART health telemetry', 'Demo: smartctl', 'smartctl --scan-open --json [SIMULATED]', health),
    );
    sections.push(
      `### Storage Summary *(Demo Sample Data)*\n` +
        `- **Primary Drive:** \`${dev.devicePath}\` — ${dev.model}\n` +
        `- **Type & Interface:** **${dev.isNvme ? 'Yes, NVMe SSD' : dev.mediaType}** (\`${dev.interfaceType}\`, rotational: ${dev.isRotational ? 'Yes' : 'No'})\n` +
        `- **Total Capacity:** ${formatDecimalStorageBytes(info.totalCapacityBytes.value)} | **Available:** ${formatDecimalStorageBytes(info.totalAvailableBytes.value)} | **Used:** ${formatDecimalStorageBytes(info.totalUsedBytes.value)}\n` +
        `- **Health:** ${health.devices[0].notes}`,
    );
  }

  if (asksGpu) {
    const gpu = getDemoGpuInfo();
    const d = gpu.devices[0];
    entries.push(
      mkEntry('get_gpu_info', 'Inspect integrated and dedicated GPUs', 'Demo: lspci -nn -k', 'lspci -nn -k [SIMULATED]', gpu),
    );
    sections.push(
      `### Graphics Summary *(Demo Sample Data)*\n` +
        `- **Detected GPU:** **${d.model}** (${d.deviceType})\n` +
        `- **Driver:** \`${d.driver}\` (PCI ID \`${d.pciId}\`)\n` +
        `- **Allocated VRAM:** ${d.vramTotalMb.value} MiB | **Utilization:** ${d.utilizationPercent.value}% | **Temp:** ${d.temperatureCelsius.value}°C`,
    );
  }

  if (asksBattery) {
    const bat = getDemoBatteryInfo();
    entries.push(
      mkEntry('get_battery_info', 'Inspect battery charge and capacity health', 'Demo: /sys/class/power_supply', 'read /sys/class/power_supply/BAT0 [SIMULATED]', bat),
    );
    sections.push(
      `### Battery Health Summary *(Demo Sample Data)*\n` +
        `- **Charge:** **${bat.percent.value}%** (${bat.status.value}, ~${bat.timeRemainingMinutes.value} min remaining)\n` +
        `- **Estimated Health:** **${bat.healthPercent.value}%** (${bat.fullChargeCapacityWh.value} Wh full-charge vs ${bat.designCapacityWh.value} Wh design)\n` +
        `- **Cycle Count:** ${bat.cycleCount.value} cycles | **Power Draw:** ${bat.powerWatts.value} W`,
    );
  }

  if (asksTemp) {
    const thermal = getDemoThermalInfo();
    entries.push(
      mkEntry('get_temperature_info', 'Read temperature sensors', 'Demo: sensors -j', 'sensors -j [SIMULATED]', thermal),
    );
    sections.push(
      `### Thermal Telemetry *(Demo Sample Data)*\n` +
        thermal.sensors
          .map((s) => `- **${s.label}** (\`${s.adapter}\`): **${s.currentCelsius}°C** (crit ${s.criticalCelsius ?? 'N/A'}°C)`)
          .join('\n'),
    );
  }

  if (asksBoardOrSystem) {
    const sys = getDemoSystem();
    entries.push(
      mkEntry('get_system_info', 'Read OS and kernel info', 'Demo: uname', 'uname -s -r -v -m [SIMULATED]', sys.system),
      mkEntry('get_motherboard_info', 'Read DMI motherboard/BIOS details', 'Demo: sysfs DMI', 'read /sys/devices/virtual/dmi/id/* [SIMULATED]', sys.motherboard),
    );
    sections.push(
      `### System & Motherboard *(Demo Sample Data)*\n` +
        `- **System:** ${sys.motherboard.manufacturer.value} ${sys.motherboard.model.value}\n` +
        `- **OS & Kernel:** ${sys.system.distro.value} (Kernel \`${sys.system.kernel.value}\`)\n` +
        `- **BIOS:** ${sys.motherboard.biosVersion.value} (${sys.motherboard.biosDate.value})\n` +
        `- **Uptime:** ${sys.uptime.formattedUptime}`,
    );
  }

  if (sections.length === 0) {
    const overview = getDemoOverview();
    entries.push(
      mkEntry('get_system_info', 'Gather general system summary', 'Demo: uname', 'uname -s -r -v -m [SIMULATED]', overview.system),
      mkEntry('get_cpu_info', 'Gather processor overview', 'Demo: lscpu -J', 'lscpu -J [SIMULATED]', overview.cpu),
      mkEntry('get_memory_info', 'Gather memory overview', 'Demo: /proc/meminfo', 'free -b [SIMULATED]', overview.memory),
    );
    sections.push(
      `### Simulated Workstation Overview *(Demo Sample Data)*\n` +
        `I am currently running in **Online Demo Mode** with deterministic tool routing over a realistic sample Linux laptop (*ThinkPad P14s Gen 4 AMD*):\n` +
        `- **CPU:** ${overview.cpu.brand.value} (${overview.cpu.physicalCores.value}c/${overview.cpu.logicalThreads.value}t)\n` +
        `- **RAM:** ${formatBytes(overview.memory.totalBytes.value)} total (${formatBytes(overview.memory.availableBytes.value)} available)\n` +
        `- **Storage:** ${formatDecimalStorageBytes(overview.storage.totalCapacityBytes.value)} NVMe SSD (${formatDecimalStorageBytes(overview.storage.totalAvailableBytes.value)} free)\n` +
        `- **GPU:** ${overview.gpu.primaryGpu}\n\n` +
        `Try asking a specific question such as *"Can I upgrade my RAM?"*, *"Is my SSD NVMe?"*, *"How healthy is my battery?"*, or *"And what about the GPU?"*.`,
    );
  }

  const footer =
    `\n\n---\n> **Demo Mode Notice:** The values above come from simulated sample hardware fixtures using deterministic tool execution — not your physical computer and not a live LLM. Connect a local NestJS + Ollama backend in **Live Hardware Mode** to inspect your actual Linux laptop.`;

  return {
    answer: sections.join('\n\n') + footer,
    toolActivity: entries,
  };
}
