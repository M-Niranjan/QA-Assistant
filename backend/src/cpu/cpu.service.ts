import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as os from 'os';
import * as si from 'systeminformation';
import {
  CpuInfo,
  CpuUsage,
  InspectionEvidence,
  TrackedValue,
} from '../common/types/hardware.types';
import { SafeExecutorService } from '../security/safe-executor.service';
import { HardwareCacheService } from '../hardware/hardware-cache.service';
import { parseLscpuJson } from '../hardware/parsers/cpu.parser';

function tracked<T>(
  value: T | null,
  source: string,
  reason?: string,
): TrackedValue<T> {
  return {
    value,
    state: value !== null && value !== '' ? 'verified' : 'unavailable',
    source,
    ...(reason ? { reason } : {}),
  };
}

@Injectable()
export class CpuService {
  constructor(
    private readonly safeExecutor: SafeExecutorService,
    private readonly cache: HardwareCacheService,
    private readonly configService: ConfigService,
  ) {}

  async getCpuInfo(): Promise<CpuInfo> {
    const ttl = this.configService.get<number>('hardwareCacheTtlMs') ?? 30000;
    return this.cache.getOrCompute('cpu:info', ttl, async () => {
      const inspectedAt = new Date().toISOString();
      const evidence: InspectionEvidence[] = [];

      const [siCpu, lscpuRes] = await Promise.all([
        si.cpu().catch(() => null),
        this.safeExecutor.executeApprovedCommand('lscpu_json'),
      ]);

      const parsedLscpu = lscpuRes.status === 'ok' ? parseLscpuJson(lscpuRes.stdout) : null;

      if (lscpuRes.status === 'ok') {
        evidence.push({
          source: 'lscpu -J',
          command: lscpuRes.commandDisplay,
          state: 'verified',
          collectedAt: inspectedAt,
        });
      } else if (lscpuRes.status !== 'unsupported') {
        evidence.push({
          source: 'lscpu -J',
          command: lscpuRes.commandDisplay,
          state: lscpuRes.status === 'permission_required' ? 'permission_required' : 'unavailable',
          collectedAt: inspectedAt,
          note: lscpuRes.errorMessage,
        });
      }

      if (siCpu) {
        evidence.push({
          source: 'systeminformation.cpu()',
          state: 'verified',
          collectedAt: inspectedAt,
        });
      }

      const lscpuSrc = parsedLscpu ? 'lscpu -J' : 'systeminformation.cpu()';
      const brand = parsedLscpu?.modelName || siCpu?.brand || null;
      const manufacturer = parsedLscpu?.vendorId || siCpu?.manufacturer || siCpu?.vendor || null;
      const architecture = parsedLscpu?.architecture || os.arch() || null;
      const physicalCores = parsedLscpu?.physicalCores ?? siCpu?.physicalCores ?? null;
      const logicalThreads = parsedLscpu?.logicalThreads ?? siCpu?.cores ?? null;

      const baseSpeedGhz =
        siCpu?.speed && siCpu.speed > 0
          ? Number(siCpu.speed.toFixed(2))
          : parsedLscpu?.currentMhz
            ? Number((parsedLscpu.currentMhz / 1000).toFixed(2))
            : null;

      const maxSpeedGhz =
        parsedLscpu?.maxMhz
          ? Number((parsedLscpu.maxMhz / 1000).toFixed(2))
          : siCpu?.speedMax && siCpu.speedMax > 0
            ? Number(siCpu.speedMax.toFixed(2))
            : null;

      const minSpeedGhz =
        parsedLscpu?.minMhz
          ? Number((parsedLscpu.minMhz / 1000).toFixed(2))
          : siCpu?.speedMin && siCpu.speedMin > 0
            ? Number(siCpu.speedMin.toFixed(2))
            : null;

      const cache = siCpu?.cache;
      const l1d = parsedLscpu?.l1dKb ?? (cache?.l1d ? Math.round(cache.l1d / 1024) : null);
      const l1i = parsedLscpu?.l1iKb ?? (cache?.l1i ? Math.round(cache.l1i / 1024) : null);
      const l2 = parsedLscpu?.l2Kb ?? (cache?.l2 ? Math.round(cache.l2 / 1024) : null);
      const l3 = parsedLscpu?.l3Kb ?? (cache?.l3 ? Math.round(cache.l3 / 1024) : null);

      return {
        manufacturer: tracked(manufacturer, manufacturer ? lscpuSrc : 'unavailable'),
        brand: tracked(brand, brand ? lscpuSrc : 'unavailable'),
        architecture: tracked(architecture, parsedLscpu?.architecture ? 'lscpu -J' : 'os.arch()'),
        physicalCores: tracked(physicalCores, parsedLscpu?.physicalCores ? 'lscpu -J' : 'systeminformation'),
        logicalThreads: tracked(logicalThreads, parsedLscpu?.logicalThreads ? 'lscpu -J' : 'systeminformation'),
        baseSpeedGhz: tracked(baseSpeedGhz, 'systeminformation / lscpu'),
        maxSpeedGhz: tracked(maxSpeedGhz, 'lscpu / systeminformation'),
        minSpeedGhz: tracked(minSpeedGhz, 'lscpu / systeminformation'),
        l1dCacheKb: tracked(l1d, 'lscpu / systeminformation'),
        l1iCacheKb: tracked(l1i, 'lscpu / systeminformation'),
        l2CacheKb: tracked(l2, 'lscpu / systeminformation'),
        l3CacheKb: tracked(l3, 'lscpu / systeminformation'),
        virtualization: tracked(
          parsedLscpu?.virtualization ?? (siCpu?.virtualization ? 'Supported' : null),
          'lscpu / systeminformation',
        ),
        flags: parsedLscpu?.flags?.slice(0, 32) ?? [],
        evidence,
        inspectedAt,
      };
    });
  }

