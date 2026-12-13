import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as si from 'systeminformation';
import {
  InspectionEvidence,
  StorageDevice,
  StorageHealthDevice,
  StorageHealthInfo,
  StorageInfo,
  StoragePartition,
} from '../common/types/hardware.types';
import { SafeExecutorService } from '../security/safe-executor.service';
import { HardwareCacheService } from '../hardware/hardware-cache.service';
import { parseLsblkJson } from '../hardware/parsers/storage.parser';

@Injectable()
export class StorageService {
  constructor(
    private readonly safeExecutor: SafeExecutorService,
    private readonly cache: HardwareCacheService,
    private readonly configService: ConfigService,
  ) {}

  async getStorageInfo(): Promise<StorageInfo> {
    const ttl = this.configService.get<number>('hardwareCacheTtlMs') ?? 15000;
    return this.cache.getOrCompute('storage:info', ttl, async () => {
      const inspectedAt = new Date().toISOString();
      const evidence: InspectionEvidence[] = [];

      const [lsblkRes, diskLayout, fsSizes] = await Promise.all([
        this.safeExecutor.executeApprovedCommand('lsblk_json'),
        si.diskLayout().catch(() => []),
        si.fsSize().catch(() => []),
      ]);

      let devices: StorageDevice[] = [];
      if (lsblkRes.status === 'ok') {
        devices = parseLsblkJson(lsblkRes.stdout);
        evidence.push({
          source: 'lsblk -J',
          command: lsblkRes.commandDisplay,
          state: 'verified',
          collectedAt: inspectedAt,
        });
      }

      if (devices.length === 0 && diskLayout.length > 0) {
        evidence.push({
          source: 'systeminformation.diskLayout()',
          state: 'verified',
          collectedAt: inspectedAt,
        });
        devices = diskLayout.map((disk, idx) => {
          const iface = (disk.interfaceType || '').toUpperCase();
          const isNvme = iface.includes('NVME') || (disk.device || '').includes('nvme');
          const typeUpper = (disk.type || '').toUpperCase();
          const mediaType: StorageDevice['mediaType'] = isNvme
            ? 'NVMe'
            : typeUpper.includes('SSD')
              ? 'SSD'
              : typeUpper.includes('HD')
                ? 'HDD'
                : 'Unknown';

          const partitions: StoragePartition[] = idx === 0
            ? fsSizes.map((fsItem) => ({
                name: fsItem.fs,
                mountPoint: fsItem.mount || null,
                fsType: fsItem.type || null,
                sizeBytes: fsItem.size || null,
                usedBytes: fsItem.used || null,
                availableBytes: fsItem.available || null,
                usePercent: Number.isFinite(fsItem.use) ? Number(fsItem.use.toFixed(1)) : null,
              }))
            : [];

          return {
            name: disk.device || `disk${idx}`,
            devicePath: disk.device || `disk${idx}`,
            model: disk.name || null,
            vendor: disk.vendor || null,
            mediaType,
            interfaceType: isNvme
              ? 'NVMe'
              : iface.includes('SATA')
                ? 'SATA'
                : iface.includes('USB')
                  ? 'USB'
                  : 'Unknown',
            isNvme,
            isRotational: mediaType === 'HDD' ? true : mediaType === 'SSD' || isNvme ? false : null,
            sizeBytes: disk.size || null,
            partitions,
            state: 'verified',
          };
        });
      }

      const totalCapacity = devices.reduce((sum, d) => sum + (d.sizeBytes ?? 0), 0);
      const uniqueMounts = new Map<string, StoragePartition>();
      for (const dev of devices) {
        for (const p of dev.partitions) {
          if (p.mountPoint && !p.mountPoint.startsWith('/snap') && !p.mountPoint.startsWith('/boot/efi')) {
            uniqueMounts.set(p.mountPoint, p);
          }
        }
      }

      let totalAvailable = 0;
      let totalUsed = 0;
      let hasSpaceMetrics = false;

      if (uniqueMounts.size > 0) {
        for (const p of uniqueMounts.values()) {
          if (p.availableBytes !== null) {
            totalAvailable += p.availableBytes;
            hasSpaceMetrics = true;
          }
          if (p.usedBytes !== null) {
            totalUsed += p.usedBytes;
          }
        }
      } else if (fsSizes.length > 0) {
        for (const fsItem of fsSizes) {
          if (fsItem.mount?.startsWith('/snap')) continue;
          totalAvailable += fsItem.available ?? 0;
          totalUsed += fsItem.used ?? 0;
          hasSpaceMetrics = true;
        }
      }

      return {
        devices,
        totalCapacityBytes: {
          value: totalCapacity > 0 ? totalCapacity : null,
          state: totalCapacity > 0 ? 'verified' : 'unavailable',
          source: lsblkRes.status === 'ok' ? 'lsblk -J' : 'systeminformation.diskLayout()',
        },
        totalAvailableBytes: {
          value: hasSpaceMetrics ? totalAvailable : null,
          state: hasSpaceMetrics ? 'verified' : 'unavailable',
          source: lsblkRes.status === 'ok' ? 'lsblk -J' : 'systeminformation.fsSize()',
        },
        totalUsedBytes: {
          value: hasSpaceMetrics ? totalUsed : null,
          state: hasSpaceMetrics ? 'verified' : 'unavailable',
          source: lsblkRes.status === 'ok' ? 'lsblk -J' : 'systeminformation.fsSize()',
        },
        evidence,
        inspectedAt,
      };
    });
  }

