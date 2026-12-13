import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as si from 'systeminformation';
import { GpuDevice, GpuInfo, InspectionEvidence } from '../common/types/hardware.types';
import { SafeExecutorService } from '../security/safe-executor.service';
import { HardwareCacheService } from '../hardware/hardware-cache.service';
import { parseLspciGpuOutput } from '../hardware/parsers/gpu.parser';

@Injectable()
export class GpuService {
  constructor(
    private readonly safeExecutor: SafeExecutorService,
    private readonly cache: HardwareCacheService,
    private readonly configService: ConfigService,
  ) {}

  async getGpuInfo(): Promise<GpuInfo> {
    const ttl = this.configService.get<number>('hardwareCacheTtlMs') ?? 30000;
    return this.cache.getOrCompute('gpu:info', ttl, async () => {
      const inspectedAt = new Date().toISOString();
      const evidence: InspectionEvidence[] = [];

      const [lspciRes, siGraphics] = await Promise.all([
        this.safeExecutor.executeApprovedCommand('lspci_nn'),
        si.graphics().catch(() => null),
      ]);

      let devices: GpuDevice[] = [];
      if (lspciRes.status === 'ok') {
        devices = parseLspciGpuOutput(lspciRes.stdout);
        evidence.push({
          source: 'lspci -nn -k',
          command: lspciRes.commandDisplay,
          state: 'verified',
          collectedAt: inspectedAt,
        });
      }

      if (siGraphics?.controllers?.length) {
        evidence.push({
          source: 'systeminformation.graphics()',
          state: 'verified',
          collectedAt: inspectedAt,
        });

        if (devices.length === 0) {
          devices = siGraphics.controllers.map((ctrl, idx) => {
            const vendor = ctrl.vendor || 'Unknown';
            const model = ctrl.model || 'Unknown GPU';
            const isVirtual = /virtual|vmware|qemu|microsoft basic/i.test(`${vendor} ${model}`);
            const isDedicated =
              !isVirtual &&
              (/nvidia/i.test(vendor) || /radeon\s+rx|arc/i.test(model) || (ctrl.vram ?? 0) >= 2048);

            return {
              id: ctrl.busAddress || `gpu-${idx}`,
              vendor,
              model,
              bus: ctrl.busAddress || ctrl.bus || null,
              pciId: ctrl.deviceId || null,
              deviceType: isVirtual ? 'virtual' : isDedicated ? 'dedicated' : 'integrated',
              driver: null,
              vramTotalMb: {
                value: ctrl.vram && ctrl.vram > 0 ? ctrl.vram : null,
                state: ctrl.vram && ctrl.vram > 0 ? 'verified' : 'unavailable',
                source: 'systeminformation.graphics()',
                ...(!ctrl.vram || ctrl.vram <= 0
                  ? { reason: 'VRAM size not exposed by systeminformation.' }
                  : {}),
              },
              utilizationPercent: {
                value:
                  typeof ctrl.utilizationGpu === 'number' ? ctrl.utilizationGpu : null,
                state:
                  typeof ctrl.utilizationGpu === 'number' ? 'verified' : 'unsupported',
                source: 'systeminformation.graphics()',
                ...(typeof ctrl.utilizationGpu !== 'number'
                  ? { reason: 'GPU utilization telemetry is unavailable.' }
                  : {}),
              },
              temperatureCelsius: {
                value:
                  typeof ctrl.temperatureGpu === 'number' ? ctrl.temperatureGpu : null,
                state:
                  typeof ctrl.temperatureGpu === 'number' ? 'verified' : 'unavailable',
                source: 'systeminformation.graphics()',
              },
              state: 'verified',
            };
          });
        } else {
          // Enrich lspci entries with verified systeminformation telemetry when available
          devices = devices.map((dev, idx) => {
            const ctrl = siGraphics.controllers[idx];
            if (!ctrl) return dev;
            return {
              ...dev,
              vramTotalMb:
                ctrl.vram && ctrl.vram > 0
                  ? {
                      value: ctrl.vram,
                      state: 'verified',
                      source: 'systeminformation.graphics()',
                    }
                  : dev.vramTotalMb,
              utilizationPercent:
                typeof ctrl.utilizationGpu === 'number'
                  ? {
                      value: ctrl.utilizationGpu,
                      state: 'verified',
                      source: 'systeminformation.graphics()',
                    }
                  : dev.utilizationPercent,
              temperatureCelsius:
                typeof ctrl.temperatureGpu === 'number'
                  ? {
                      value: ctrl.temperatureGpu,
                      state: 'verified',
                      source: 'systeminformation.graphics()',
                    }
                  : dev.temperatureCelsius,
            };
          });
        }
      }

      const primary =
        devices.find((d) => d.deviceType === 'dedicated') ?? devices[0] ?? null;

      return {
        devices,
        primaryGpu: primary ? primary.model : null,
        evidence,
        inspectedAt,
      };
    });
  }
}
