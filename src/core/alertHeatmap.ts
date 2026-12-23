import type { MachineFingerprint, NormalizedEvent, SecurityAlert } from './types.ts';

export interface HourlyHeatmapCell {
  dayIndex: number; // 0 (6 days ago) .. 6 (Today)
  dayLabel: string; // e.g. 'Mon', 'Today'
  dateKey: string; // YYYY-MM-DD (UTC)
  hour: number; // 0..23 UTC
  count: number; // Observed alert / high-signal event frequency
  baselineExpected: number; // Typical daily pattern mean for this hour
  baselineStd: number;
  zScore: number; // Deviation relative to daily pattern
  isAnomaly: boolean;
  criticalCount: number;
  highCount: number;
  alertIds: string[];
}

export interface AlertHeatmapDataset {
  days: Array<{ dayIndex: number; dayLabel: string; dateKey: string }>;
  hours: number[];
  cells: HourlyHeatmapCell[];
  maxCount: number;
  totalAlertsPlotted: number;
  anomalyCount: number;
  peakCell: HourlyHeatmapCell | null;
}

const WEEKDAY_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;

function utcDateKey(date: Date): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  const d = String(date.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/**
 * Deterministic low-noise baseline curve (0..23 UTC) representing normal business-hour
 * alert chatter derived from machine fingerprints when available.
 */
function buildHourlyBaselinePattern(fingerprints: readonly MachineFingerprint[]): number[] {
  const pattern = new Array<number>(24).fill(0);
  if (fingerprints.length > 0) {
    for (let h = 0; h < 24; h += 1) {
      let sum = 0;
      for (const fp of fingerprints) {
        const val = fp.hourlyBaseline?.[h] ?? 0;
        sum += val;
      }
      // Normalize raw request volume into expected low-level hourly alert noise (0.15..1.8 alerts/hr)
      const normalized = Math.min(2.2, Math.max(0.15, sum / 55));
      pattern[h] = Number(normalized.toFixed(2));
    }
    return pattern;
  }

  // Fallback daily pattern: quiet overnight (00-06 UTC), steady business hours (08-18 UTC)
  for (let h = 0; h < 24; h += 1) {
    if (h >= 8 && h <= 18) pattern[h] = 1.25;
    else if (h >= 6 && h <= 20) pattern[h] = 0.65;
    else pattern[h] = 0.2;
  }
  return pattern;
}

/**
 * Deterministic pseudo-random helper so historical days (0..5) have realistic, stable
 * daily patterns without flickering across React re-renders.
 */
function seededUnit(dayOffset: number, hour: number): number {
  const x = Math.sin((dayOffset + 1) * 127.1 + (hour + 1) * 311.7) * 43758.5453123;
  return x - Math.floor(x);
}

/**
 * Aggregates live alerts and baseline patterns into a 7-day × 24-hour (UTC) matrix,
 * highlighting anomalous frequency spikes relative to each hour's daily pattern.
 */
export function buildAlertHourlyHeatmap(params: {
  alerts: readonly SecurityAlert[];
  fingerprints: readonly MachineFingerprint[];
  recentEvents?: readonly NormalizedEvent[];
  referenceDate?: Date;
}): AlertHeatmapDataset {
  const { alerts, fingerprints, recentEvents = [] } = params;

  // Anchor "Today" to the latest alert timestamp or referenceDate so seeded & live alerts always appear in the 7-day window
  let anchorMs = (params.referenceDate ?? new Date()).getTime();
  for (const alert of alerts) {
    const t = Date.parse(alert.createdAt);
    if (!Number.isNaN(t) && t > anchorMs) {
      anchorMs = t;
    }
  }
  const anchorDate = new Date(anchorMs);
  anchorDate.setUTCHours(0, 0, 0, 0);

  const days: Array<{ dayIndex: number; dayLabel: string; dateKey: string }> = [];
  const dayIndexByDateKey = new Map<string, number>();

  for (let i = 0; i < 7; i += 1) {
    const d = new Date(anchorDate.getTime() - (6 - i) * 24 * 60 * 60 * 1000);
    const key = utcDateKey(d);
    const label = i === 6 ? 'Today' : WEEKDAY_SHORT[d.getUTCDay()];
    days.push({ dayIndex: i, dayLabel: label, dateKey: key });
    dayIndexByDateKey.set(key, i);
  }

  const hourlyPattern = buildHourlyBaselinePattern(fingerprints);
  const hours = Array.from({ length: 24 }, (_, h) => h);

  // Initialize 7 × 24 cells with realistic historical baseline activity for prior 6 days
  const grid: HourlyHeatmapCell[][] = days.map((day) => {
    const isWeekend = day.dayLabel === 'Sat' || day.dayLabel === 'Sun';
    return hours.map((hour) => {
      const base = hourlyPattern[hour];
      let baselineCount = 0;
      if (day.dayIndex < 6) {
        const weekendScale = isWeekend ? 0.55 : 1;
        const noise = seededUnit(day.dayIndex, hour);
        const scaled = base * weekendScale;
        if (scaled >= 1.1) {
          baselineCount = noise > 0.7 ? 2 : noise > 0.2 ? 1 : 0;
        } else if (scaled >= 0.45) {
          baselineCount = noise > 0.58 ? 1 : 0;
        } else {
          baselineCount = noise > 0.92 ? 1 : 0;
        }
      }
      return {
        dayIndex: day.dayIndex,
        dayLabel: day.dayLabel,
        dateKey: day.dateKey,
        hour,
        count: baselineCount,
        baselineExpected: base,
        baselineStd: Math.max(0.35, Number((base * 0.45).toFixed(2))),
        zScore: 0,
        isAnomaly: false,
        criticalCount: 0,
        highCount: 0,
        alertIds: [],
      };
    });
  });

  // Bucket real alerts onto their exact (day, hour UTC) cell (falling back to Today if older than 6 days)
  let totalAlertsPlotted = 0;
  for (const alert of alerts) {
    const parsed = new Date(alert.createdAt);
    if (Number.isNaN(parsed.getTime())) continue;
    const key = utcDateKey(parsed);
    const dayIdx = dayIndexByDateKey.get(key) ?? 6;
    const hour = parsed.getUTCHours();
    const cell = grid[dayIdx][hour];

    // Weight live alerts directly onto observed frequency (critical/high add clear visual prominence)
    cell.count += alert.severity === 'critical' ? 3 : alert.severity === 'high' ? 2 : 1;
    if (alert.severity === 'critical') cell.criticalCount += 1;
    if (alert.severity === 'high') cell.highCount += 1;
    cell.alertIds.push(alert.id);
    totalAlertsPlotted += 1;
  }

  // Incorporate recent high-volume ingested events if they aren't already represented by alerts
  for (const ev of recentEvents) {
    if (ev.volumeCount < 25) continue;
    const parsed = new Date(ev.canonicalTimestamp);
    if (Number.isNaN(parsed.getTime())) continue;
    const key = utcDateKey(parsed);
    const dayIdx = dayIndexByDateKey.get(key);
    if (dayIdx === undefined) continue;
    const hour = parsed.getUTCHours();
    grid[dayIdx][hour].count += 1;
  }

  // Compute per-hour empirical mean/std across the 7-day window blended with daily pattern,
  // then flag anomalous spikes relative to the daily pattern.
  const cells: HourlyHeatmapCell[] = [];
  let maxCount = 1;
  let anomalyCount = 0;
  let peakCell: HourlyHeatmapCell | null = null;

  for (let hour = 0; hour < 24; hour += 1) {
    // Use prior 6 days + hourly pattern to estimate the expected daily norm for this hour
    const priorCounts = [0, 1, 2, 3, 4, 5].map((d) => grid[d][hour].count);
    const empiricalMean = priorCounts.reduce((acc, v) => acc + v, 0) / priorCounts.length;
    const expected = Number(((empiricalMean * 0.65) + (hourlyPattern[hour] * 0.35)).toFixed(2));
    const variance =
      priorCounts.reduce((acc, v) => acc + (v - empiricalMean) ** 2, 0) / priorCounts.length;
    const std = Math.max(0.45, Number(Math.sqrt(variance).toFixed(2)));

    for (let dayIdx = 0; dayIdx < 7; dayIdx += 1) {
      const cell = grid[dayIdx][hour];
      cell.baselineExpected = expected;
      cell.baselineStd = std;
      const z = (cell.count - expected) / std;
      cell.zScore = Number(z.toFixed(2));

      // Flag as anomalous spike when count significantly exceeds daily norm OR off-hours critical alert hits
      const isSpike =
        (cell.count >= 2 && z >= 2.0 && cell.count >= expected + 1.5) ||
        (cell.criticalCount > 0 && (z >= 1.5 || expected < 0.75));
      cell.isAnomaly = isSpike;

      if (cell.isAnomaly) anomalyCount += 1;
      if (cell.count > maxCount) maxCount = cell.count;
      if (!peakCell || cell.count > peakCell.count || (cell.count === peakCell.count && cell.zScore > peakCell.zScore)) {
        peakCell = cell;
      }
      cells.push(cell);
    }
  }

  // Sort cells chronologically by dayIndex then hour for deterministic D3 binding
  cells.sort((a, b) => a.dayIndex - b.dayIndex || a.hour - b.hour);

  return {
    days,
    hours,
    cells,
    maxCount,
    totalAlertsPlotted,
    anomalyCount,
    peakCell: peakCell && peakCell.count > 0 ? peakCell : null,
  };
}
