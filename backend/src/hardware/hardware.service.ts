import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as os from 'os';
import * as si from 'systeminformation';
import {
  HardwareOverview,
  InspectionEvidence,
  MotherboardInfo,
  SystemInfo,
  SystemUptime,
  TrackedValue,
} from '../common/types/hardware.types';
import { SafeExecutorService } from '../security/safe-executor.service';
import { HardwareCacheService } from './hardware-cache.service';
import { CpuService } from '../cpu/cpu.service';
import { MemoryService } from '../memory/memory.service';
import { StorageService } from '../storage/storage.service';
import { GpuService } from '../gpu/gpu.service';
import { BatteryService } from '../battery/battery.service';
import { ThermalService } from '../thermal/thermal.service';

@Injectable()
export class HardwareService {
  constructor(
    private readonly safeExecutor: SafeExecutorService,
    private readonly cache: HardwareCacheService,
    private readonly configService: ConfigService,
    private readonly cpuService: CpuService,
    private readonly memoryService: MemoryService,
    private readonly storageService: StorageService,
    private readonly gpuService: GpuService,
    private readonly batteryService: BatteryService,
    private readonly thermalService: ThermalService,
  ) {}

  async getMotherboardInfo(): Promise<MotherboardInfo> {
    const ttl = this.configService.get<number>('hardwareCacheTtlMs') ?? 30000;
    return this.cache.getOrCompute('hardware:motherboard', ttl, async () => {
      const inspectedAt = new Date().toISOString();
      const evidence: InspectionEvidence[] = [];

      const [baseboard, bios, chassis] = await Promise.all([
        si.baseboard().catch(() => null),
        si.bios().catch(() => null),
        si.chassis().catch(() => null),
      ]);

      if (baseboard) {
        evidence.push({
          source: 'systeminformation.baseboard()',
          state: 'verified',
          collectedAt: inspectedAt,
        });
      }

      // On Linux, /sys/devices/virtual/dmi/id/ provides unprivileged board metadata
      let sysfsVendor: string | null = null;
      let sysfsBoardName: string | null = null;
      let sysfsBoardVersion: string | null = null;
      let sysfsBiosVendor: string | null = null;
      let sysfsBiosVersion: string | null = null;
      let sysfsBiosDate: string | null = null;

      if (this.safeExecutor.isLinux()) {
        const readDmi = async (name: string) => {
          const res = await this.safeExecutor.readApprovedSystemFile(
            `/sys/devices/virtual/dmi/id/${name}`,
          );
          return res.status === 'ok' && res.content.trim() ? res.content.trim() : null;
        };
        [
          sysfsVendor,
          sysfsBoardName,
          sysfsBoardVersion,
          sysfsBiosVendor,
          sysfsBiosVersion,
          sysfsBiosDate,
        ] = await Promise.all([
          readDmi('board_vendor'),
          readDmi('board_name'),
          readDmi('board_version'),
          readDmi('bios_vendor'),
          readDmi('bios_version'),
          readDmi('bios_date'),
        ]);
        if (sysfsVendor || sysfsBoardName) {
          evidence.push({
            source: '/sys/devices/virtual/dmi/id/*',
            state: 'verified',
            collectedAt: inspectedAt,
          });
        }
      }

      const mk = (val: string | null | undefined, source: string): TrackedValue<string> => {
        const clean = val && !/^(unknown|to be filled|default string)$/i.test(val.trim())
          ? val.trim()
          : null;
        return {
          value: clean,
          state: clean ? 'verified' : 'unavailable',
          source,
        };
      };

      const dmiSrc = sysfsVendor || sysfsBoardName ? '/sys/devices/virtual/dmi/id' : 'systeminformation';
      return {
        manufacturer: mk(sysfsVendor ?? baseboard?.manufacturer, dmiSrc),
        model: mk(sysfsBoardName ?? baseboard?.model, dmiSrc),
        version: mk(sysfsBoardVersion ?? baseboard?.version, dmiSrc),
        biosVendor: mk(sysfsBiosVendor ?? bios?.vendor, dmiSrc),
        biosVersion: mk(sysfsBiosVersion ?? bios?.version, dmiSrc),
        biosDate: mk(sysfsBiosDate ?? bios?.releaseDate, dmiSrc),
        chassisType: mk(chassis?.type, 'systeminformation.chassis()'),
        evidence,
        inspectedAt,
      };
    });
  }

