import { Injectable } from '@nestjs/common';
import * as si from 'systeminformation';
import {
  BatteryInfo,
  InspectionEvidence,
  TrackedValue,
} from '../common/types/hardware.types';
import { SafeExecutorService } from '../security/safe-executor.service';
import { HardwareCacheService } from '../hardware/hardware-cache.service';
import { parseSysfsBattery } from '../hardware/parsers/battery.parser';

@Injectable()
export class BatteryService {
  constructor(
    private readonly safeExecutor: SafeExecutorService,
    private readonly cache: HardwareCacheService,
  ) {}

  async getBatteryInfo(): Promise<BatteryInfo> {
    return this.cache.getOrCompute('battery:info', 5000, async () => {
      const inspectedAt = new Date().toISOString();
      const evidence: InspectionEvidence[] = [];

      const siBat = await si.battery().catch(() => null);
      if (siBat) {
        evidence.push({
          source: 'systeminformation.battery()',
          state: siBat.hasBattery ? 'verified' : 'unsupported',
          collectedAt: inspectedAt,
        });
      }

      let sysfsBat: ReturnType<typeof parseSysfsBattery> | null = null;
      if (this.safeExecutor.isLinux()) {
        const supplies = await this.safeExecutor.listApprovedSysfsDir('/sys/class/power_supply/');
        const batName = supplies.find((s) => /^BAT\d+$/i.test(s));
        const acName = supplies.find((s) => /^(AC|ADP|ACAD)\d*$/i.test(s));

        if (batName) {
          const base = `/sys/class/power_supply/${batName}`;
          const readAttr = async (name: string) => {
            const res = await this.safeExecutor.readApprovedSystemFile(`${base}/${name}`);
            return res.status === 'ok' ? res.content : undefined;
          };

          const acRes = acName
            ? await this.safeExecutor.readApprovedSystemFile(
                `/sys/class/power_supply/${acName}/online`,
              )
            : null;

          const [
            capacity,
            status,
            energyFullDesign,
            energyFull,
            chargeFullDesign,
            chargeFull,
            voltageMinDesign,
            voltageNow,
            powerNow,
            currentNow,
            cycleCount,
            manufacturer,
            technology,
          ] = await Promise.all([
            readAttr('capacity'),
            readAttr('status'),
            readAttr('energy_full_design'),
            readAttr('energy_full'),
            readAttr('charge_full_design'),
            readAttr('charge_full'),
            readAttr('voltage_min_design'),
            readAttr('voltage_now'),
            readAttr('power_now'),
            readAttr('current_now'),
            readAttr('cycle_count'),
            readAttr('manufacturer'),
            readAttr('technology'),
          ]);

          sysfsBat = parseSysfsBattery({
            capacity,
            status,
            energyFullDesign,
            energyFull,
            chargeFullDesign,
            chargeFull,
            voltageMinDesign,
            voltageNow,
            powerNow,
            currentNow,
            cycleCount,
            manufacturer,
            technology,
            acOnline: acRes?.status === 'ok' ? acRes.content : undefined,
          });

          evidence.push({
            source: `/sys/class/power_supply/${batName}`,
            state: 'verified',
            collectedAt: inspectedAt,
          });
        }
      }

      const hasBattery = Boolean(sysfsBat || siBat?.hasBattery);
      if (!hasBattery) {
        const mkUnavail = <T>(reason: string): TrackedValue<T> => ({
          value: null,
          state: 'unsupported',
          source: 'power_supply / systeminformation',
          reason,
        });
        return {
          hasBattery: false,
          state: 'unsupported',
          percent: mkUnavail('No internal battery detected on this system.'),
          status: mkUnavail('No battery present.'),
          acConnected: {
            value: siBat?.acConnected ?? true,
            state: siBat ? 'verified' : 'unavailable',
            source: 'systeminformation.battery()',
          },
          designCapacityWh: mkUnavail('No battery present.'),
          fullChargeCapacityWh: mkUnavail('No battery present.'),
          healthPercent: mkUnavail('No battery present.'),
          cycleCount: mkUnavail('No battery present.'),
          voltageVolts: mkUnavail('No battery present.'),
          powerWatts: mkUnavail('No battery present.'),
          timeRemainingMinutes: mkUnavail('No battery present.'),
          manufacturer: mkUnavail('No battery present.'),
          technology: mkUnavail('No battery present.'),
          evidence,
          inspectedAt,
        };
      }

      const percentVal = sysfsBat?.percent ?? (siBat?.percent ?? null);
      const acVal = sysfsBat?.acConnected ?? (siBat?.acConnected ?? null);
      const statusVal =
        sysfsBat?.status && sysfsBat.status !== 'unknown'
          ? sysfsBat.status
          : siBat?.isCharging
            ? 'charging'
            : percentVal === 100 && acVal
              ? 'full'
              : 'discharging';

      const designWh =
        sysfsBat?.designCapacityWh ??
        (siBat?.designedCapacity && siBat.designedCapacity > 0
          ? Number((siBat.designedCapacity / 1000).toFixed(2))
          : null);
      const fullWh =
        sysfsBat?.fullChargeCapacityWh ??
        (siBat?.maxCapacity && siBat.maxCapacity > 0
          ? Number((siBat.maxCapacity / 1000).toFixed(2))
          : null);
      const healthPct =
        sysfsBat?.healthPercent ??
        (designWh && fullWh && designWh > 0
          ? Number(Math.min(100, (fullWh / designWh) * 100).toFixed(1))
          : null);

      const cycleCount =
        sysfsBat?.cycleCount ??
        (typeof siBat?.cycleCount === 'number' && siBat.cycleCount >= 0
          ? siBat.cycleCount
          : null);

      const voltageVolts =
        sysfsBat?.voltageVolts ??
        (siBat?.voltage && siBat.voltage > 0 ? Number(siBat.voltage.toFixed(2)) : null);

      const mk = <T>(val: T | null, source: string, reason?: string): TrackedValue<T> => ({
        value: val,
        state: val !== null ? 'verified' : 'unavailable',
        source,
        ...(val === null && reason ? { reason } : {}),
      });

      const src = sysfsBat ? '/sys/class/power_supply' : 'systeminformation.battery()';

      return {
        hasBattery: true,
        state: 'verified',
        percent: mk(percentVal, src),
        status: mk(statusVal, src),
        acConnected: mk(acVal, src),
        designCapacityWh: mk(designWh, src, 'Design capacity is not exposed by firmware.'),
        fullChargeCapacityWh: mk(fullWh, src, 'Full-charge capacity is not exposed by firmware.'),
        healthPercent:
          healthPct !== null
            ? {
                value: healthPct,
                state: 'estimated',
                source: 'derived from full-charge vs design capacity',
              }
            : mk<number>(
                null,
                src,
                'Design or full-charge capacity unavailable to estimate battery health.',
              ),
        cycleCount: mk(cycleCount, src, 'Battery controller does not report cycle count.'),
        voltageVolts: mk(voltageVolts, src),
        powerWatts: mk(sysfsBat?.powerWatts ?? null, '/sys/class/power_supply'),
        timeRemainingMinutes: mk(
          siBat?.timeRemaining && siBat.timeRemaining > 0 ? siBat.timeRemaining : null,
          'systeminformation.battery()',
        ),
        manufacturer: mk(sysfsBat?.manufacturer ?? (siBat?.manufacturer || null), src),
        technology: mk(sysfsBat?.technology ?? (siBat?.type || null), src),
        evidence,
        inspectedAt,
      };
    });
  }
}
