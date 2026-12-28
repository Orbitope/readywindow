import { fitOfflineJointBayesianModel } from './offlineBayesian';
import { runSimulationBundle } from './simulator';
import type { MenuProfileId, OfflineHistoryDays, SimulationConfig } from './types';

export const SWEEP_HISTORY_DAYS: OfflineHistoryDays[] = [3, 7, 14, 30];
export const SWEEP_MENU_PROFILES: MenuProfileId[] = ['compact_14', 'longtail_54'];

export interface ScalingSweepRow {
  menuProfile: MenuProfileId;
  /** 0 represents Day-1 Cold-Start (no offline priors loaded). */
  historyDays: 0 | OfflineHistoryDays;
  trainTickets: number;
  paramCount: number;
  fitTimeMs: number | null;
  itemMaeMin: number | null;
  modifierMaeMin: number | null;
  batchBetaMaePp: number | null;
  ci90CoveragePct: number | null;
  longTailItemCount: number;
  missingRawItemsCount: number;
  longTailBayesMaeMin: number | null;
  longTailRawMaeMin: number | null;
  holdoutCleanMaeMin: number | null;
  holdoutRawUnpooledMaeMin: number | null;
  liveShiftMaeMin: number;
  first40MaeMin: number;
  oracleMaeMin: number;
  oracleGapClosedPct: number;
}

export interface ScalingSweepReport {
  cacheKey: string;
  presetId: SimulationConfig['presetId'];
  seed: number;
  rowsByProfile: Record<MenuProfileId, ScalingSweepRow[]>;
  allRows: ScalingSweepRow[];
  totalSweepMs: number;
}

const SWEEP_CACHE = new Map<string, ScalingSweepReport>();

export function getCachedScalingSweep(cacheKey: string): ScalingSweepReport | null {
  return SWEEP_CACHE.get(cacheKey) ?? null;
}

export function getScalingSweepCacheKey(config: SimulationConfig): string {
  return [
    config.presetId,
    config.seed,
    config.totalProspectiveOrders,
    config.baseArrivalRatePerHr,
    config.burstIntensity.toFixed(2),
    config.onlineShare.toFixed(2),
    config.shiftDropFactor.toFixed(2),
    config.cookNoiseMultiplier.toFixed(2),
    config.refireRate.toFixed(3),
    config.kdsBumpNoiseRate.toFixed(3),
    config.prematureBumpRate.toFixed(3),
    config.adversarialRealism ? 1 : 0,
    config.throttleEnabled ? 1 : 0,
    config.pauseThresholdMin,
    config.triggerModel,
    config.quoteQuantile,
  ].join('|');
}

function calcFirstNMae(
  orders: ReturnType<typeof runSimulationBundle>['orders'],
  n: number,
): number {
  const slice = orders.slice(0, Math.min(n, orders.length));
  if (slice.length === 0) return 0;
  return (
    slice.reduce(
      (acc, o) => acc + Math.abs(o.actualDurationMin - o.forecasts.bayesian_queue.p50),
      0,
    ) / slice.length
  );
}

/**
 * Runs a full deterministic comparison sweep across both menu sizes (14 vs 54 SKUs)
 * and all historical lookback lengths (Day-1 Cold-Start + 3d / 7d / 14d / 30d).
 */
