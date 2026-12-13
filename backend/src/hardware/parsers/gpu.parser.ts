import { GpuDevice } from '../../common/types/hardware.types';

export function parseLspciGpuOutput(stdout: string): GpuDevice[] {
  if (!stdout.trim()) return [];
  const blocks = stdout.split(/\n(?=[0-9a-f]{2,4}:[0-9a-f]{2}\.[0-9a-f]\s)/i);
  const gpus: GpuDevice[] = [];

  for (const block of blocks) {
    const lines = block.split(/\r?\n/);
    const header = lines[0] ?? '';
    const match = header.match(
      /^([0-9a-f:.]+)\s+(VGA compatible controller|3D controller|Display controller)\s+\[[0-9a-f]+\]:\s+(.+)$/i,
    );
    if (!match) continue;

    const bus = match[1];
    const rawDesc = match[3].trim();
    const pciMatch = rawDesc.match(/\[([0-9a-f]{4}:[0-9a-f]{4})\]/i);
    const pciId = pciMatch ? pciMatch[1].toLowerCase() : null;
    const cleanModel = rawDesc.replace(/\s*\[[0-9a-f]{4}:[0-9a-f]{4}\]/gi, '').replace(/\s*\(rev [^)]+\)/i, '').trim();

    let vendor = 'Unknown';
    let deviceType: GpuDevice['deviceType'] = 'unknown';

    if (/nvidia/i.test(cleanModel) || pciId?.startsWith('10de:')) {
      vendor = 'NVIDIA';
      deviceType = 'dedicated';
    } else if (/intel/i.test(cleanModel) || pciId?.startsWith('8086:')) {
      vendor = 'Intel';
      deviceType = /arc/i.test(cleanModel) ? 'dedicated' : 'integrated';
    } else if (/amd|ati|advanced micro devices/i.test(cleanModel) || pciId?.startsWith('1002:')) {
      vendor = 'AMD';
      deviceType = /radeon\s+rx|pro|navi/i.test(cleanModel) ? 'dedicated' : 'integrated';
    } else if (/vmware|virtio|red hat|qemu|bochs|virtualbox/i.test(cleanModel)) {
      vendor = 'Virtual';
      deviceType = 'virtual';
    }

    let driver: string | null = null;
    for (const line of lines.slice(1)) {
      const drvMatch = line.match(/Kernel driver in use:\s*(.+)$/i);
      if (drvMatch) {
        driver = drvMatch[1].trim();
        break;
      }
    }

    gpus.push({
      id: bus,
      vendor,
      model: cleanModel,
      bus,
      pciId,
      deviceType,
      driver,
      vramTotalMb: {
        value: null,
        state: 'unavailable',
        source: 'lspci',
        reason: 'lspci does not expose exact usable GPU VRAM without vendor-specific telemetry.',
      },
      utilizationPercent: {
        value: null,
        state: 'unsupported',
        source: 'lspci',
        reason: 'Live GPU utilization is not exposed through generic PCI enumeration.',
      },
      temperatureCelsius: {
        value: null,
        state: 'unavailable',
        source: 'lspci',
      },
      state: 'verified',
    });
  }

  return gpus;
}
