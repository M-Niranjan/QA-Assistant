import { Injectable, Logger } from '@nestjs/common';
import { randomUUID } from 'crypto';
import { ToolActivityEntry, ToolExecutionStatus } from '../common/types/hardware.types';
import { PromptInjectionGuardService } from '../security/prompt-injection.guard';
import { CpuService } from '../cpu/cpu.service';
import { MemoryService } from '../memory/memory.service';
import { StorageService } from '../storage/storage.service';
import { GpuService } from '../gpu/gpu.service';
import { BatteryService } from '../battery/battery.service';
import { ThermalService } from '../thermal/thermal.service';
import { HardwareService } from '../hardware/hardware.service';
import {
  ApprovedToolName,
  EmptyToolInputSchema,
  OllamaToolSchema,
  RegisteredTool,
  ToolExecutionOutcome,
} from './tool.types';

@Injectable()
export class ToolsService {
  private readonly logger = new Logger(ToolsService.name);
  private readonly registry = new Map<ApprovedToolName, RegisteredTool>();
  private readonly activityLog: ToolActivityEntry[] = [];
  private readonly maxLogEntries = 200;

  constructor(
    private readonly cpuService: CpuService,
    private readonly memoryService: MemoryService,
    private readonly storageService: StorageService,
    private readonly gpuService: GpuService,
    private readonly batteryService: BatteryService,
    private readonly thermalService: ThermalService,
    private readonly hardwareService: HardwareService,
    private readonly promptGuard: PromptInjectionGuardService,
  ) {
    this.registerAllTools();
  }