export function runScalingSweep(config: SimulationConfig): ScalingSweepReport {
  const cacheKey = getScalingSweepCacheKey(config);
  const cached = SWEEP_CACHE.get(cacheKey);
  if (cached) return cached;

  const t0 = typeof performance !== 'undefined' ? performance.now() : Date.now();
  const rowsByProfile: Record<MenuProfileId, ScalingSweepRow[]> = {
    compact_14: [],
    longtail_54: [],
  };

  for (const menuProfile of SWEEP_MENU_PROFILES) {
    const paramCount = menuProfile === 'longtail_54' ? 63 : 23;

    // 0-day Day-1 Cold-Start baseline
    const cold = runSimulationBundle({
      ...config,
      menuProfile,
      useOfflinePriors: false,
    });
    const oracleMaeMin = cold.benchmarks.oracle.maeMin;

    rowsByProfile[menuProfile].push({
      menuProfile,
      historyDays: 0,
      trainTickets: 0,
      paramCount,
      fitTimeMs: null,
      itemMaeMin: null,
      modifierMaeMin: null,
      batchBetaMaePp: null,
      ci90CoveragePct: null,
      longTailItemCount: menuProfile === 'longtail_54' ? 54 : 14,
      missingRawItemsCount: menuProfile === 'longtail_54' ? 54 : 14,
      longTailBayesMaeMin: null,
      longTailRawMaeMin: null,
      holdoutCleanMaeMin: null,
      holdoutRawUnpooledMaeMin: null,
      liveShiftMaeMin: cold.benchmarks.bayesian_queue.maeMin,
      first40MaeMin: calcFirstNMae(cold.orders, 40),
      oracleMaeMin,
      oracleGapClosedPct: cold.benchmarks.bayesian_queue.oracleGapRecoveredPct,
    });

    // Multi-day offline fits + warm-start live evaluation
    for (const historyDays of SWEEP_HISTORY_DAYS) {
      const offline = fitOfflineJointBayesianModel({
        seed: config.seed,
        historyDays,
        menuProfile,
        cookNoiseMultiplier: config.cookNoiseMultiplier,
        refireRate: config.refireRate,
        kdsBumpNoiseRate: config.kdsBumpNoiseRate,
        prematureBumpRate: config.prematureBumpRate,
        adversarialRealism: config.adversarialRealism,
      });

      const warm = runSimulationBundle(
        {
          ...config,
          menuProfile,
          offlineHistoryDays: historyDays,
          useOfflinePriors: true,
        },
        offline.priorBundle,
      );

      const m = offline.metrics;
      rowsByProfile[menuProfile].push({
        menuProfile,
        historyDays,
        trainTickets: m.trainTickets,
        paramCount: offline.parameters.length,
        fitTimeMs: m.fitTimeMs,
        itemMaeMin: m.itemMaeMin,
        modifierMaeMin: m.modifierMaeMin,
        batchBetaMaePp: m.batchBetaMaePp,
        ci90CoveragePct: m.ci90CoveragePct,
        longTailItemCount: m.longTailItemCount,
        missingRawItemsCount: m.missingRawItemsCount,
        longTailBayesMaeMin: m.longTailItemCount > 0 ? m.longTailBayesMaeMin : null,
        longTailRawMaeMin: m.longTailItemCount > 0 ? m.longTailRawMaeMin : null,
        holdoutCleanMaeMin: m.holdoutCleanMaeMin,
        holdoutRawUnpooledMaeMin: m.holdoutRawUnpooledMaeMin,
        liveShiftMaeMin: warm.benchmarks.bayesian_queue.maeMin,
        first40MaeMin: calcFirstNMae(warm.orders, 40),
        oracleMaeMin: warm.benchmarks.oracle.maeMin,
        oracleGapClosedPct: warm.benchmarks.bayesian_queue.oracleGapRecoveredPct,
      });
    }
  }

  const totalSweepMs = Math.max(
    1,
    (typeof performance !== 'undefined' ? performance.now() : Date.now()) - t0,
  );

  const report: ScalingSweepReport = {
    cacheKey,
    presetId: config.presetId,
    seed: config.seed,
    rowsByProfile,
    allRows: [...rowsByProfile.compact_14, ...rowsByProfile.longtail_54],
    totalSweepMs,
  };

  if (SWEEP_CACHE.size > 16) {
    const oldest = SWEEP_CACHE.keys().next().value;
    if (oldest) SWEEP_CACHE.delete(oldest);
  }
  SWEEP_CACHE.set(cacheKey, report);
  return report;
}

export function buildScalingSweepCsv(sweep: ScalingSweepReport): string {
  const headers = [
    'menu_profile',
    'menu_skus',
    'history_days',
    'train_tickets',
    'fit_time_ms',
    'all_item_mae_min',
    'modifier_mae_min',
    'batch_beta_mae_pp',
    'ci90_coverage_pct',
    'rare_sku_count',
    'rare_sku_bayes_mae_min',
    'rare_sku_raw_mae_min',
    'holdout_bayes_mae_min',
    'holdout_raw_mae_min',
    'live_shift_mae_min',
    'first_40_mae_min',
    'oracle_floor_mae_min',
    'oracle_gap_closed_pct',
  ];

  const lines = [headers.join(',')];
  for (const r of sweep.allRows) {
    lines.push(
      [
        r.menuProfile,
        r.menuProfile === 'longtail_54' ? 54 : 14,
        r.historyDays,
        r.trainTickets,
        r.fitTimeMs !== null ? r.fitTimeMs.toFixed(1) : '',
        r.itemMaeMin !== null ? r.itemMaeMin.toFixed(3) : '',
        r.modifierMaeMin !== null ? r.modifierMaeMin.toFixed(3) : '',
        r.batchBetaMaePp !== null ? r.batchBetaMaePp.toFixed(2) : '',
        r.ci90CoveragePct !== null ? r.ci90CoveragePct.toFixed(1) : '',
        r.longTailItemCount,
        r.longTailBayesMaeMin !== null ? r.longTailBayesMaeMin.toFixed(3) : '',
        r.longTailRawMaeMin !== null ? r.longTailRawMaeMin.toFixed(3) : '',
        r.holdoutCleanMaeMin !== null ? r.holdoutCleanMaeMin.toFixed(3) : '',
        r.holdoutRawUnpooledMaeMin !== null ? r.holdoutRawUnpooledMaeMin.toFixed(3) : '',
        r.liveShiftMaeMin.toFixed(3),
        r.first40MaeMin.toFixed(3),
        r.oracleMaeMin.toFixed(3),
        r.oracleGapClosedPct.toFixed(1),
      ].join(','),
    );
  }
  return lines.join('\n');
}
