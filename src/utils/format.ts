import type { SimulationBundle } from '../engine/types';

/** Format minutes since 17:00 dinner service start as HH:MM (e.g., 17:42) */
export function formatServiceClock(minutesSinceStart: number): string {
  const totalMin = Math.max(0, Math.round(minutesSinceStart));
  const hours = 17 + Math.floor(totalMin / 60);
  const mins = totalMin % 60;
  return `${String(hours).padStart(2, '0')}:${String(mins).padStart(2, '0')}`;
}

export function formatServiceClockSec(minutesSinceStart: number): string {
  const totalSec = Math.max(0, Math.round(minutesSinceStart * 60));
  const hours = 17 + Math.floor(totalSec / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  return `${String(hours).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function formatMin(val: number, decimals = 1): string {
  if (!Number.isFinite(val)) return '—';
  return `${val.toFixed(decimals)}m`;
}

export function formatSignedMin(val: number, decimals = 1): string {
  if (!Number.isFinite(val)) return '—';
  const sign = val > 0.05 ? '+' : '';
  return `${sign}${val.toFixed(decimals)}m`;
}

export function formatPct(val: number, decimals = 1): string {
  if (!Number.isFinite(val)) return '—';
  return `${val.toFixed(decimals)}%`;
}

export function triggerFileDownload(filename: string, content: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function buildTraceJson(bundle: SimulationBundle): string {
  return JSON.stringify(
    {
      schema: 'readywindow.trace.v1',
      deterministicSeed: bundle.config.seed,
      config: bundle.config,
      windows: {
        burstWindowMin: bundle.burstWindowMin,
        shiftDropWindowMin: bundle.shiftDropWindowMin,
        pauseWindows: bundle.pauseWindows,
      },
      benchmarks: bundle.benchmarks,
      noiseDiagnostics: bundle.noiseDiagnostics,
      throttleCounterfactuals: bundle.throttleCounterfactuals,
      posteriorSnapshot: bundle.posteriorSnapshot,
      throughputSeries: bundle.throughputSeries,
      throttledOrders: bundle.throttledOrders,
      orders: bundle.orders,
    },
    null,
    2,
  );
}

export function buildBenchmarkCsv(bundle: SimulationBundle): string {
  const headers = [
    'order_id',
    'order_number',
    'arrived_at_min',
    'completed_at_min',
    'channel',
    'platform',
    'item_count',
    'actual_duration_min',
    'published_quote_min',
    'courier_wait_min',
    'cold_hold_min',
    'static_p50',
    'rolling_mean_p50',
    'item_sum_p50',
    'bayesian_p50',
    'bayesian_p80',
    'bayesian_p90',
    'full_info_p50',
    'full_info_p80',
    'oracle_p50',
    'oracle_p80',
    'governing_station',
    'true_speed',
    'inferred_speed',
    'refire_added_min',
    'kds_bump_delay_min',
    'observed_pos_duration_min',
    'primary_error_cause',
  ];

  const rows = bundle.orders.map((o) =>
    [
      o.orderId,
      o.orderNumber,
      o.arrivedAtMin.toFixed(3),
      o.completedAtMin.toFixed(3),
      o.channel,
      o.platform,
      o.items.reduce((a, i) => a + i.quantity, 0),
      o.actualDurationMin.toFixed(3),
      o.publishedQuoteMin.toFixed(3),
      o.courierWaitMin.toFixed(3),
      o.coldHoldMin.toFixed(3),
      o.forecasts.static.p50.toFixed(3),
      o.forecasts.rolling_mean.p50.toFixed(3),
      o.forecasts.item_sum.p50.toFixed(3),
      o.forecasts.bayesian_queue.p50.toFixed(3),
      o.forecasts.bayesian_queue.p80.toFixed(3),
      o.forecasts.bayesian_queue.p90.toFixed(3),
      o.forecasts.full_info_staffing.p50.toFixed(3),
      o.forecasts.full_info_staffing.p80.toFixed(3),
      o.forecasts.oracle.p50.toFixed(3),
      o.forecasts.oracle.p80.toFixed(3),
      o.groundTruth.governingStation,
      o.groundTruth.trueSpeedAtArrival.toFixed(3),
      (o.forecasts.bayesian_queue.diagnostics?.inferredSpeed ?? 1).toFixed(3),
      o.groundTruth.refireAddedMin.toFixed(3),
      o.groundTruth.kdsBumpDelayMin.toFixed(3),
      o.groundTruth.observedPosDurationMin.toFixed(3),
      `"${o.attribution.primaryCause}"`,
    ].join(','),
  );

  return [headers.join(','), ...rows].join('\n');
}