  private registerAllTools(): void {
    const defs: RegisteredTool[] = [
      {
        name: 'get_cpu_info',
        description:
          'Get verified CPU model, vendor, architecture, physical cores, logical threads, clock speeds, and L1/L2/L3 cache sizes.',
        inputSchema: EmptyToolInputSchema,
        permissionRequirements: 'Unprivileged read-only',
        timeoutMs: 5000,
        dataSource: 'lscpu -J & systeminformation.cpu()',
        approvedCommand: 'lscpu -J',
        execute: () => this.cpuService.getCpuInfo(),
      },
      {
        name: 'get_cpu_usage',
        description:
          'Get current CPU utilization percentage, per-core load, clock frequency, and 1m/5m/15m load averages.',
        inputSchema: EmptyToolInputSchema,
        permissionRequirements: 'Unprivileged read-only',
        timeoutMs: 5000,
        dataSource: '/proc/loadavg & systeminformation.currentLoad()',
        approvedCommand: 'read /proc/loadavg',
        execute: () => this.cpuService.getCpuUsage(),
      },
      {
        name: 'get_memory_info',
        description:
          'Get total installed RAM, available RAM, used RAM, swap usage, and memory utilization percentage.',
        inputSchema: EmptyToolInputSchema,
        permissionRequirements: 'Unprivileged read-only',
        timeoutMs: 5000,
        dataSource: '/proc/meminfo & free -b & systeminformation.mem()',
        approvedCommand: 'free -b',
        execute: () => this.memoryService.getMemoryInfo(),
      },
      {
        name: 'get_memory_slots',
        description:
          'Inspect physical memory DIMM slots, installed modules, slot count, form factor, speed, and SMBIOS maximum capacity.',
        inputSchema: EmptyToolInputSchema,
        permissionRequirements: 'SMBIOS/DMI tables may require root privileges on Linux',
        timeoutMs: 5000,
        dataSource: 'dmidecode -t memory & systeminformation.memLayout()',
        approvedCommand: 'dmidecode -t memory',
        execute: () => this.memoryService.getMemorySlots(),
      },
      {
        name: 'get_ram_upgrade_info',
        description:
          'Analyze RAM upgradeability by combining installed memory, DIMM slot population, form factor (SODIMM vs soldered), and SMBIOS limits with explicit uncertainty reporting.',
        inputSchema: EmptyToolInputSchema,
        permissionRequirements: 'Partial unprivileged; full slot verification requires DMI read access',
        timeoutMs: 6000,
        dataSource: 'dmidecode -t memory & /proc/meminfo & systeminformation',
        approvedCommand: 'dmidecode -t memory + free -b',
        execute: () => this.memoryService.getRamUpgradeInfo(),
      },
      {
        name: 'get_storage_info',
        description:
          'Get physical disks, NVMe/SATA/USB interface types, SSD/HDD classification, total capacity, partitions, mount points, and available disk space.',
        inputSchema: EmptyToolInputSchema,
        permissionRequirements: 'Unprivileged read-only',
        timeoutMs: 5000,
        dataSource: 'lsblk -J -b & systeminformation.diskLayout()',
        approvedCommand: 'lsblk -J -b',
        execute: () => this.storageService.getStorageInfo(),
      },
      {
        name: 'get_storage_health',
        description:
          'Inspect supported SMART storage health attributes and NVMe sysfs temperature sensors without fabricating unsupported metrics.',
        inputSchema: EmptyToolInputSchema,
        permissionRequirements: 'SMART block access may require elevated privileges',
        timeoutMs: 5000,
        dataSource: 'smartctl --scan-open --json & /sys/block/*/device/hwmon',
        approvedCommand: 'smartctl --scan-open --json',
        execute: () => this.storageService.getStorageHealth(),
      },
      {
        name: 'get_gpu_info',
        description:
          'Detect integrated and dedicated GPUs, vendor, model, PCI ID, active kernel driver, and available VRAM/utilization telemetry.',
        inputSchema: EmptyToolInputSchema,
        permissionRequirements: 'Unprivileged read-only',
        timeoutMs: 5000,
        dataSource: 'lspci -nn -k & systeminformation.graphics()',
        approvedCommand: 'lspci -nn -k',
        execute: () => this.gpuService.getGpuInfo(),
      },
      {
        name: 'get_battery_info',
        description:
          'Get battery percentage, charging status, AC connection, design capacity, current full-charge capacity, estimated health percentage, and cycle count.',
        inputSchema: EmptyToolInputSchema,
        permissionRequirements: 'Unprivileged read-only',
        timeoutMs: 5000,
        dataSource: '/sys/class/power_supply/* & systeminformation.battery()',
        approvedCommand: 'read /sys/class/power_supply/BAT*',
        execute: () => this.batteryService.getBatteryInfo(),
      },
      {
        name: 'get_temperature_info',
        description:
          'Get hardware temperature sensors and CPU package temperatures from lm-sensors or Linux thermal zones.',
        inputSchema: EmptyToolInputSchema,
        permissionRequirements: 'Unprivileged read-only',
        timeoutMs: 5000,
        dataSource: 'sensors -j & /sys/class/thermal/thermal_zone*',
        approvedCommand: 'sensors -j',
        execute: () => this.thermalService.getThermalInfo(),
      },
      {
        name: 'get_motherboard_info',
        description:
          'Get motherboard manufacturer, board model, BIOS vendor/version/date, and chassis type.',
        inputSchema: EmptyToolInputSchema,
        permissionRequirements: 'Unprivileged read-only via sysfs DMI',
        timeoutMs: 5000,
        dataSource: '/sys/devices/virtual/dmi/id/* & systeminformation.baseboard()',
        approvedCommand: 'read /sys/devices/virtual/dmi/id/*',
        execute: () => this.hardwareService.getMotherboardInfo(),
      },
      {
        name: 'get_system_info',
        description:
          'Get operating system distribution, release, Linux kernel version, architecture, hostname, and virtualization status.',
        inputSchema: EmptyToolInputSchema,
        permissionRequirements: 'Unprivileged read-only',
        timeoutMs: 5000,
        dataSource: 'uname -s -r -v -m & systeminformation.osInfo()',
        approvedCommand: 'uname -s -r -v -m',
        execute: () => this.hardwareService.getSystemInfo(),
      },
      {
        name: 'get_system_uptime',
        description: 'Get system uptime duration and boot timestamp.',
        inputSchema: EmptyToolInputSchema,
        permissionRequirements: 'Unprivileged read-only',
        timeoutMs: 3000,
        dataSource: 'os.uptime()',
        approvedCommand: 'os.uptime()',
        execute: () => this.hardwareService.getSystemUptime(),
      },
    ];

    for (const def of defs) {
      this.registry.set(def.name, def);
    }
  }

  getRegisteredToolNames(): ApprovedToolName[] {
    return Array.from(this.registry.keys());
  }

  getOllamaToolDefinitions(): OllamaToolSchema[] {
    return Array.from(this.registry.values()).map((tool) => ({
      type: 'function',
      function: {
        name: tool.name,
        description: tool.description,
        parameters: {
          type: 'object',
          properties: {},
          required: [],
        },
      },
    }));
  }

  recordBlockedRequest(toolName: string, reason: string, approvedCommand = 'N/A'): ToolActivityEntry {
    const entry: ToolActivityEntry = {
      id: randomUUID(),
      toolName,
      reason,
      dataSource: 'Security Guard',
      approvedCommand,
      status: 'blocked',
      durationMs: 0,
      timestamp: new Date().toISOString(),
      sanitizedResultSummary: 'Blocked by HardwareIQ security policy.',
      errorMessage: reason,
    };
    this.pushActivity(entry);
    return entry;
  }

