import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as si from 'systeminformation';
import {
  InspectionEvidence,
  MemoryInfo,
  MemorySlotModule,
  MemorySlotsInfo,
  RamUpgradeInfo,
  TrackedValue,
} from '../common/types/hardware.types';
import { SafeExecutorService } from '../security/safe-executor.service';
import { HardwareCacheService } from '../hardware/hardware-cache.service';
import {
  evaluateRamUpgrade,
  parseDmidecodeMemory,
  parseFreeBytes,
  parseProcMeminfo,
} from '../hardware/parsers/memory.parser';

@Injectable()
export class MemoryService {
  constructor(
    private readonly safeExecutor: SafeExecutorService,
    private readonly cache: HardwareCacheService,
    private readonly configService: ConfigService,
  ) {}

  async getMemoryInfo(): Promise<MemoryInfo> {
    return this.cache.getOrCompute('memory:info', 2000, async () => {
      const inspectedAt = new Date().toISOString();
      const evidence: InspectionEvidence[] = [];

      const [siMem, procRes, freeRes] = await Promise.all([
        si.mem().catch(() => null),
        this.safeExecutor.readApprovedSystemFile('/proc/meminfo'),
        this.safeExecutor.executeApprovedCommand('free_bytes'),
      ]);

      const procMem = procRes.status === 'ok' ? parseProcMeminfo(procRes.content) : null;
      const freeMem = freeRes.status === 'ok' ? parseFreeBytes(freeRes.stdout) : null;

      if (procRes.status === 'ok') {
        evidence.push({ source: '/proc/meminfo', state: 'verified', collectedAt: inspectedAt });
      }
      if (freeRes.status === 'ok') {
        evidence.push({
          source: 'free -b',
          command: freeRes.commandDisplay,
          state: 'verified',
          collectedAt: inspectedAt,
        });
      }
      if (siMem) {
        evidence.push({
          source: 'systeminformation.mem()',
          state: 'verified',
          collectedAt: inspectedAt,
        });
      }

      const totalBytes = procMem?.totalBytes ?? freeMem?.totalBytes ?? siMem?.total ?? null;
      const availableBytes =
        procMem?.availableBytes ?? freeMem?.availableBytes ?? siMem?.available ?? null;
      const freeBytes = procMem?.freeBytes ?? freeMem?.freeBytes ?? siMem?.free ?? null;
      const cachedBytes = procMem?.cachedBytes ?? siMem?.buffcache ?? null;
      const swapTotalBytes = procMem?.swapTotalBytes ?? freeMem?.swapTotalBytes ?? siMem?.swaptotal ?? null;
      const swapUsedBytes =
        freeMem?.swapUsedBytes ??
        (procMem?.swapTotalBytes !== null &&
        procMem?.swapTotalBytes !== undefined &&
        procMem?.swapFreeBytes !== null &&
        procMem?.swapFreeBytes !== undefined
          ? Math.max(0, procMem.swapTotalBytes - procMem.swapFreeBytes)
          : siMem?.swapused ?? null);

      const usedBytes =
        totalBytes !== null && availableBytes !== null
          ? Math.max(0, totalBytes - availableBytes)
          : freeMem?.usedBytes ?? siMem?.active ?? null;

      const utilizationPercent =
        totalBytes !== null && totalBytes > 0 && usedBytes !== null
          ? Number(((usedBytes / totalBytes) * 100).toFixed(1))
          : null;

      const src = procMem ? '/proc/meminfo' : freeMem ? 'free -b' : 'systeminformation.mem()';
      const mk = (val: number | null, customSrc?: string): TrackedValue<number> => ({
        value: val,
        state: val !== null ? 'verified' : 'unavailable',
        source: customSrc ?? src,
      });

      return {
        totalBytes: mk(totalBytes),
        availableBytes: mk(availableBytes),
        usedBytes: mk(usedBytes),
        freeBytes: mk(freeBytes),
        cachedBytes: mk(cachedBytes),
        swapTotalBytes: mk(swapTotalBytes),
        swapUsedBytes: mk(swapUsedBytes),
        utilizationPercent: mk(utilizationPercent, 'derived from verified memory totals'),
        evidence,
        inspectedAt,
      };
    });
  }

