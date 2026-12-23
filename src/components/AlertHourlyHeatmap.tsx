import { useEffect, useMemo, useRef, useState } from 'react';
import * as d3 from 'd3';
import { Activity, AlertTriangle, Clock, X } from 'lucide-react';
import type { MachineFingerprint, NormalizedEvent, SecurityAlert } from '../core/types';
import {
  buildAlertHourlyHeatmap,
  type HourlyHeatmapCell,
} from '../core/alertHeatmap';

interface AlertHourlyHeatmapProps {
  alerts: readonly SecurityAlert[];
  fingerprints: readonly MachineFingerprint[];
  recentEvents?: readonly NormalizedEvent[];
  selectedCell: HourlyHeatmapCell | null;
  onSelectCell: (cell: HourlyHeatmapCell | null) => void;
}

interface TooltipState {
  cell: HourlyHeatmapCell;
  x: number;
  y: number;
}

function formatHourRangeUtc(hour: number): string {
  const hh = String(hour).padStart(2, '0');
  return `${hh}:00–${hh}:59 UTC`;
}

function readThemePalette(): {
  isDark: boolean;
  zeroFill: string;
  lowFill: string;
  midFill: string;
  highFill: string;
  anomalyStroke: string;
  anomalyMarker: string;
  selectedStroke: string;
  cellStroke: string;
  axisText: string;
  axisMuted: string;
} {
  if (typeof window === 'undefined') {
    return {
      isDark: false,
      zeroFill: '#EFECE6',
      lowFill: '#DBEAFE',
      midFill: '#3B82F6',
      highFill: '#1D4ED8',
      anomalyStroke: '#DC2626',
      anomalyMarker: '#DC2626',
      selectedStroke: '#0F172A',
      cellStroke: '#E2DED6',
      axisText: '#334155',
      axisMuted: '#64748B',
    };
  }

  const root = document.documentElement;
  const isDark = root.classList.contains('dark');
  const styles = window.getComputedStyle(root);
  const accent = styles.getPropertyValue('--sentinel-accent').trim() || '#2563EB';
  const crit = styles.getPropertyValue('--sentinel-crit').trim() || '#DC2626';
  const ink = styles.getPropertyValue('--sentinel-ink').trim() || (isDark ? '#F8FAFC' : '#0F172A');
  const muted =
    styles.getPropertyValue('--sentinel-ink-muted').trim() || (isDark ? '#94A3B8' : '#64748B');

  if (isDark) {
    return {
      isDark: true,
      zeroFill: '#1E2533',
      lowFill: '#1D3557',
      midFill: '#2563EB',
      highFill: '#60A5FA',
      anomalyStroke: crit,
      anomalyMarker: '#FCA5A5',
      selectedStroke: ink,
      cellStroke: '#2B3548',
      axisText: '#CBD5E1',
      axisMuted: muted,
    };
  }

  return {
    isDark: false,
    zeroFill: '#F1EFEA',
    lowFill: '#DBEAFE',
    midFill: '#60A5FA',
    highFill: accent,
    anomalyStroke: crit,
    anomalyMarker: '#DC2626',
    selectedStroke: ink,
    cellStroke: '#E5E1D8',
    axisText: '#334155',
    axisMuted: muted,
  };
}

