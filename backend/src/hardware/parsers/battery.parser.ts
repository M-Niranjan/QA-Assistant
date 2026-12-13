export interface SysfsBatteryRaw {
  capacity?: string;
  status?: string;
  energyFullDesign?: string;
  energyFull?: string;
  chargeFullDesign?: string;
  chargeFull?: string;
  voltageMinDesign?: string;
  voltageNow?: string;
  powerNow?: string;
  currentNow?: string;
  cycleCount?: string;
  manufacturer?: string;
  technology?: string;
  acOnline?: string;
}

export interface ParsedSysfsBattery {
  percent: number | null;
  status: 'charging' | 'discharging' | 'full' | 'not_charging' | 'unknown';
  acConnected: boolean | null;
  designCapacityWh: number | null;
  fullChargeCapacityWh: number | null;
  healthPercent: number | null;
  cycleCount: number | null;
  voltageVolts: number | null;
  powerWatts: number | null;
  manufacturer: string | null;
  technology: string | null;
}

function parseIntOrNull(raw: string | undefined): number | null {
  if (!raw) return null;
  const val = parseInt(raw.trim(), 10);
  return Number.isFinite(val) ? val : null;
}

export function parseSysfsBattery(raw: SysfsBatteryRaw): ParsedSysfsBattery {
  const percent = parseIntOrNull(raw.capacity);
  const rawStatus = (raw.status ?? '').trim().toLowerCase();
  let status: ParsedSysfsBattery['status'] = 'unknown';
  if (rawStatus === 'charging') status = 'charging';
  else if (rawStatus === 'discharging') status = 'discharging';
  else if (rawStatus === 'full') status = 'full';
  else if (rawStatus === 'not charging') status = 'not_charging';

  const acOnline = parseIntOrNull(raw.acOnline);
  const acConnected = acOnline !== null ? acOnline === 1 : null;

  const energyDesignUwh = parseIntOrNull(raw.energyFullDesign);
  const energyFullUwh = parseIntOrNull(raw.energyFull);
  const chargeDesignUah = parseIntOrNull(raw.chargeFullDesign);
  const chargeFullUah = parseIntOrNull(raw.chargeFull);
  const voltageDesignUv = parseIntOrNull(raw.voltageMinDesign) ?? parseIntOrNull(raw.voltageNow);

  let designCapacityWh: number | null = null;
  let fullChargeCapacityWh: number | null = null;

  if (energyDesignUwh !== null && energyFullUwh !== null && energyDesignUwh > 0) {
    designCapacityWh = Number((energyDesignUwh / 1_000_000).toFixed(2));
    fullChargeCapacityWh = Number((energyFullUwh / 1_000_000).toFixed(2));
  } else if (
    chargeDesignUah !== null &&
    chargeFullUah !== null &&
    voltageDesignUv !== null &&
    chargeDesignUah > 0 &&
    voltageDesignUv > 0
  ) {
    designCapacityWh = Number(((chargeDesignUah * voltageDesignUv) / 1e12).toFixed(2));
    fullChargeCapacityWh = Number(((chargeFullUah * voltageDesignUv) / 1e12).toFixed(2));
  }

  let healthPercent: number | null = null;
  if (designCapacityWh !== null && fullChargeCapacityWh !== null && designCapacityWh > 0) {
    healthPercent = Number(Math.min(100, (fullChargeCapacityWh / designCapacityWh) * 100).toFixed(1));
  }

  const voltageNowUv = parseIntOrNull(raw.voltageNow);
  const voltageVolts = voltageNowUv !== null ? Number((voltageNowUv / 1_000_000).toFixed(2)) : null;

  const powerNowUw = parseIntOrNull(raw.powerNow);
  const currentNowUa = parseIntOrNull(raw.currentNow);
  let powerWatts: number | null = null;
  if (powerNowUw !== null) {
    powerWatts = Number((powerNowUw / 1_000_000).toFixed(2));
  } else if (currentNowUa !== null && voltageNowUv !== null) {
    powerWatts = Number(((currentNowUa * voltageNowUv) / 1e12).toFixed(2));
  }

  const cycleCountRaw = parseIntOrNull(raw.cycleCount);
  const cycleCount = cycleCountRaw !== null && cycleCountRaw >= 0 ? cycleCountRaw : null;

  return {
    percent,
    status,
    acConnected,
    designCapacityWh,
    fullChargeCapacityWh,
    healthPercent,
    cycleCount,
    voltageVolts,
    powerWatts,
    manufacturer: raw.manufacturer?.trim() || null,
    technology: raw.technology?.trim() || null,
  };
}