  async getMemorySlots(): Promise<MemorySlotsInfo> {
    const ttl = this.configService.get<number>('hardwareCacheTtlMs') ?? 30000;
    return this.cache.getOrCompute('memory:slots', ttl, async () => {
      const inspectedAt = new Date().toISOString();
      const evidence: InspectionEvidence[] = [];

      const [dmiRes, siLayout] = await Promise.all([
        this.safeExecutor.executeApprovedCommand('dmidecode_memory'),
        si.memLayout().catch(() => []),
      ]);

      const dmiParsed = dmiRes.status === 'ok' ? parseDmidecodeMemory(dmiRes.stdout) : null;
      const permissionRequired = dmiRes.status === 'permission_required';

      if (dmiRes.status === 'ok') {
        evidence.push({
          source: 'dmidecode -t memory',
          command: dmiRes.commandDisplay,
          state: 'verified',
          collectedAt: inspectedAt,
        });
      } else if (dmiRes.status !== 'unsupported') {
        evidence.push({
          source: 'dmidecode -t memory',
          command: dmiRes.commandDisplay,
          state: permissionRequired ? 'permission_required' : 'unavailable',
          collectedAt: inspectedAt,
          note: dmiRes.errorMessage,
        });
      }

      if (siLayout.length > 0) {
        evidence.push({
          source: 'systeminformation.memLayout()',
          state: 'verified',
          collectedAt: inspectedAt,
        });
      }

      let modules: MemorySlotModule[] = dmiParsed?.modules ?? [];
      if (modules.length === 0 && siLayout.length > 0) {
        modules = siLayout.map((m, index) => ({
          locator: m.bank || `Slot ${index + 1}`,
          bankLocator: m.bank || null,
          populated: (m.size ?? 0) > 0,
          sizeBytes: m.size && m.size > 0 ? m.size : null,
          type: m.type && m.type !== 'Empty' ? m.type : null,
          speedMtPerSec: m.clockSpeed || null,
          configuredSpeedMtPerSec: m.clockSpeed || null,
          formFactor: m.formFactor || null,
          manufacturer: m.manufacturer && m.manufacturer !== 'Unknown' ? m.manufacturer : null,
          partNumber: m.partNum && m.partNum !== 'Unknown' ? m.partNum : null,
          state: 'verified',
        }));
      }

      const totalSlotsVal =
        dmiParsed?.numberOfSlots ?? (modules.length > 0 ? modules.length : null);
      const occupiedVal =
        modules.length > 0 ? modules.filter((m) => m.populated).length : null;
      const availableVal =
        totalSlotsVal !== null && occupiedVal !== null
          ? Math.max(0, totalSlotsVal - occupiedVal)
          : null;

      const slotState =
        totalSlotsVal !== null
          ? 'verified'
          : permissionRequired
            ? 'permission_required'
            : 'unavailable';

      return {
        totalSlots: {
          value: totalSlotsVal,
          state: slotState,
          source: dmiParsed ? 'dmidecode -t memory' : 'systeminformation.memLayout()',
          ...(permissionRequired && totalSlotsVal === null
            ? { reason: 'DMI memory table requires elevated privileges.' }
            : {}),
        },
        occupiedSlots: {
          value: occupiedVal,
          state: occupiedVal !== null ? 'verified' : slotState,
          source: dmiParsed ? 'dmidecode -t memory' : 'systeminformation.memLayout()',
        },
        availableSlots: {
          value: availableVal,
          state: availableVal !== null ? 'verified' : slotState,
          source: dmiParsed ? 'dmidecode -t memory' : 'systeminformation.memLayout()',
        },
        maxCapacityBytes: {
          value: dmiParsed?.arrayMaxCapacityBytes ?? null,
          state:
            dmiParsed?.arrayMaxCapacityBytes !== null &&
            dmiParsed?.arrayMaxCapacityBytes !== undefined
              ? 'verified'
              : permissionRequired
                ? 'permission_required'
                : 'unavailable',
          source: 'dmidecode -t memory',
          ...(permissionRequired && !dmiParsed?.arrayMaxCapacityBytes
            ? { reason: 'SMBIOS Physical Memory Array max capacity requires root privileges.' }
            : {}),
        },
        errorCorrection: {
          value: dmiParsed?.errorCorrection ?? (siLayout[0]?.ecc ? 'ECC' : null),
          state: dmiParsed?.errorCorrection ? 'verified' : slotState,
          source: 'dmidecode -t memory',
        },
        modules,
        permissionRequired,
        evidence,
        inspectedAt,
      };
    });
  }

  async getRamUpgradeInfo(): Promise<RamUpgradeInfo> {
    const [memInfo, slotsInfo] = await Promise.all([
      this.getMemoryInfo(),
      this.getMemorySlots(),
    ]);

    return evaluateRamUpgrade({
      installedBytes: memInfo.totalBytes,
      maxCapacityBytes: slotsInfo.maxCapacityBytes,
      totalSlots: slotsInfo.totalSlots,
      occupiedSlots: slotsInfo.occupiedSlots,
      availableSlots: slotsInfo.availableSlots,
      modules: slotsInfo.modules,
      permissionRequired: slotsInfo.permissionRequired,
      evidence: [...memInfo.evidence, ...slotsInfo.evidence],
      inspectedAt: new Date().toISOString(),
    });
  }
}