export function AlertHourlyHeatmap({
  alerts,
  fingerprints,
  recentEvents = [],
  selectedCell,
  onSelectCell,
}: AlertHourlyHeatmapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [containerWidth, setContainerWidth] = useState<number>(840);
  const [themeRevision, setThemeRevision] = useState<number>(0);
  const [tooltip, setTooltip] = useState<TooltipState | null>(null);

  const dataset = useMemo(
    () =>
      buildAlertHourlyHeatmap({
        alerts,
        fingerprints,
        recentEvents,
      }),
    [alerts, fingerprints, recentEvents],
  );

  // Track responsive container width via ResizeObserver
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const updateWidth = () => {
      const nextWidth = Math.max(520, Math.floor(el.getBoundingClientRect().width));
      setContainerWidth(nextWidth);
    };

    updateWidth();
    if (typeof ResizeObserver === 'undefined') {
      window.addEventListener('resize', updateWidth);
      return () => window.removeEventListener('resize', updateWidth);
    }

    const observer = new ResizeObserver(updateWidth);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  // Re-sync D3 fills whenever dark mode or high-contrast class changes on <html>
  useEffect(() => {
    if (typeof MutationObserver === 'undefined') return;
    const observer = new MutationObserver(() => {
      setThemeRevision((rev) => rev + 1);
    });
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['class'],
    });
    return () => observer.disconnect();
  }, []);

  // Render D3 7-day × 24-hour SVG heatmap
  useEffect(() => {
    const svgNode = svgRef.current;
    if (!svgNode) return;

    const palette = readThemePalette();
    const margin = { top: 10, right: 14, bottom: 28, left: 54 };
    const totalWidth = containerWidth;
    const innerWidth = Math.max(420, totalWidth - margin.left - margin.right);
    const rowHeight = 24;
    const innerHeight = dataset.days.length * rowHeight;
    const totalHeight = innerHeight + margin.top + margin.bottom;

    const svg = d3.select(svgNode);
    svg.selectAll('*').remove();
    svg
      .attr('viewBox', `0 0 ${totalWidth} ${totalHeight}`)
      .attr('width', '100%')
      .attr('height', totalHeight);

    const rootG = svg
      .append('g')
      .attr('transform', `translate(${margin.left},${margin.top})`);

    const xScale = d3
      .scaleBand<number>()
      .domain(dataset.hours)
      .range([0, innerWidth])
      .paddingInner(0.14)
      .paddingOuter(0.04);

    const yScale = d3
      .scaleBand<string>()
      .domain(dataset.days.map((d) => d.dateKey))
      .range([0, innerHeight])
      .paddingInner(0.16)
      .paddingOuter(0.05);

    const dayLabelByKey = new Map(dataset.days.map((d) => [d.dateKey, d.dayLabel]));

    const colorInterpolator = d3.interpolateRgbBasis([
      palette.lowFill,
      palette.midFill,
      palette.highFill,
    ]);

    const fillForCell = (cell: HourlyHeatmapCell): string => {
      if (cell.count <= 0) return palette.zeroFill;
      const ratio = Math.min(1, Math.max(0.12, cell.count / Math.max(1, dataset.maxCount)));
      if (cell.isAnomaly) {
        return palette.isDark
          ? d3.interpolateRgb('#7F1D1D', '#EF4444')(Math.min(1, ratio + 0.15))
          : d3.interpolateRgb('#FCA5A5', '#DC2626')(Math.min(1, ratio + 0.1));
      }
      return colorInterpolator(ratio);
    };

    // X-Axis (every 2 hours for clean scanability)
    const xAxis = d3
      .axisBottom<number>(xScale)
      .tickValues([0, 2, 4, 6, 8, 10, 12, 14, 16, 18, 20, 22])
      .tickFormat((h) => `${String(h).padStart(2, '0')}h`)
      .tickSize(0)
      .tickPadding(8);

    const xAxisG = rootG
      .append('g')
      .attr('transform', `translate(0,${innerHeight})`)
      .call(xAxis);

    xAxisG.select('.domain').remove();
    xAxisG
      .selectAll<SVGTextElement, number>('text')
      .attr('fill', palette.axisMuted)
      .style('font-size', '10.5px')
      .style('font-family', 'ui-monospace, SFMono-Regular, Menlo, monospace');

    // Y-Axis (7 days, bottom row highlighted as Today)
    const yAxis = d3
      .axisLeft<string>(yScale)
      .tickFormat((dateKey) => dayLabelByKey.get(dateKey) ?? dateKey)
      .tickSize(0)
      .tickPadding(8);

    const yAxisG = rootG.append('g').call(yAxis);
    yAxisG.select('.domain').remove();
    yAxisG
      .selectAll<SVGTextElement, string>('text')
      .attr('fill', (dateKey) =>
        dayLabelByKey.get(dateKey) === 'Today' ? palette.selectedStroke : palette.axisText,
      )
      .style('font-size', '11px')
      .style('font-weight', (dateKey) => (dayLabelByKey.get(dateKey) === 'Today' ? '700' : '500'))
      .style('font-family', 'ui-monospace, SFMono-Regular, Menlo, monospace');

    const cellGroups = rootG
      .selectAll<SVGGElement, HourlyHeatmapCell>('g.heatmap-cell')
      .data(dataset.cells, (d) => `${d.dateKey}:${d.hour}`)
      .join('g')
      .attr('class', 'heatmap-cell')
      .attr('transform', (d) => `translate(${xScale(d.hour) ?? 0},${yScale(d.dateKey) ?? 0})`)
      .attr('role', 'button')
      .attr('tabindex', 0)
      .attr('aria-label', (d) => {
        const spikeNote = d.isAnomaly ? ', anomalous spike' : '';
        return `${d.dayLabel} ${formatHourRangeUtc(d.hour)}: frequency ${d.count}, baseline ${d.baselineExpected.toFixed(1)}, z-score ${d.zScore.toFixed(1)}${spikeNote}`;
      })
      .style('cursor', 'pointer');

    const bw = Math.max(8, xScale.bandwidth());
    const bh = Math.max(12, yScale.bandwidth());

    cellGroups
      .append('rect')
      .attr('width', bw)
      .attr('height', bh)
      .attr('rx', 3)
      .attr('ry', 3)
      .attr('fill', (d) => fillForCell(d))
      .attr('stroke', (d) => {
        const isSelected =
          selectedCell?.dateKey === d.dateKey && selectedCell?.hour === d.hour;
        if (isSelected) return palette.selectedStroke;
        if (d.isAnomaly) return palette.anomalyStroke;
        return palette.cellStroke;
      })
      .attr('stroke-width', (d) => {
        const isSelected =
          selectedCell?.dateKey === d.dateKey && selectedCell?.hour === d.hour;
        if (isSelected) return 2.2;
        if (d.isAnomaly) return 1.75;
        return 0.75;
      });

    // Non-hue-only anomaly spike marker: high-contrast corner diamond inside anomalous cells
    cellGroups
      .filter((d) => d.isAnomaly)
      .append('polygon')
      .attr('points', () => {
        const cx = bw / 2;
        const cy = bh / 2;
        const r = Math.min(3.6, bw * 0.24, bh * 0.24);
        return `${cx},${cy - r} ${cx + r},${cy} ${cx},${cy + r} ${cx - r},${cy}`;
      })
      .attr('fill', '#FFFFFF')
      .attr('stroke', palette.anomalyStroke)
      .attr('stroke-width', 0.9)
      .style('pointer-events', 'none');

    // Interactive hover, focus, and click-to-filter handlers
    cellGroups
      .on('mouseenter', function (_event, d) {
        const cx = margin.left + (xScale(d.hour) ?? 0) + bw / 2;
        const cy = margin.top + (yScale(d.dateKey) ?? 0);
        setTooltip({ cell: d, x: cx, y: cy });
      })
      .on('focus', function (_event, d) {
        const cx = margin.left + (xScale(d.hour) ?? 0) + bw / 2;
        const cy = margin.top + (yScale(d.dateKey) ?? 0);
        setTooltip({ cell: d, x: cx, y: cy });
      })
      .on('mouseleave', () => setTooltip(null))
      .on('blur', () => setTooltip(null))
      .on('click', (_event, d) => {
        const isSame =
          selectedCell?.dateKey === d.dateKey && selectedCell?.hour === d.hour;
        onSelectCell(isSame ? null : d);
      })
      .on('keydown', (event: KeyboardEvent, d) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          const isSame =
            selectedCell?.dateKey === d.dateKey && selectedCell?.hour === d.hour;
          onSelectCell(isSame ? null : d);
        }
      });
  }, [containerWidth, dataset, onSelectCell, selectedCell, themeRevision]);

  const peakLabel = dataset.peakCell
    ? `${dataset.peakCell.dayLabel} · ${String(dataset.peakCell.hour).padStart(2, '0')}:00 UTC`
    : 'None';

  return (
    <section
      data-testid="alert-hourly-heatmap"
      aria-label="Hourly Alert Frequency and Anomaly Spike Heatmap"
      className="window-suede rounded-lg p-5 space-y-4"
    >
      {/* Header & Tabular Summary Metrics */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
        <div className="space-y-0.5">
          <div className="flex flex-wrap items-center gap-2">
            <Activity className="w-4 h-4 text-[var(--sentinel-accent)] shrink-0" aria-hidden="true" />
            <h2 className="font-title text-base font-semibold text-[var(--sentinel-ink)]">
              Hourly Alert Frequency &amp; Anomaly Spikes (UTC)
            </h2>
          </div>
          <p className="text-xs text-[var(--sentinel-ink-secondary)]">
            7-day × 24-hour alert intensity compared against daily behavioral baselines. Click any
            hour cell to filter the alert queue.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs shrink-0">
          <div className="flex items-baseline gap-1.5">
            <span className="text-[var(--sentinel-ink-muted)]">Anomalous spikes</span>
            <span
              data-testid="heatmap-anomaly-count"
              className={`font-mono font-bold tabular-nums ${
                dataset.anomalyCount > 0
                  ? 'text-[var(--sentinel-crit)]'
                  : 'text-[var(--sentinel-teal)]'
              }`}
            >
              {dataset.anomalyCount}
            </span>
          </div>
          <div className="flex items-baseline gap-1.5">
            <span className="text-[var(--sentinel-ink-muted)]">Peak window</span>
            <span
              data-testid="heatmap-peak-window"
              className="font-mono font-semibold tabular-nums text-[var(--sentinel-ink)]"
            >
              {peakLabel}
            </span>
          </div>
          <div className="flex items-baseline gap-1.5">
            <span className="text-[var(--sentinel-ink-muted)]">Plotted alerts</span>
            <span className="font-mono font-semibold tabular-nums text-[var(--sentinel-ink)]">
              {dataset.totalAlertsPlotted}
            </span>
          </div>
        </div>
      </div>

      {/* Active Cell Filter Notice */}
      {selectedCell && (
        <div
          role="status"
          data-testid="heatmap-active-filter"
          className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-md bg-[var(--sentinel-accent-soft)] border border-[var(--sentinel-accent)]/35 text-xs"
        >
          <div className="flex flex-wrap items-center gap-2 text-[var(--sentinel-accent-soft-ink)]">
            <Clock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span className="font-semibold">
              Filtered to {selectedCell.dayLabel} ({selectedCell.dateKey}) ·{' '}
              {formatHourRangeUtc(selectedCell.hour)}
            </span>
            <span className="font-mono tabular-nums opacity-85">
              · {selectedCell.alertIds.length} alert{selectedCell.alertIds.length === 1 ? '' : 's'}
              {selectedCell.isAnomaly ? ` · Anomaly (z=${selectedCell.zScore.toFixed(1)}σ)` : ''}
            </span>
          </div>
          <button
            type="button"
            onClick={() => onSelectCell(null)}
            data-testid="heatmap-clear-filter-btn"
            className="inline-flex items-center gap-1 font-semibold text-[var(--sentinel-accent-soft-ink)] hover:underline cursor-pointer shrink-0"
          >
            <X className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Clear hour filter</span>
          </button>
        </div>
      )}

      {/* D3 Responsive SVG Canvas + Floating Inspection Tooltip */}
      <div ref={containerRef} className="relative w-full overflow-x-auto">
        <div className="min-w-[520px] relative">
          <svg
            ref={svgRef}
            data-testid="alert-hourly-heatmap-svg"
            className="block w-full select-none"
          />

          {tooltip && (
            <div
              role="tooltip"
              data-testid="heatmap-tooltip"
              style={{
                left: `${Math.min(Math.max(tooltip.x, 125), containerWidth - 135)}px`,
                top: `${Math.max(0, tooltip.y - 6)}px`,
              }}
              className="pointer-events-none absolute z-20 -translate-x-1/2 -translate-y-full w-60 rounded-md border border-[var(--sentinel-border)] bg-[var(--sentinel-suede)] shadow-lg p-2.5 text-xs space-y-1"
            >
              <div className="flex items-center justify-between gap-2 font-mono text-[11px] text-[var(--sentinel-ink-muted)]">
                <span>
                  {tooltip.cell.dayLabel} · {tooltip.cell.dateKey}
                </span>
                <span className="tabular-nums">{formatHourRangeUtc(tooltip.cell.hour)}</span>
              </div>
              <div className="flex items-baseline justify-between gap-2">
                <span className="font-semibold text-[var(--sentinel-ink)]">
                  Intensity: <span className="font-mono tabular-nums">{tooltip.cell.count}</span>
                </span>
                <span className="font-mono tabular-nums text-[11px] text-[var(--sentinel-ink-secondary)]">
                  Norm {tooltip.cell.baselineExpected.toFixed(1)} · z={tooltip.cell.zScore >= 0 ? '+' : ''}
                  {tooltip.cell.zScore.toFixed(1)}σ
                </span>
              </div>
              {tooltip.cell.isAnomaly && (
                <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[var(--sentinel-crit)]">
                  <AlertTriangle className="w-3 h-3 shrink-0" aria-hidden="true" />
                  <span>Anomalous spike vs. daily pattern</span>
                </div>
              )}
              <div className="text-[11px] text-[var(--sentinel-ink-secondary)] font-mono tabular-nums">
                {tooltip.cell.alertIds.length > 0
                  ? `${tooltip.cell.alertIds.length} alert${tooltip.cell.alertIds.length === 1 ? '' : 's'} (${tooltip.cell.criticalCount} critical · ${tooltip.cell.highCount} high)`
                  : 'Baseline background activity only'}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Compact Legend (Color Intensity + Explicit Anomaly Diamond Marker) */}
      <div className="pt-2 border-t border-[var(--sentinel-divider)] flex flex-wrap items-center justify-between gap-3 text-[11px] text-[var(--sentinel-ink-muted)]">
        <div className="flex flex-wrap items-center gap-4">
          <div className="inline-flex items-center gap-1.5">
            <span>Low</span>
            <span className="inline-block w-3.5 h-3 rounded-xs bg-[#F1EFEA] dark:bg-[#1E2533] border border-[var(--sentinel-border)]" />
            <span className="inline-block w-3.5 h-3 rounded-xs bg-[#DBEAFE] dark:bg-[#1D3557]" />
            <span className="inline-block w-3.5 h-3 rounded-xs bg-[#60A5FA] dark:bg-[#2563EB]" />
            <span className="inline-block w-3.5 h-3 rounded-xs bg-[var(--sentinel-accent)] dark:bg-[#60A5FA]" />
            <span>High frequency</span>
          </div>

          <div className="inline-flex items-center gap-1.5 font-medium text-[var(--sentinel-crit)]">
            <span className="relative inline-flex items-center justify-center w-4 h-3.5 rounded-xs bg-[#DC2626] border border-[#DC2626]">
              <span className="block w-1.5 h-1.5 bg-white rotate-45" />
            </span>
            <span>Anomalous spike (z ≥ 2.0σ or off-hours critical)</span>
          </div>
        </div>

        <span className="font-mono">UTC 24-hour clock</span>
      </div>
    </section>
  );
}
