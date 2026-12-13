import { Injectable } from '@nestjs/common';
import * as si from 'systeminformation';
import {
  InspectionEvidence,
  TemperatureSensor,
  ThermalInfo,
} from '../common/types/hardware.types';
import { SafeExecutorService } from '../security/safe-executor.service';
import { HardwareCacheService } from '../hardware/hardware-cache.service';
import { parseSensorsJson } from '../hardware/parsers/thermal.parser';

@Injectable()
export class ThermalService {
  constructor(
    private readonly safeExecutor: SafeExecutorService,
    private readonly cache: HardwareCacheService,
  ) {}

  async getThermalInfo(): Promise<ThermalInfo> {
    return this.cache.getOrCompute('thermal:info', 3000, async () => {
      const inspectedAt = new Date().toISOString();
      const evidence: InspectionEvidence[] = [];
      let sensors: TemperatureSensor[] = [];

      const [sensorsRes, siTemp] = await Promise.all([
        this.safeExecutor.executeApprovedCommand('sensors_json'),
        si.cpuTemperature().catch(() => null),
      ]);

      if (sensorsRes.status === 'ok') {
        sensors = parseSensorsJson(sensorsRes.stdout);
        evidence.push({
          source: 'sensors -j',
          command: sensorsRes.commandDisplay,
          state: sensors.length > 0 ? 'verified' : 'unavailable',
          collectedAt: inspectedAt,
        });
      } else if (sensorsRes.status !== 'unsupported') {
        evidence.push({
          source: 'sensors -j',
          command: sensorsRes.commandDisplay,
          state: 'unavailable',
          collectedAt: inspectedAt,
          note: sensorsRes.errorMessage,
        });
      }

      // Fallback to /sys/class/thermal/thermal_zone* on Linux
      if (sensors.length === 0 && this.safeExecutor.isLinux()) {
        const entries = await this.safeExecutor.listApprovedSysfsDir('/sys/class/thermal/');
        const zones = entries.filter((e) => e.startsWith('thermal_zone'));
        for (const zone of zones) {
          const [typeRes, tempRes] = await Promise.all([
            this.safeExecutor.readApprovedSystemFile(`/sys/class/thermal/${zone}/type`),
            this.safeExecutor.readApprovedSystemFile(`/sys/class/thermal/${zone}/temp`),
          ]);
          if (tempRes.status === 'ok') {
            const milli = parseInt(tempRes.content.trim(), 10);
            if (Number.isFinite(milli) && milli > -50000 && milli < 150000) {
              sensors.push({
                id: zone,
                label: typeRes.status === 'ok' ? typeRes.content.trim() : zone,
                adapter: 'sysfs-thermal',
                currentCelsius: Number((milli / 1000).toFixed(1)),
                highCelsius: null,
                criticalCelsius: null,
                state: 'verified',
              });
            }
          }
        }
        if (sensors.length > 0) {
          evidence.push({
            source: '/sys/class/thermal/thermal_zone*',
            state: 'verified',
            collectedAt: inspectedAt,
          });
        }
      }

      // If still empty, check systeminformation cpuTemperature (without inventing 0 values)
      if (sensors.length === 0 && siTemp && typeof siTemp.main === 'number' && siTemp.main > 0) {
        sensors.push({
          id: 'cpu-main',
          label: 'CPU Package',
          adapter: 'systeminformation',
          currentCelsius: Number(siTemp.main.toFixed(1)),
          highCelsius: null,
          criticalCelsius: typeof siTemp.max === 'number' && siTemp.max > 0 ? siTemp.max : null,
          state: 'verified',
        });
        evidence.push({
          source: 'systeminformation.cpuTemperature()',
          state: 'verified',
          collectedAt: inspectedAt,
        });
      }

      const cpuSensor =
        sensors.find((s) => /package|tctl|tdie|cpu|x86_pkg_temp|core 0/i.test(s.label)) ??
        null;

      const maxTemp =
        sensors.length > 0
          ? Math.max(...sensors.map((s) => s.currentCelsius))
          : null;

      return {
        sensors,
        cpuPackageCelsius: {
          value: cpuSensor ? cpuSensor.currentCelsius : null,
          state: cpuSensor ? 'verified' : sensors.length > 0 ? 'unavailable' : 'unsupported',
          source: cpuSensor ? cpuSensor.adapter : 'thermal subsystem',
          ...(!cpuSensor
            ? {
                reason:
                  sensors.length === 0
                    ? 'No accessible hardware thermal sensors were detected (common in VMs, containers, or non-Linux hosts without lm-sensors).'
                    : 'No dedicated CPU package thermal sensor label matched.',
              }
            : {}),
        },
        maxCelsius: {
          value: maxTemp,
          state: maxTemp !== null ? 'verified' : 'unsupported',
          source: sensors[0]?.adapter ?? 'thermal subsystem',
        },
        state: sensors.length > 0 ? 'verified' : 'unsupported',
        evidence,
        inspectedAt,
      };
    });
  }
}
