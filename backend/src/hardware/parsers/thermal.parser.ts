import { TemperatureSensor } from '../../common/types/hardware.types';

export function parseSensorsJson(stdout: string): TemperatureSensor[] {
  if (!stdout.trim()) return [];
  try {
    const parsed = JSON.parse(stdout) as Record<string, Record<string, unknown>>;
    const sensors: TemperatureSensor[] = [];

    for (const [adapter, chipObj] of Object.entries(parsed)) {
      if (!chipObj || typeof chipObj !== 'object') continue;
      for (const [featureName, featureVal] of Object.entries(chipObj)) {
        if (!featureVal || typeof featureVal !== 'object') continue;
        const metrics = featureVal as Record<string, unknown>;

        let current: number | null = null;
        let high: number | null = null;
        let crit: number | null = null;

        for (const [metricKey, metricVal] of Object.entries(metrics)) {
          if (typeof metricVal !== 'number' || !Number.isFinite(metricVal)) continue;
          if (/^temp\d+_input$/i.test(metricKey)) current = metricVal;
          else if (/^temp\d+_max$/i.test(metricKey)) high = metricVal;
          else if (/^temp\d+_crit$/i.test(metricKey)) crit = metricVal;
        }

        if (current !== null && current > -50 && current < 150) {
          sensors.push({
            id: `${adapter}:${featureName}`,
            label: featureName,
            adapter,
            currentCelsius: Number(current.toFixed(1)),
            highCelsius: high !== null ? Number(high.toFixed(1)) : null,
            criticalCelsius: crit !== null ? Number(crit.toFixed(1)) : null,
            state: 'verified',
          });
        }
      }
    }

    return sensors;
  } catch {
    return [];
  }
}
