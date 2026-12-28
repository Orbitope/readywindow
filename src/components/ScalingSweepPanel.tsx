import { Download } from 'lucide-react';
import { Fragment, useEffect, useMemo, useRef, useState } from 'react';
import {
  buildScalingSweepCsv,
  getCachedScalingSweep,
  getScalingSweepCacheKey,
  runScalingSweep,
  SWEEP_HISTORY_DAYS,
  type ScalingSweepReport,
  type ScalingSweepRow,
} from '../engine/scalingSweep';
import type { MenuProfileId, OfflineHistoryDays, SimulationConfig } from '../engine/types';
import { formatMin, formatPct, triggerFileDownload } from '../utils/format';

interface ScalingSweepPanelProps {
  config: SimulationConfig;
  activeMenuProfile: MenuProfileId;
  activeHistoryDays: OfflineHistoryDays;
  useOfflinePriors: boolean;
  onSelectConfigPoint: (
    menuProfile: MenuProfileId,
    historyDays: 0 | OfflineHistoryDays,
  ) => void;
}

const ALL_HORIZONS: (0 | OfflineHistoryDays)[] = [0, 3, 7, 14, 30];

export function ScalingSweepPanel({
  config,
  activeMenuProfile,
  activeHistoryDays,
  useOfflinePriors,
  onSelectConfigPoint,
}: ScalingSweepPanelProps) {
  const [offlineChartMode, setOfflineChartMode] = useState<'item' | 'holdout'>('item');
  const [liveChartMode, setLiveChartMode] = useState<'full' | 'first40'>('full');
  const [hoveredOfflineIdx, setHoveredOfflineIdx] = useState<number | null>(null);
  const [hoveredLiveIdx, setHoveredLiveIdx] = useState<number | null>(null);

  const cacheKey = getScalingSweepCacheKey(config);
  const configRef = useRef(config);
  configRef.current = config;

  const [sweep, setSweep] = useState<ScalingSweepReport | null>(() =>
    getCachedScalingSweep(cacheKey),
  );
  const [isComputing, setIsComputing] = useState<boolean>(
    () => getCachedScalingSweep(cacheKey) === null,
  );

  useEffect(() => {
    const hit = getCachedScalingSweep(cacheKey);
    if (hit) {
      setSweep(hit);
      setIsComputing(false);
      return;
    }

    let cancelled = false;
    setIsComputing(true);
    const timer = window.setTimeout(() => {
      if (cancelled) return;
      const result = runScalingSweep(configRef.current);
      if (!cancelled) {
        setSweep(result);
        setIsComputing(false);
      }
    }, 50);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [cacheKey]);

  // Derived arrays for charts
  const offlinePoints = useMemo(() => {
    if (!sweep) return [];
    return SWEEP_HISTORY_DAYS.map((days) => {
      const r14 = sweep.rowsByProfile.compact_14.find((r) => r.historyDays === days)!;
      const r54 = sweep.rowsByProfile.longtail_54.find((r) => r.historyDays === days)!;
      return { days, r14, r54 };
    });
  }, [sweep]);

  const livePoints = useMemo(() => {
    if (!sweep) return [];
    return ALL_HORIZONS.map((days) => {
      const r14 = sweep.rowsByProfile.compact_14.find((r) => r.historyDays === days)!;
      const r54 = sweep.rowsByProfile.longtail_54.find((r) => r.historyDays === days)!;
      return { days, r14, r54 };
    });
  }, [sweep]);

  // Shared chart SVG dimensions
  const w = 460;
  const h = 212;
  const padL = 42;
  const padR = 18;
  const padT = 18;
  const padB = 30;
  const innerW = w - padL - padR;
  const innerH = h - padT - padB;

  const offlineMaxY = useMemo(() => {
    if (offlinePoints.length === 0) return 5;
    let m = 2.5;
    for (const pt of offlinePoints) {
      if (offlineChartMode === 'item') {
        m = Math.max(
          m,
          pt.r14.itemMaeMin ?? 0,
          pt.r54.itemMaeMin ?? 0,
          pt.r54.longTailBayesMaeMin ?? 0,
          pt.r54.longTailRawMaeMin ?? 0,
        );
      } else {
        m = Math.max(
          m,
          pt.r14.holdoutCleanMaeMin ?? 0,
          pt.r14.holdoutRawUnpooledMaeMin ?? 0,
          pt.r54.holdoutCleanMaeMin ?? 0,
          pt.r54.holdoutRawUnpooledMaeMin ?? 0,
        );
      }
    }
    return Math.ceil((m + 0.4) * 2) / 2;
  }, [offlinePoints, offlineChartMode]);

  const liveMaxY = useMemo(() => {
    if (livePoints.length === 0) return 7;
    let m = 4.0;
    for (const pt of livePoints) {
      const v14 = liveChartMode === 'full' ? pt.r14.liveShiftMaeMin : pt.r14.first40MaeMin;
      const v54 = liveChartMode === 'full' ? pt.r54.liveShiftMaeMin : pt.r54.first40MaeMin;
      m = Math.max(m, v14, v54);
    }
    return Math.ceil(m + 0.6);
  }, [livePoints, liveChartMode]);

  const xOff = (idx: number) =>
    padL + (idx / Math.max(1, SWEEP_HISTORY_DAYS.length - 1)) * innerW;
  const yOff = (v: number) =>
    padT + innerH - (Math.min(offlineMaxY, Math.max(0, v)) / offlineMaxY) * innerH;

  const xLive = (idx: number) =>
    padL + (idx / Math.max(1, ALL_HORIZONS.length - 1)) * innerW;
  const yLive = (v: number) =>
    padT + innerH - (Math.min(liveMaxY, Math.max(0, v)) / liveMaxY) * innerH;

  const makePath = (vals: number[], xFn: (i: number) => number, yFn: (v: number) => number) =>
    vals.map((v, i) => `${i === 0 ? 'M' : 'L'} ${xFn(i).toFixed(1)} ${yFn(v).toFixed(1)}`).join(' ');

  const handleExportCsv = () => {
    if (!sweep) return;
    const csv = buildScalingSweepCsv(sweep);
    triggerFileDownload(
      `readywindow_scaling_sweep_${sweep.presetId}_seed${sweep.seed}.csv`,
      csv,
      'text/csv',
    );
  };

  const hoveredOffPt = hoveredOfflineIdx !== null ? offlinePoints[hoveredOfflineIdx] ?? null : null;
  const hoveredLivePt = hoveredLiveIdx !== null ? livePoints[hoveredLiveIdx] ?? null : null;

  const profileGroups: {
    id: MenuProfileId;
    title: string;
    rows: ScalingSweepRow[];
  }[] = sweep
    ? [
        {
          id: 'compact_14',
          title: 'Core Menu · 14 SKUs (3 station categories · 23 joint parameters)',
          rows: sweep.rowsByProfile.compact_14,
        },
        {
          id: 'longtail_54',
          title: 'Long-Tail POS Menu · 54 SKUs (9 subcategories · 63 joint parameters)',
          rows: sweep.rowsByProfile.longtail_54,
        },
      ]
    : [];

  return (
    <section
      id="scaling-comparison"
      className="bg-[#111620] border border-[#1F2735] rounded-md overflow-hidden"
    >
      {/* Section Header */}
      <div className="px-4 py-3 border-b border-[#1F2735] flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2 text-xs font-mono text-amber-400">
            <span>Scaling &amp; Learning-Curve Comparison</span>
            <span aria-hidden="true" className="text-slate-600">·</span>
            <span className="text-slate-400">
              {config.presetId.replace(/_/g, ' ')} · Seed {config.seed} · 0d Cold + 3d / 7d / 14d / 30d × 14 vs. 54 SKUs
            </span>
          </div>
          <h2 className="text-sm font-semibold text-slate-100 mt-0.5">
            Performance Across Historical Lookback Lengths &amp; Menu Sizes
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Measures how quickly offline hierarchical shrinkage converges and lifts live dinner-shift accuracy across both compact (14-SKU) and long-tail (54-SKU) catalogs. Click any matrix row to load that exact fit above.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {sweep && !isComputing && (
            <span className="text-[11px] font-mono tabular-nums text-slate-500">
              10 runs · {sweep.totalSweepMs.toFixed(0)}ms
            </span>
          )}
          <button
            type="button"
            disabled={!sweep}
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded border border-[#1F2735] bg-[#0D1119] text-slate-300 hover:text-slate-100 hover:border-slate-600 disabled:opacity-40 transition-colors whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5" />
            Export CSV
          </button>
        </div>
      </div>

      {/* Loading skeleton preserving exact geometry while sweep refreshes */}
      {!sweep ? (
        <div className="p-4 space-y-4">
          <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
            <div className="h-[260px] rounded bg-[#0D1119] border border-[#1F2735] animate-pulse" />
            <div className="h-[260px] rounded bg-[#0D1119] border border-[#1F2735] animate-pulse" />
          </div>
          <div className="h-[280px] rounded bg-[#0D1119] border border-[#1F2735] animate-pulse" />
        </div>
      ) : (
        <div className="divide-y divide-[#1F2735]">
          {/* Dual Learning-Curve Charts Row */}
          <div className="p-4 grid grid-cols-1 xl:grid-cols-2 gap-4">
            {/* Left Chart: Offline Recovery & Holdout vs Lookback Days */}
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-xs font-semibold text-slate-100">
                    Offline Accuracy vs. Lookback Length (3d → 30d)
                  </h3>
                  <p className="text-[11px] text-slate-400">
                    {offlineChartMode === 'item'
                      ? 'Item posterior MAE: hierarchical shrinkage cuts 54-SKU rare-item error by ~3× vs. raw averages.'
                      : 'Out-of-sample holdout active cook MAE: joint Bayes vs. raw unpooled item averages.'}
                  </p>
                </div>
                <div className="flex items-center gap-1 bg-[#0D1119] p-0.5 rounded border border-[#1F2735]">
                  {(
                    [
                      { id: 'item', label: 'Item & Rare' },
                      { id: 'holdout', label: 'Holdout' },
                    ] as const
                  ).map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setOfflineChartMode(m.id)}
                      className={`px-2 py-1 text-[11px] rounded transition-colors whitespace-nowrap shrink-0 ${
                        offlineChartMode === m.id
                          ? 'bg-[#1D2636] text-amber-300 font-medium'
                          : 'text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      {m.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="relative bg-[#0D1119] border border-[#1F2735] rounded overflow-hidden">
                {hoveredOffPt && (
                  <div className="pointer-events-none absolute top-2 right-2.5 z-10 bg-[#111620]/95 border border-[#334155] rounded px-2.5 py-1.5 text-[11px] font-mono tabular-nums space-y-0.5">
                    <div className="text-slate-200 font-semibold">
                      {hoveredOffPt.days} Days ({hoveredOffPt.r54.trainTickets} train)
                    </div>
                    {offlineChartMode === 'item' ? (
                      <>
                        <div className="text-emerald-400">
                          14 SKUs All: {hoveredOffPt.r14.itemMaeMin?.toFixed(2)}m
                        </div>
                        <div className="text-amber-300">
                          54 SKUs All: {hoveredOffPt.r54.itemMaeMin?.toFixed(2)}m
                        </div>
                        <div className="text-cyan-300">
                          54 Rare Bayes: {hoveredOffPt.r54.longTailBayesMaeMin?.toFixed(2)}m
                        </div>
                        <div className="text-rose-400">
                          54 Rare Raw: {hoveredOffPt.r54.longTailRawMaeMin?.toFixed(2)}m
                        </div>
                      </>
                    ) : (
                      <>
                        <div className="text-emerald-400">
                          14 Bayes: {hoveredOffPt.r14.holdoutCleanMaeMin?.toFixed(2)}m (Raw{' '}
                          {hoveredOffPt.r14.holdoutRawUnpooledMaeMin?.toFixed(2)}m)
                        </div>
                        <div className="text-amber-300">
                          54 Bayes: {hoveredOffPt.r54.holdoutCleanMaeMin?.toFixed(2)}m (Raw{' '}
                          {hoveredOffPt.r54.holdoutRawUnpooledMaeMin?.toFixed(2)}m)
                        </div>
                      </>
                    )}
                  </div>
                )}

                <svg
                  viewBox={`0 0 ${w} ${h}`}
                  className="w-full h-auto block cursor-crosshair select-none"
                  onMouseLeave={() => setHoveredOfflineIdx(null)}
                  onMouseMove={(e) => {
                    const rect = e.currentTarget.getBoundingClientRect();
                    const relX = ((e.clientX - rect.left) / rect.width) * w;
                    const frac = Math.max(0, Math.min(1, (relX - padL) / innerW));
                    setHoveredOfflineIdx(Math.round(frac * (SWEEP_HISTORY_DAYS.length - 1)));
                  }}
                >
                  {[0, 0.25, 0.5, 0.75, 1].map((f) => {
                    const v = f * offlineMaxY;
                    return (
                      <g key={f}>
                        <line
                          x1={padL}
                          y1={yOff(v)}
                          x2={w - padR}
                          y2={yOff(v)}
                          stroke="#1B2230"
                          strokeWidth={1}
                        />
                        <text
                          x={padL - 6}
                          y={yOff(v) + 3.5}
                          textAnchor="end"
                          className="fill-slate-500 text-[10px] font-mono"
                        >
                          {v.toFixed(1)}m
                        </text>
                      </g>
                    );
                  })}

                  {hoveredOfflineIdx !== null && (
                    <line
                      x1={xOff(hoveredOfflineIdx)}
                      y1={padT}
                      x2={xOff(hoveredOfflineIdx)}
                      y2={padT + innerH}
                      stroke="#64748B"
                      strokeDasharray="2 2"
                      strokeWidth={1}
                    />
                  )}

                  {offlineChartMode === 'item' ? (
                    <>
                      {/* 54 Rare Raw Unpooled (dashed rose) */}
                      <path
                        d={makePath(
                          offlinePoints.map((p) => p.r54.longTailRawMaeMin ?? 0),
                          xOff,
                          yOff,
                        )}
                        fill="none"
                        stroke="#F43F5E"
                        strokeWidth={1.6}
                        strokeDasharray="4 3"
                      />
                      {/* 54 Rare Bayes (cyan) */}
                      <path
                        d={makePath(
                          offlinePoints.map((p) => p.r54.longTailBayesMaeMin ?? 0),
                          xOff,
                          yOff,
                        )}
                        fill="none"
                        stroke="#06B6D4"
                        strokeWidth={2.0}
                      />
                      {/* 54 All Items Bayes (amber) */}
                      <path
                        d={makePath(
                          offlinePoints.map((p) => p.r54.itemMaeMin ?? 0),
                          xOff,
                          yOff,
                        )}
                        fill="none"
                        stroke="#F59E0B"
                        strokeWidth={2.2}
                      />
                      {/* 14 All Items Bayes (emerald) */}
                      <path
                        d={makePath(
                          offlinePoints.map((p) => p.r14.itemMaeMin ?? 0),
                          xOff,
                          yOff,
                        )}
                        fill="none"
                        stroke="#10B981"
                        strokeWidth={2.0}
                      />

                      {offlinePoints.map((p, i) => (
                        <g key={p.days}>
                          <circle cx={xOff(i)} cy={yOff(p.r54.longTailRawMaeMin ?? 0)} r={2.8} fill="#F43F5E" />
                          <circle cx={xOff(i)} cy={yOff(p.r54.longTailBayesMaeMin ?? 0)} r={3.0} fill="#06B6D4" />
                          <circle cx={xOff(i)} cy={yOff(p.r54.itemMaeMin ?? 0)} r={3.2} fill="#F59E0B" />
                          <circle cx={xOff(i)} cy={yOff(p.r14.itemMaeMin ?? 0)} r={3.0} fill="#10B981" />
                        </g>
                      ))}
                    </>
                  ) : (
                    <>
                      {/* 54 Holdout Raw (dashed rose) */}
                      <path
                        d={makePath(
                          offlinePoints.map((p) => p.r54.holdoutRawUnpooledMaeMin ?? 0),
                          xOff,
                          yOff,
                        )}
                        fill="none"
                        stroke="#F43F5E"
                        strokeWidth={1.6}
                        strokeDasharray="4 3"
                      />
                      {/* 14 Holdout Raw (dashed slate) */}
                      <path
                        d={makePath(
                          offlinePoints.map((p) => p.r14.holdoutRawUnpooledMaeMin ?? 0),
                          xOff,
                          yOff,
                        )}
                        fill="none"
                        stroke="#94A3B8"
                        strokeWidth={1.5}
                        strokeDasharray="4 3"
                      />
                      {/* 54 Holdout Bayes (amber) */}
                      <path
                        d={makePath(
                          offlinePoints.map((p) => p.r54.holdoutCleanMaeMin ?? 0),
                          xOff,
                          yOff,
                        )}
                        fill="none"
                        stroke="#F59E0B"
                        strokeWidth={2.2}
                      />
                      {/* 14 Holdout Bayes (emerald) */}
                      <path
                        d={makePath(
                          offlinePoints.map((p) => p.r14.holdoutCleanMaeMin ?? 0),
                          xOff,
                          yOff,
                        )}
                        fill="none"
                        stroke="#10B981"
                        strokeWidth={2.0}
                      />

                      {offlinePoints.map((p, i) => (
                        <g key={p.days}>
                          <circle cx={xOff(i)} cy={yOff(p.r54.holdoutRawUnpooledMaeMin ?? 0)} r={2.8} fill="#F43F5E" />
                          <circle cx={xOff(i)} cy={yOff(p.r14.holdoutRawUnpooledMaeMin ?? 0)} r={2.6} fill="#94A3B8" />
                          <circle cx={xOff(i)} cy={yOff(p.r54.holdoutCleanMaeMin ?? 0)} r={3.2} fill="#F59E0B" />
                          <circle cx={xOff(i)} cy={yOff(p.r14.holdoutCleanMaeMin ?? 0)} r={3.0} fill="#10B981" />
                        </g>
                      ))}
                    </>
                  )}

                  {SWEEP_HISTORY_DAYS.map((d, i) => (
                    <text
                      key={d}
                      x={xOff(i)}
                      y={h - 9}
                      textAnchor="middle"
                      className="fill-slate-400 text-[10px] font-mono"
                    >
                      {d}d
                    </text>
                  ))}
                </svg>
              </div>

              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] font-mono text-slate-400">
                {offlineChartMode === 'item' ? (
                  <>
                    <span className="text-emerald-400">— 14 SKUs Bayes</span>
                    <span className="text-amber-300">— 54 SKUs Bayes</span>
                    <span className="text-cyan-300">— 54 Rare Bayes</span>
                    <span className="text-rose-400">-- 54 Rare Raw</span>
                  </>
                ) : (
                  <>
                    <span className="text-emerald-400">— 14 Holdout Bayes</span>
                    <span className="text-amber-300">— 54 Holdout Bayes</span>
                    <span className="text-slate-400">-- 14 Raw</span>
                    <span className="text-rose-400">-- 54 Raw</span>
                  </>
                )}
              </div>
            </div>

            {/* Right Chart: Live Shift MAE from Day-1 Cold (0d) -> 30d Warm */}
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-xs font-semibold text-slate-100">
                    Live Shift Error vs. Offline Prior Horizon (0d Cold → 30d)
                  </h3>
                  <p className="text-[11px] text-slate-400">
                    {liveChartMode === 'full'
                      ? 'Full dinner shift MAE: most of the warm-start lift arrives by 3–7 days even on 54 SKUs.'
                      : 'First-40-orders warmup MAE: eliminates Day-1 cold-start error spike immediately.'}
                  </p>
                </div>
                <div className="flex items-center gap-1 bg-[#0D1119] p-0.5 rounded border border-[#1F2735]">
                  {(
                    [
                      { id: 'full', label: 'Full Shift' },
                      { id: 'first40', label: 'First 40' },
                    ] as const
                  ).map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setLiveChartMode(m.id)}
                      className={`px-2 py-1 text-[11px] rounded transition-colors whitespace-nowrap shrink-0 ${
                        liveChartMode === m.id
                          ? 'bg-[#1D2636] text-amber-300 font-medium'
                          : 'text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      {m.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="relative bg-[#0D1119] border border-[#1F2735] rounded overflow-hidden">
                {hoveredLivePt && (
                  <div className="pointer-events-none absolute top-2 right-2.5 z-10 bg-[#111620]/95 border border-[#334155] rounded px-2.5 py-1.5 text-[11px] font-mono tabular-nums space-y-0.5">
                    <div className="text-slate-200 font-semibold">
                      {hoveredLivePt.days === 0 ? 'Day-1 Cold-Start (0d)' : `${hoveredLivePt.days}d Offline Priors`}
                    </div>
                    <div className="text-emerald-400">
                      14 SKUs:{' '}
                      {(liveChartMode === 'full'
                        ? hoveredLivePt.r14.liveShiftMaeMin
                        : hoveredLivePt.r14.first40MaeMin
                      ).toFixed(2)}
                      m ({formatPct(hoveredLivePt.r14.oracleGapClosedPct, 0)} gap)
                    </div>
                    <div className="text-amber-300">
                      54 SKUs:{' '}
                      {(liveChartMode === 'full'
                        ? hoveredLivePt.r54.liveShiftMaeMin
                        : hoveredLivePt.r54.first40MaeMin
                      ).toFixed(2)}
                      m ({formatPct(hoveredLivePt.r54.oracleGapClosedPct, 0)} gap)
                    </div>
                    <div className="text-violet-300">
                      Oracle Floor: {hoveredLivePt.r14.oracleMaeMin.toFixed(2)}m /{' '}
                      {hoveredLivePt.r54.oracleMaeMin.toFixed(2)}m
                    </div>
                  </div>
                )}

                <svg
                  viewBox={`0 0 ${w} ${h}`}
                  className="w-full h-auto block cursor-crosshair select-none"
                  onMouseLeave={() => setHoveredLiveIdx(null)}
                  onMouseMove={(e) => {
                    const rect = e.currentTarget.getBoundingClientRect();
                    const relX = ((e.clientX - rect.left) / rect.width) * w;
                    const frac = Math.max(0, Math.min(1, (relX - padL) / innerW));
                    setHoveredLiveIdx(Math.round(frac * (ALL_HORIZONS.length - 1)));
                  }}
                >
                  {[0, 0.25, 0.5, 0.75, 1].map((f) => {
                    const v = f * liveMaxY;
                    return (
                      <g key={f}>
                        <line
                          x1={padL}
                          y1={yLive(v)}
                          x2={w - padR}
                          y2={yLive(v)}
                          stroke="#1B2230"
                          strokeWidth={1}
                        />
                        <text
                          x={padL - 6}
                          y={yLive(v) + 3.5}
                          textAnchor="end"
                          className="fill-slate-500 text-[10px] font-mono"
                        >
                          {v.toFixed(1)}m
                        </text>
                      </g>
                    );
                  })}

                  {hoveredLiveIdx !== null && (
                    <line
                      x1={xLive(hoveredLiveIdx)}
                      y1={padT}
                      x2={xLive(hoveredLiveIdx)}
                      y2={padT + innerH}
                      stroke="#64748B"
                      strokeDasharray="2 2"
                      strokeWidth={1}
                    />
                  )}

                  {/* Oracle floor horizontal reference lines */}
                  {livePoints.length > 0 && (
                    <>
                      <line
                        x1={padL}
                        y1={yLive(livePoints[0].r54.oracleMaeMin)}
                        x2={w - padR}
                        y2={yLive(livePoints[0].r54.oracleMaeMin)}
                        stroke="#A78BFA"
                        strokeDasharray="5 3"
                        strokeWidth={1.3}
                        strokeOpacity={0.85}
                      />
                    </>
                  )}

                  {/* 54 SKUs Live MAE (amber) */}
                  <path
                    d={makePath(
                      livePoints.map((p) =>
                        liveChartMode === 'full' ? p.r54.liveShiftMaeMin : p.r54.first40MaeMin,
                      ),
                      xLive,
                      yLive,
                    )}
                    fill="none"
                    stroke="#F59E0B"
                    strokeWidth={2.4}
                  />

                  {/* 14 SKUs Live MAE (emerald) */}
                  <path
                    d={makePath(
                      livePoints.map((p) =>
                        liveChartMode === 'full' ? p.r14.liveShiftMaeMin : p.r14.first40MaeMin,
                      ),
                      xLive,
                      yLive,
                    )}
                    fill="none"
                    stroke="#10B981"
                    strokeWidth={2.2}
                  />

                  {livePoints.map((p, i) => {
                    const v14 =
                      liveChartMode === 'full' ? p.r14.liveShiftMaeMin : p.r14.first40MaeMin;
                    const v54 =
                      liveChartMode === 'full' ? p.r54.liveShiftMaeMin : p.r54.first40MaeMin;
                    return (
                      <g key={p.days}>
                        <circle cx={xLive(i)} cy={yLive(v54)} r={3.4} fill="#F59E0B" />
                        <circle cx={xLive(i)} cy={yLive(v14)} r={3.2} fill="#10B981" />
                      </g>
                    );
                  })}

                  {ALL_HORIZONS.map((d, i) => (
                    <text
                      key={d}
                      x={xLive(i)}
                      y={h - 9}
                      textAnchor="middle"
                      className="fill-slate-400 text-[10px] font-mono"
                    >
                      {d === 0 ? '0d Cold' : `${d}d`}
                    </text>
                  ))}
                </svg>
              </div>

              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] font-mono text-slate-400">
                <span className="text-emerald-400">— 14 SKUs Live MAE</span>
                <span className="text-amber-300">— 54 SKUs Live MAE</span>
                <span className="text-violet-300">-- Aleatoric Oracle Floor</span>
              </div>
            </div>
          </div>

          {/* Complete 10-Row Clickable Matrix (14 SKUs vs 54 Long-Tail × 0d..30d) */}
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead className="bg-[#0D1119] text-slate-400 border-b border-[#1F2735]">
                <tr>
                  <th className="py-2 px-4 font-medium">Lookback</th>
                  <th className="py-2 px-2.5 font-medium text-right">Train N</th>
                  <th className="py-2 px-2.5 font-medium text-right">Fit Time</th>
                  <th className="py-2 px-3 font-medium text-right">All-Item MAE</th>
                  <th className="py-2 px-3 font-medium text-right">Rare-SKU (Bayes vs. Raw)</th>
                  <th className="py-2 px-3 font-medium text-right">Holdout (vs. Raw)</th>
                  <th className="py-2 px-3 font-medium text-right">Live Shift MAE</th>
                  <th className="py-2 px-3 font-medium text-right">First-40 MAE</th>
                  <th className="py-2 px-4 font-medium text-right">Oracle Gap Closed</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1A2130] font-mono tabular-nums">
                {profileGroups.map((group) => (
                  <Fragment key={group.id}>
                    <tr className="bg-[#0D1119]/85">
                      <td
                        colSpan={9}
                        className="py-1.5 px-4 font-sans text-[11px] font-semibold text-slate-300 border-y border-[#1F2735]"
                      >
                        {group.title}
                      </td>
                    </tr>
                    {group.rows.map((row) => {
                      const isActive =
                        row.menuProfile === activeMenuProfile &&
                        (row.historyDays === 0
                          ? !useOfflinePriors
                          : useOfflinePriors && row.historyDays === activeHistoryDays);

                      return (
                        <tr
                          key={`${row.menuProfile}-${row.historyDays}`}
                          onClick={() => onSelectConfigPoint(row.menuProfile, row.historyDays)}
                          className={`cursor-pointer transition-colors ${
                            isActive
                              ? 'bg-amber-500/10'
                              : 'hover:bg-[#161C28]'
                          }`}
                        >
                          <td className="py-2 px-4 font-sans font-medium whitespace-nowrap">
                            <span className={isActive ? 'text-amber-300' : 'text-slate-200'}>
                              {row.historyDays === 0 ? 'Day-1 Cold-Start' : `${row.historyDays} Days`}
                            </span>
                            {isActive && (
                              <span className="ml-2 text-[10px] font-mono text-amber-400">
                                Active
                              </span>
                            )}
                          </td>
                          <td className="py-2 px-2.5 text-right text-slate-400">
                            {row.trainTickets > 0 ? row.trainTickets.toLocaleString() : '—'}
                          </td>
                          <td className="py-2 px-2.5 text-right text-slate-400">
                            {row.fitTimeMs !== null ? `${row.fitTimeMs.toFixed(0)}ms` : '—'}
                          </td>
                          <td className="py-2 px-3 text-right text-emerald-400">
                            {row.itemMaeMin !== null ? formatMin(row.itemMaeMin, 2) : '—'}
                          </td>
                          <td className="py-2 px-3 text-right whitespace-nowrap">
                            {row.longTailBayesMaeMin !== null && row.longTailRawMaeMin !== null ? (
                              <>
                                <span className="text-cyan-300">
                                  {row.longTailBayesMaeMin.toFixed(2)}m
                                </span>
                                <span className="text-slate-500"> vs </span>
                                <span className="text-rose-300">
                                  {row.longTailRawMaeMin.toFixed(2)}m
                                </span>
                                <span className="text-slate-500 ml-1">
                                  ({row.longTailItemCount})
                                </span>
                              </>
                            ) : (
                              <span className="text-slate-500">
                                {row.historyDays === 0 ? '—' : '0 rare left'}
                              </span>
                            )}
                          </td>
                          <td className="py-2 px-3 text-right whitespace-nowrap">
                            {row.holdoutCleanMaeMin !== null &&
                            row.holdoutRawUnpooledMaeMin !== null ? (
                              <>
                                <span className="text-slate-200">
                                  {row.holdoutCleanMaeMin.toFixed(2)}m
                                </span>
                                <span className="text-slate-500">
                                  {' '}
                                  ({row.holdoutRawUnpooledMaeMin.toFixed(2)}m)
                                </span>
                              </>
                            ) : (
                              <span className="text-slate-500">—</span>
                            )}
                          </td>
                          <td className="py-2 px-3 text-right text-slate-100 font-medium">
                            {formatMin(row.liveShiftMaeMin, 2)}
                          </td>
                          <td className="py-2 px-3 text-right text-slate-300">
                            {formatMin(row.first40MaeMin, 2)}
                          </td>
                          <td className="py-2 px-4 text-right">
                            <span
                              className={
                                row.oracleGapClosedPct >= 75
                                  ? 'text-emerald-400 font-semibold'
                                  : row.oracleGapClosedPct >= 55
                                    ? 'text-amber-300'
                                    : 'text-slate-400'
                              }
                            >
                              {formatPct(row.oracleGapClosedPct, 0)}
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </Fragment>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </section>
  );
}
