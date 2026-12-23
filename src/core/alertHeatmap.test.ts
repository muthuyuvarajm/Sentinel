import test from 'node:test';
import assert from 'node:assert/strict';
import { buildAlertHourlyHeatmap } from './alertHeatmap';
import { SentinelEngineStore } from './store';

test('buildAlertHourlyHeatmap produces 7x24 matrix and flags off-hours critical spikes as anomalies', () => {
  const store = new SentinelEngineStore({ storageFilePath: null });
  const snap = store.getSnapshot();

  const dataset = buildAlertHourlyHeatmap({
    alerts: snap.alerts,
    fingerprints: snap.fingerprints,
    recentEvents: snap.recentEvents,
  });

  assert.equal(dataset.days.length, 7);
  assert.equal(dataset.hours.length, 24);
  assert.equal(dataset.cells.length, 168);
  assert.equal(dataset.totalAlertsPlotted, snap.alerts.length);
  assert.ok(dataset.anomalyCount >= 1, 'Expected at least one anomalous spike from seeded alerts');
  assert.ok(dataset.peakCell && dataset.peakCell.count >= 2);
});

test('buildAlertHourlyHeatmap highlights newly ingested off-hours burst at 03:00 UTC', () => {
  const store = new SentinelEngineStore({ storageFilePath: null });
  const today03 = new Date();
  today03.setUTCHours(3, 15, 0, 0);

  // Trigger a honey trap so a fresh critical alert lands in the current day/hour
  const trap = store.getSnapshot().honeyTraps[0];
  store.triggerHoneyTrap(trap.id, '198.51.100.99');

  const snap = store.getSnapshot();
  const dataset = buildAlertHourlyHeatmap({
    alerts: snap.alerts,
    fingerprints: snap.fingerprints,
    recentEvents: snap.recentEvents,
    referenceDate: today03,
  });

  const anomalousCells = dataset.cells.filter((c) => c.isAnomaly);
  assert.ok(anomalousCells.length >= 1);
  assert.ok(
    anomalousCells.some((c) => c.alertIds.length > 0 && c.zScore > 0),
    'Anomalous cell should link back to actual alert IDs with positive z-score',
  );
});