  async getCpuUsage(): Promise<CpuUsage> {
    return this.cache.getOrCompute('cpu:usage', 2000, async () => {
      const inspectedAt = new Date().toISOString();
      const evidence: InspectionEvidence[] = [];

      const [load, speed, loadAvgRes] = await Promise.all([
        si.currentLoad().catch(() => null),
        si.cpuCurrentSpeed().catch(() => null),
        this.safeExecutor.readApprovedSystemFile('/proc/loadavg'),
      ]);

      if (load) {
        evidence.push({
          source: 'systeminformation.currentLoad()',
          state: 'verified',
          collectedAt: inspectedAt,
        });
      }

      let load1m: number | null = null;
      let load5m: number | null = null;
      let load15m: number | null = null;

      if (loadAvgRes.status === 'ok') {
        const parts = loadAvgRes.content.trim().split(/\s+/);
        if (parts.length >= 3) {
          load1m = Number(parts[0]) || 0;
          load5m = Number(parts[1]) || 0;
          load15m = Number(parts[2]) || 0;
          evidence.push({
            source: '/proc/loadavg',
            state: 'verified',
            collectedAt: inspectedAt,
          });
        }
      } else if (process.platform === 'linux') {
        const [a1, a5, a15] = os.loadavg();
        load1m = Number(a1.toFixed(2));
        load5m = Number(a5.toFixed(2));
        load15m = Number(a15.toFixed(2));
      }

      const currentLoad = load ? Number(load.currentLoad.toFixed(1)) : null;
      const userLoad = load ? Number(load.currentLoadUser.toFixed(1)) : null;
      const sysLoad = load ? Number(load.currentLoadSystem.toFixed(1)) : null;
      const idleLoad = load ? Number(load.currentLoadIdle.toFixed(1)) : null;
      const currentSpeed = speed?.avg ? Number(speed.avg.toFixed(2)) : null;

      return {
        currentLoadPercent: tracked(currentLoad, 'systeminformation.currentLoad()'),
        userLoadPercent: tracked(userLoad, 'systeminformation.currentLoad()'),
        systemLoadPercent: tracked(sysLoad, 'systeminformation.currentLoad()'),
        idlePercent: tracked(idleLoad, 'systeminformation.currentLoad()'),
        currentSpeedGhz: tracked(currentSpeed, 'systeminformation.cpuCurrentSpeed()'),
        loadAverage1m: tracked(
          load1m,
          load1m !== null ? '/proc/loadavg' : 'unavailable',
          load1m === null ? 'POSIX load average is unavailable on this platform.' : undefined,
        ),
        loadAverage5m: tracked(load5m, load5m !== null ? '/proc/loadavg' : 'unavailable'),
        loadAverage15m: tracked(load15m, load15m !== null ? '/proc/loadavg' : 'unavailable'),
        perCore: (load?.cpus ?? []).map((cpu, idx) => ({
          core: idx,
          loadPercent: Number(cpu.load.toFixed(1)),
        })),
        evidence,
        inspectedAt,
      };
    });
  }
}