  async getStorageHealth(): Promise<StorageHealthInfo> {
    const inspectedAt = new Date().toISOString();
    const evidence: InspectionEvidence[] = [];

    const [storageInfo, smartScanRes] = await Promise.all([
      this.getStorageInfo(),
      this.safeExecutor.executeApprovedCommand('smartctl_scan'),
    ]);

    if (smartScanRes.status === 'ok') {
      evidence.push({
        source: 'smartctl --scan-open --json',
        command: smartScanRes.commandDisplay,
        state: 'verified',
        collectedAt: inspectedAt,
      });
    } else if (smartScanRes.status !== 'unsupported') {
      evidence.push({
        source: 'smartctl --scan-open --json',
        command: smartScanRes.commandDisplay,
        state:
          smartScanRes.status === 'permission_required'
            ? 'permission_required'
            : 'unavailable',
        collectedAt: inspectedAt,
        note: smartScanRes.errorMessage,
      });
    }

    const devices: StorageHealthDevice[] = await Promise.all(
      storageInfo.devices.map(async (dev) => {
        if (!this.safeExecutor.isLinux()) {
          return {
            device: dev.devicePath,
            status: 'unsupported',
            state: 'unsupported',
            temperatureCelsius: null,
            wearLevelPercent: null,
            notes: 'SMART health telemetry via Linux sysfs/smartctl is unsupported on this OS.',
          };
        }

        // Check NVMe temperature via sysfs hwmon if present, without fabricating health
        let tempC: number | null = null;
        if (dev.isNvme) {
          const hwmonDirs = await this.safeExecutor.listApprovedSysfsDir(
            `/sys/block/${dev.name}/device/`,
          );
          if (hwmonDirs.includes('hwmon')) {
            const hwmons = await this.safeExecutor.listApprovedSysfsDir(
              `/sys/block/${dev.name}/device/hwmon/`,
            );
            for (const hm of hwmons) {
              const tRes = await this.safeExecutor.readApprovedSystemFile(
                `/sys/block/${dev.name}/device/hwmon/${hm}/temp1_input`,
              );
              if (tRes.status === 'ok') {
                const milli = parseInt(tRes.content.trim(), 10);
                if (Number.isFinite(milli)) {
                  tempC = Number((milli / 1000).toFixed(1));
                }
              }
            }
          }
        }

        if (smartScanRes.status === 'permission_required') {
          return {
            device: dev.devicePath,
            status: 'permission_required',
            state: 'permission_required',
            temperatureCelsius: tempC,
            wearLevelPercent: null,
            notes:
              'Reading SMART attributes requires elevated block-device permissions; health status is not verified.',
          };
        }

        if (smartScanRes.status === 'missing') {
          return {
            device: dev.devicePath,
            status: 'unavailable',
            state: 'unavailable',
            temperatureCelsius: tempC,
            wearLevelPercent: null,
            notes: 'smartmontools (smartctl) is not installed; SMART health attributes are unavailable.',
          };
        }

        return {
          device: dev.devicePath,
          status: 'unavailable',
          state: 'unavailable',
          temperatureCelsius: tempC,
          wearLevelPercent: null,
          notes:
            'SMART drive self-test attributes require per-device smartctl capability and permissions.',
        };
      }),
    );

    return {
      supported: smartScanRes.status === 'ok',
      devices,
      evidence,
      inspectedAt,
    };
  }
}
