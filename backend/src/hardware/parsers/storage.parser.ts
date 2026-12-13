import { StorageDevice, StoragePartition } from '../../common/types/hardware.types';

interface LsblkNode {
  name?: string;
  kname?: string;
  type?: string;
  size?: number | string | null;
  model?: string | null;
  vendor?: string | null;
  tran?: string | null;
  rota?: boolean | number | string | null;
  mountpoint?: string | null;
  fstype?: string | null;
  fsavail?: number | string | null;
  fsused?: number | string | null;
  'fsuse%'?: string | null;
  children?: LsblkNode[];
}

function toNum(val: number | string | null | undefined): number | null {
  if (val === null || val === undefined || val === '') return null;
  const n = typeof val === 'number' ? val : Number(String(val).replace(/%$/, ''));
  return Number.isFinite(n) ? n : null;
}

function toBoolRota(val: boolean | number | string | null | undefined): boolean | null {
  if (val === true || val === 1 || val === '1' || val === 'true') return true;
  if (val === false || val === 0 || val === '0' || val === 'false') return false;
  return null;
}

function collectPartitions(nodes: LsblkNode[] | undefined, out: StoragePartition[]): void {
  if (!Array.isArray(nodes)) return;
  for (const node of nodes) {
    if (node.type === 'part' || node.type === 'lvm' || node.type === 'crypt') {
      out.push({
        name: node.name ?? node.kname ?? 'unknown',
        mountPoint: node.mountpoint ?? null,
        fsType: node.fstype ?? null,
        sizeBytes: toNum(node.size),
        usedBytes: toNum(node.fsused),
        availableBytes: toNum(node.fsavail),
        usePercent: toNum(node['fsuse%']),
      });
    }
    if (Array.isArray(node.children)) {
      collectPartitions(node.children, out);
    }
  }
}

export function parseLsblkJson(stdout: string): StorageDevice[] {
  if (!stdout.trim()) return [];
  try {
    const parsed = JSON.parse(stdout) as { blockdevices?: LsblkNode[] };
    if (!Array.isArray(parsed.blockdevices)) return [];

    const devices: StorageDevice[] = [];
    for (const dev of parsed.blockdevices) {
      if (dev.type !== 'disk') continue;
      const name = dev.name ?? dev.kname ?? 'disk';
      if (/^(loop|ram|zram)/i.test(name)) continue;

      const tran = (dev.tran ?? '').toLowerCase();
      const isNvme = tran === 'nvme' || name.startsWith('nvme');
      const isRotational = toBoolRota(dev.rota);

      let interfaceType: StorageDevice['interfaceType'] = 'Unknown';
      if (isNvme) interfaceType = 'NVMe';
      else if (tran === 'sata' || tran === 'ata') interfaceType = 'SATA';
      else if (tran === 'usb') interfaceType = 'USB';
      else if (tran === 'mmc' || name.startsWith('mmcblk')) interfaceType = 'MMC';
      else if (name.startsWith('vd')) interfaceType = 'VirtIO';

      let mediaType: StorageDevice['mediaType'] = 'Unknown';
      if (isNvme) mediaType = 'NVMe';
      else if (isRotational === false) mediaType = 'SSD';
      else if (isRotational === true) mediaType = 'HDD';

      const partitions: StoragePartition[] = [];
      collectPartitions(dev.children, partitions);

      devices.push({
        name,
        devicePath: `/dev/${name}`,
        model: dev.model?.trim() || null,
        vendor: dev.vendor?.trim() || null,
        mediaType,
        interfaceType,
        isNvme,
        isRotational,
        sizeBytes: toNum(dev.size),
        partitions,
        state: 'verified',
      });
    }
    return devices;
  } catch {
    return [];
  }
}
