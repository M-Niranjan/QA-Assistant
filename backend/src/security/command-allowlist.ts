export type ApprovedCommandId =
  | 'lscpu_json'
  | 'free_bytes'
  | 'lsblk_json'
  | 'lspci_nn'
  | 'dmidecode_memory'
  | 'dmidecode_baseboard'
  | 'dmidecode_system'
  | 'uname_all'
  | 'lsusb'
  | 'sensors_json'
  | 'smartctl_scan';

export interface ApprovedCommandSpec {
  id: ApprovedCommandId;
  binary: string;
  candidatePaths: readonly string[];
  args: readonly string[];
  description: string;
  requiresRootPossibly: boolean;
}

export const APPROVED_COMMANDS: Readonly<Record<ApprovedCommandId, ApprovedCommandSpec>> = {
  lscpu_json: {
    id: 'lscpu_json',
    binary: 'lscpu',
    candidatePaths: ['/usr/bin/lscpu', '/bin/lscpu'],
    args: ['-J'],
    description: 'Read CPU architecture, cores, threads, caches, and frequency metadata as JSON',
    requiresRootPossibly: false,
  },
  free_bytes: {
    id: 'free_bytes',
    binary: 'free',
    candidatePaths: ['/usr/bin/free', '/bin/free'],
    args: ['-b'],
    description: 'Read physical and swap memory usage in bytes',
    requiresRootPossibly: false,
  },
  lsblk_json: {
    id: 'lsblk_json',
    binary: 'lsblk',
    candidatePaths: ['/usr/bin/lsblk', '/bin/lsblk'],
    args: [
      '-J',
      '-b',
      '-o',
      'NAME,KNAME,TYPE,SIZE,MODEL,VENDOR,TRAN,ROTA,MOUNTPOINT,FSTYPE,FSAVAIL,FSUSED,FSUSE%',
    ],
    description: 'Read block storage devices, transport, rotational flag, and partitions as JSON',
    requiresRootPossibly: false,
  },
  lspci_nn: {
    id: 'lspci_nn',
    binary: 'lspci',
    candidatePaths: ['/usr/bin/lspci', '/bin/lspci', '/usr/sbin/lspci'],
    args: ['-nn', '-k'],
    description: 'List PCI devices including GPUs and active kernel drivers',
    requiresRootPossibly: false,
  },
  dmidecode_memory: {
    id: 'dmidecode_memory',
    binary: 'dmidecode',
    candidatePaths: ['/usr/sbin/dmidecode', '/sbin/dmidecode', '/usr/bin/dmidecode'],
    args: ['-t', 'memory'],
    description: 'Inspect SMBIOS/DMI physical memory arrays and DIMM slot population',
    requiresRootPossibly: true,
  },
  dmidecode_baseboard: {
    id: 'dmidecode_baseboard',
    binary: 'dmidecode',
    candidatePaths: ['/usr/sbin/dmidecode', '/sbin/dmidecode', '/usr/bin/dmidecode'],
    args: ['-t', 'baseboard'],
    description: 'Inspect SMBIOS/DMI motherboard manufacturer, model, and version',
    requiresRootPossibly: true,
  },
  dmidecode_system: {
    id: 'dmidecode_system',
    binary: 'dmidecode',
    candidatePaths: ['/usr/sbin/dmidecode', '/sbin/dmidecode', '/usr/bin/dmidecode'],
    args: ['-t', 'system'],
    description: 'Inspect SMBIOS/DMI system vendor and product model',
    requiresRootPossibly: true,
  },
  uname_all: {
    id: 'uname_all',
    binary: 'uname',
    candidatePaths: ['/usr/bin/uname', '/bin/uname'],
    args: ['-s', '-r', '-v', '-m'],
    description: 'Read kernel name, release, version, and machine architecture',
    requiresRootPossibly: false,
  },
  lsusb: {
    id: 'lsusb',
    binary: 'lsusb',
    candidatePaths: ['/usr/bin/lsusb', '/bin/lsusb'],
    args: [],
    description: 'List connected USB devices',
    requiresRootPossibly: false,
  },
  sensors_json: {
    id: 'sensors_json',
    binary: 'sensors',
    candidatePaths: ['/usr/bin/sensors', '/bin/sensors'],
    args: ['-j'],
    description: 'Read lm-sensors temperature and hardware monitor telemetry as JSON',
    requiresRootPossibly: false,
  },
  smartctl_scan: {
    id: 'smartctl_scan',
    binary: 'smartctl',
    candidatePaths: ['/usr/sbin/smartctl', '/sbin/smartctl', '/usr/bin/smartctl'],
    args: ['--scan-open', '--json'],
    description: 'Scan supported storage devices for SMART health metadata',
    requiresRootPossibly: true,
  },
};

export const APPROVED_PROC_FILES = new Set<string>([
  '/proc/meminfo',
  '/proc/cpuinfo',
  '/proc/uptime',
  '/proc/loadavg',
]);

export const APPROVED_SYSFS_PREFIXES: readonly string[] = [
  '/sys/class/power_supply/',
  '/sys/class/thermal/',
  '/sys/class/hwmon/',
  '/sys/devices/virtual/dmi/id/',
  '/sys/block/',
];

export const SENSITIVE_SYSFS_BASENAMES = new Set<string>([
  'serial_number',
  'board_serial',
  'product_serial',
  'product_uuid',
  'chassis_serial',
  'device_uuid',
]);