  async getSystemInfo(): Promise<SystemInfo> {
    const ttl = this.configService.get<number>('hardwareCacheTtlMs') ?? 30000;
    return this.cache.getOrCompute('hardware:system', ttl, async () => {
      const inspectedAt = new Date().toISOString();
      const evidence: InspectionEvidence[] = [];

      const [osInfo, sysInfo, unameRes] = await Promise.all([
        si.osInfo().catch(() => null),
        si.system().catch(() => null),
        this.safeExecutor.executeApprovedCommand('uname_all'),
      ]);

      if (osInfo) {
        evidence.push({
          source: 'systeminformation.osInfo()',
          state: 'verified',
          collectedAt: inspectedAt,
        });
      }
      if (unameRes.status === 'ok') {
        evidence.push({
          source: 'uname -s -r -v -m',
          command: unameRes.commandDisplay,
          state: 'verified',
          collectedAt: inspectedAt,
        });
      }

      const mk = (val: string | null | undefined, source: string): TrackedValue<string> => ({
        value: val && val.trim() ? val.trim() : null,
        state: val && val.trim() ? 'verified' : 'unavailable',
        source,
      });

      return {
        osPlatform: os.platform(),
        distro: mk(osInfo?.distro || os.type(), 'systeminformation.osInfo()'),
        release: mk(osInfo?.release || os.release(), 'systeminformation.osInfo()'),
        kernel: mk(osInfo?.kernel || os.release(), unameRes.status === 'ok' ? 'uname' : 'os.release()'),
        arch: osInfo?.arch || os.arch(),
        hostname: mk(osInfo?.hostname || os.hostname(), 'os.hostname()'),
        virtualization: mk(
          sysInfo?.virtual ? `Virtual (${sysInfo.manufacturer || 'hypervisor'})` : 'Bare metal / Not detected',
          'systeminformation.system()',
        ),
        isLinux: this.safeExecutor.isLinux(),
        evidence,
        inspectedAt,
      };
    });
  }

  async getSystemUptime(): Promise<SystemUptime> {
    const inspectedAt = new Date().toISOString();
    const uptimeSeconds = Math.floor(os.uptime());
    const days = Math.floor(uptimeSeconds / 86400);
    const hours = Math.floor((uptimeSeconds % 86400) / 3600);
    const mins = Math.floor((uptimeSeconds % 3600) / 60);

    const parts: string[] = [];
    if (days > 0) parts.push(`${days}d`);
    if (hours > 0 || days > 0) parts.push(`${hours}h`);
    parts.push(`${mins}m`);

    return {
      uptimeSeconds,
      formattedUptime: parts.join(' '),
      bootTimeIso: new Date(Date.now() - uptimeSeconds * 1000).toISOString(),
      evidence: [
        {
          source: 'os.uptime()',
          state: 'verified',
          collectedAt: inspectedAt,
        },
      ],
      inspectedAt,
    };
  }

  async getOverview(): Promise<HardwareOverview> {
    const [cpu, cpuUsage, memory, storage, gpu, battery, thermal, system, uptime] =
      await Promise.all([
        this.cpuService.getCpuInfo(),
        this.cpuService.getCpuUsage(),
        this.memoryService.getMemoryInfo(),
        this.storageService.getStorageInfo(),
        this.gpuService.getGpuInfo(),
        this.batteryService.getBatteryInfo(),
        this.thermalService.getThermalInfo(),
        this.getSystemInfo(),
        this.getSystemUptime(),
      ]);

    return {
      mode: 'live',
      platform: os.platform(),
      isLinux: this.safeExecutor.isLinux(),
      cpu,
      cpuUsage,
      memory,
      storage,
      gpu,
      battery,
      thermal,
      system,
      uptime,
      inspectedAt: new Date().toISOString(),
    };
  }
}