  async executeTool(
    rawToolName: string,
    rawArgs: unknown,
    reason: string,
  ): Promise<ToolExecutionOutcome> {
    const startedAt = Date.now();
    const timestamp = new Date().toISOString();

    const tool = this.registry.get(rawToolName as ApprovedToolName);
    if (!tool) {
      const msg = `Blocked unapproved tool invocation attempt: '${rawToolName}'. Only registered read-only hardware tools are allowed.`;
      this.logger.warn(msg);
      const entry = this.recordBlockedRequest(rawToolName, reason || msg, 'REJECTED');
      return {
        toolName: rawToolName,
        status: 'blocked',
        durationMs: 0,
        dataSource: 'Security Guard',
        approvedCommand: 'REJECTED',
        result: { error: msg },
        activityEntry: entry,
      };
    }

    const parsedArgs = tool.inputSchema.safeParse(rawArgs ?? {});
    if (!parsedArgs.success) {
      const msg = `Invalid tool arguments for '${tool.name}': ${parsedArgs.error.message}`;
      const entry = this.recordBlockedRequest(tool.name, msg, tool.approvedCommand);
      return {
        toolName: tool.name,
        status: 'blocked',
        durationMs: Date.now() - startedAt,
        dataSource: tool.dataSource,
        approvedCommand: tool.approvedCommand,
        result: { error: msg },
        activityEntry: entry,
      };
    }

    try {
      const result = await this.withTimeout(
        tool.execute(parsedArgs.data as Record<string, unknown>),
        tool.timeoutMs,
      );
      const durationMs = Date.now() - startedAt;
      const status = this.inferStatusFromResult(result);
      const sanitizedSummary = this.promptGuard.sanitizeUntrustedToolOutput(
        this.summarizeResult(tool.name, result),
      );

      const entry: ToolActivityEntry = {
        id: randomUUID(),
        toolName: tool.name,
        reason,
        dataSource: tool.dataSource,
        approvedCommand: tool.approvedCommand,
        status,
        durationMs,
        timestamp,
        sanitizedResultSummary: sanitizedSummary,
        rawResult: result,
      };
      this.pushActivity(entry);

      return {
        toolName: tool.name,
        status,
        durationMs,
        dataSource: tool.dataSource,
        approvedCommand: tool.approvedCommand,
        result,
        activityEntry: entry,
      };
    } catch (error) {
      const durationMs = Date.now() - startedAt;
      const errMsg = error instanceof Error ? error.message : 'Unknown tool execution failure';
      const isTimeout = errMsg.toLowerCase().includes('timed out');
      const status: ToolExecutionStatus = isTimeout ? 'timeout' : 'error';

      const entry: ToolActivityEntry = {
        id: randomUUID(),
        toolName: tool.name,
        reason,
        dataSource: tool.dataSource,
        approvedCommand: tool.approvedCommand,
        status,
        durationMs,
        timestamp,
        sanitizedResultSummary: errMsg,
        errorMessage: errMsg,
      };
      this.pushActivity(entry);

      return {
        toolName: tool.name,
        status,
        durationMs,
        dataSource: tool.dataSource,
        approvedCommand: tool.approvedCommand,
        result: { error: errMsg },
        activityEntry: entry,
      };
    }
  }

  getActivityLog(limit = 50): ToolActivityEntry[] {
    return this.activityLog.slice(0, Math.min(limit, this.maxLogEntries));
  }

  clearActivityLog(): void {
    this.activityLog.length = 0;
  }

  private pushActivity(entry: ToolActivityEntry): void {
    this.activityLog.unshift(entry);
    if (this.activityLog.length > this.maxLogEntries) {
      this.activityLog.length = this.maxLogEntries;
    }
  }

  private async withTimeout<T>(promise: Promise<T>, timeoutMs: number): Promise<T> {
    return new Promise<T>((resolve, reject) => {
      const timer = setTimeout(() => {
        reject(new Error(`Tool execution timed out after ${timeoutMs}ms.`));
      }, timeoutMs);
      promise
        .then((val) => {
          clearTimeout(timer);
          resolve(val);
        })
        .catch((err) => {
          clearTimeout(timer);
          reject(err);
        });
    });
  }

  private inferStatusFromResult(result: unknown): ToolExecutionStatus {
    if (result && typeof result === 'object') {
      const rec = result as Record<string, unknown>;
      if (rec.permissionRequired === true) {
        return 'permission_required';
      }
      if (rec.upgradePossible === 'permission_required') {
        return 'permission_required';
      }
    }
    return 'success';
  }

  private summarizeResult(toolName: ApprovedToolName, result: unknown): string {
    try {
      const str = JSON.stringify(result);
      return str.length > 360 ? `${str.slice(0, 357)}...` : `${toolName}: ${str}`;
    } catch {
      return `${toolName} completed.`;
    }
  }
}
