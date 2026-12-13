import { Injectable } from '@nestjs/common';
import { randomUUID } from 'crypto';
import * as os from 'os';
import { DiagnosticCheckItem, DiagnosticReport } from '../common/types/hardware.types';
import { APPROVED_COMMANDS, ApprovedCommandId } from '../security/command-allowlist';
import { SafeExecutorService } from '../security/safe-executor.service';
import { OllamaService } from '../ollama/ollama.service';
import { HardwareService } from '../hardware/hardware.service';
import { ToolsService } from '../tools/tools.service';

@Injectable()
export class DiagnosticsService {
  private readonly reports: DiagnosticReport[] = [];

  constructor(
    private readonly safeExecutor: SafeExecutorService,
    private readonly ollamaService: OllamaService,
    private readonly hardwareService: HardwareService,
    private readonly toolsService: ToolsService,
  ) {}

  async runDiagnostics(): Promise<DiagnosticReport> {
    const startedAt = Date.now();
    const checks: DiagnosticCheckItem[] = [];
    const missingUtilities: string[] = [];
    const permissionRestrictions: string[] = [];
    const unsupportedFeatures: string[] = [];
    const isLinux = this.safeExecutor.isLinux();

    checks.push({
      id: 'platform-os',
      category: 'platform',
      name: 'Operating System Target',
      status: isLinux ? 'healthy' : 'warning',
      detail: isLinux
        ? `Running on Linux (${os.release()}). Full sysfs and Linux utility inspection enabled.`
        : `Running on ${os.platform()}. Linux-specific commands (lscpu, lsblk, dmidecode, sensors) are unavailable; falling back to cross-platform systeminformation telemetry.`,
      source: 'os.platform()',
    });

    if (!isLinux) {
      unsupportedFeatures.push(
        'Linux-native utilities (lscpu, lsblk, lspci, dmidecode, sensors) and /proc /sys sysfs inspection are unsupported on non-Linux hosts.',
      );
    }

    // Probe approved Linux commands safely
    const utilityIds: ApprovedCommandId[] = [
      'lscpu_json',
      'free_bytes',
      'lsblk_json',
      'lspci_nn',
      'dmidecode_memory',
      'sensors_json',
      'smartctl_scan',
      'uname_all',
      'lsusb',
    ];

    if (isLinux) {
      const results = await Promise.all(
        utilityIds.map(async (id) => ({
          spec: APPROVED_COMMANDS[id],
          res: await this.safeExecutor.executeApprovedCommand(id),
        })),
      );

      for (const { spec, res } of results) {
        if (res.status === 'ok') {
          checks.push({
            id: `util-${spec.id}`,
            category: 'utility',
            name: `${spec.binary} (${spec.args.join(' ') || 'default'})`,
            status: 'available',
            detail: `Verified and executable (${res.durationMs}ms).`,
            source: spec.binary,
          });
        } else if (res.status === 'permission_required') {
          permissionRestrictions.push(
            `${spec.binary}: ${res.errorMessage ?? 'Elevated privileges required'}`,
          );
          checks.push({
            id: `util-${spec.id}`,
            category: 'permission',
            name: spec.binary,
            status: 'permission_required',
            detail: res.errorMessage ?? 'Requires root/elevated permissions.',
            source: spec.binary,
          });
        } else if (res.status === 'missing') {
          missingUtilities.push(spec.binary);
          checks.push({
            id: `util-${spec.id}`,
            category: 'utility',
            name: spec.binary,
            status: 'missing',
            detail: res.errorMessage ?? `${spec.binary} is not installed.`,
            source: spec.binary,
          });
        } else {
          checks.push({
            id: `util-${spec.id}`,
            category: 'utility',
            name: spec.binary,
            status: 'warning',
            detail: res.errorMessage ?? `Returned status: ${res.status}`,
            source: spec.binary,
          });
        }
      }
    }

    // Check Ollama availability & hardware overview
    const [ollama, overview] = await Promise.all([
      this.ollamaService.listModels(),
      this.hardwareService.getOverview(),
    ]);

    checks.push({
      id: 'ai-ollama',
      category: 'ai',
      name: 'Local Ollama Engine',
      status: ollama.available ? 'healthy' : 'warning',
      detail: ollama.available
        ? `Connected to ${ollama.baseUrl} with ${ollama.models.length} local model(s).`
        : ollama.error ?? 'Ollama service not detected.',
      source: ollama.baseUrl,
    });

    if (!overview.battery.hasBattery) {
      unsupportedFeatures.push('No internal battery detected (desktop or VM power profile).');
      checks.push({
        id: 'hw-battery',
        category: 'hardware',
        name: 'Battery Subsystem',
        status: 'unsupported',
        detail: 'No internal battery present on this machine.',
        source: '/sys/class/power_supply',
      });
    } else {
      checks.push({
        id: 'hw-battery',
        category: 'hardware',
        name: 'Battery Subsystem',
        status: 'healthy',
        detail: `Battery detected (${overview.battery.percent.value ?? '?'}%, ${overview.battery.status.value ?? 'unknown'}).`,
        source: '/sys/class/power_supply',
      });
    }

    if (overview.thermal.sensors.length === 0) {
      unsupportedFeatures.push('No hardware thermal sensors reported by lm-sensors or thermal sysfs.');
      checks.push({
        id: 'hw-thermal',
        category: 'hardware',
        name: 'Thermal Sensors',
        status: 'unsupported',
        detail: 'No accessible temperature sensors detected.',
        source: 'sensors -j / sysfs',
      });
    } else {
      checks.push({
        id: 'hw-thermal',
        category: 'hardware',
        name: 'Thermal Sensors',
        status: 'healthy',
        detail: `${overview.thermal.sensors.length} thermal sensor(s) reporting.`,
        source: 'sensors -j / sysfs',
      });
    }

    const report: DiagnosticReport = {
      id: randomUUID(),
      generatedAt: new Date().toISOString(),
      durationMs: Date.now() - startedAt,
      platform: os.platform(),
      isLinux,
      ollamaAvailable: ollama.available,
      checks,
      availableTools: this.toolsService.getRegisteredToolNames(),
      missingUtilities,
      permissionRestrictions,
      unsupportedFeatures,
      summary: `Completed ${checks.length} read-only diagnostic check(s) in ${Date.now() - startedAt}ms on ${os.platform()}. Missing utilities: ${missingUtilities.length}. Permission restrictions: ${permissionRestrictions.length}.`,
    };

    this.reports.unshift(report);
    if (this.reports.length > 20) {
      this.reports.length = 20;
    }

    return report;
  }

  async getDiagnosticsHistory(): Promise<{ latest: DiagnosticReport; history: DiagnosticReport[] }> {
    if (this.reports.length === 0) {
      await this.runDiagnostics();
    }
    return {
      latest: this.reports[0],
      history: this.reports,
    };
  }
}
