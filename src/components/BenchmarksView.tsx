import { Fragment, useMemo, useState } from 'react';
import { MODEL_METADATA, MODEL_ORDER } from '../engine/menu';
import type { ModelId, SimulationBundle } from '../engine/types';
import { formatMin, formatPct } from '../utils/format';

interface BenchmarksViewProps {
  bundle: SimulationBundle;
  visibleModels: Record<ModelId, boolean>;
  onToggleModel: (modelId: ModelId) => void;
}

export function BenchmarksView({
  bundle,
  visibleModels,
  onToggleModel,
}: BenchmarksViewProps) {
  const [curveMode, setCurveMode] = useState<'rolling' | 'cumulative'>('rolling');
  const [posteriorTab, setPosteriorTab] = useState<'item' | 'modifier' | 'batching'>('item');
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const activeModelIds = useMemo(
    () => MODEL_ORDER.filter((id) => visibleModels[id]),
    [visibleModels],
  );

  // Convergence SVG geometry
  const convW = 840;
  const convH = 260;
  const padL = 46;
  const padR = 18;
  const padT = 18;
  const padB = 30;
  const innerW = convW - padL - padR;
  const innerH = convH - padT - padB;

  const maxOrderIdx = Math.max(10, bundle.orders.length);

  const maxMaeY = useMemo(() => {
    let m = 6;
    for (const pt of bundle.convergenceSeries) {
      for (const mId of activeModelIds) {
        const val = curveMode === 'rolling' ? pt.rollingMae[mId] : pt.cumulativeMae[mId];
        if (val > m) m = val;
      }
    }
    return Math.ceil(Math.min(18, m + 0.8));
  }, [bundle.convergenceSeries, activeModelIds, curveMode]);

  const xConv = (ordIdx: number) => padL + ((ordIdx - 1) / Math.max(1, maxOrderIdx - 1)) * innerW;
  const yConv = (mae: number) => padT + innerH - (Math.min(maxMaeY, Math.max(0, mae)) / maxMaeY) * innerH;

  // Map burst & shift-drop time windows into order index ranges for shading
  const windowOrderSpans = useMemo(() => {
    const findSpan = (w: [number, number]): [number, number] | null => {
      let first = -1;
      let last = -1;
      for (let i = 0; i < bundle.orders.length; i++) {
        const t = bundle.orders[i].arrivedAtMin;
        if (t >= w[0] && t <= w[1]) {
          if (first === -1) first = i + 1;
          last = i + 1;
        }
      }
      return first !== -1 && last > first ? [first, last] : null;
    };
    return {
      burst: bundle.config.burstIntensity > 1.15 ? findSpan(bundle.burstWindowMin) : null,
      shift: bundle.config.shiftDropFactor < 0.96 ? findSpan(bundle.shiftDropWindowMin) : null,
    };
  }, [bundle]);

  const hoveredPoint =
    hoveredIdx !== null ? bundle.convergenceSeries[hoveredIdx] ?? null : null;

  // Calibration Reliability SVG geometry
  const calW = 360;
  const calH = 260;
  const cPadL = 42;
  const cPadR = 16;
  const cPadT = 18;
  const cPadB = 30;
  const cInnerW = calW - cPadL - cPadR;
  const cInnerH = calH - cPadT - cPadB;
  const xCal = (pct: number) => cPadL + ((pct - 45) / 55) * cInnerW;
  const yCal = (pct: number) => cPadT + cInnerH - ((Math.min(100, Math.max(30, pct)) - 30) / 70) * cInnerH;

  const itemPosteriorCount = useMemo(
    () => bundle.posteriorSnapshot.filter((r) => r.kind === 'item').length,
    [bundle.posteriorSnapshot],
  );

  const filteredPosteriors = useMemo(
    () =>
      bundle.posteriorSnapshot
        .filter((r) => r.kind === posteriorTab)
        .sort((a, b) => b.trueMeanMin - a.trueMeanMin),
    [bundle.posteriorSnapshot, posteriorTab],
  );

  const groupedTiers: { tierLabel: string; models: ModelId[] }[] = [
    { tierLabel: 'Naive POS Rules (No Queue / No Parallelism)', models: ['static', 'rolling_mean', 'item_sum'] },
    { tierLabel: 'Zero-Config POS Inference (Timestamps + Categories Only)', models: ['bayesian_queue'] },
    { tierLabel: 'Full-Information Kitchen Telemetry (Live Staffing + Physical Station Queues)', models: ['full_info_staffing', 'oracle'] },
  ];

  return (
    <div className="space-y-4">
      {/* Model Visibility Toggle Bar */}
      <div className="bg-[#111620] border border-[#1F2735] rounded-md px-4 py-3 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold text-slate-100">
            6-Tier Forecasting Benchmark Ladder
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Toggle methodologies to compare naive POS quotes, zero-config Bayesian inference, and full-information staffing telemetry.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {MODEL_ORDER.map((mId) => {
            const meta = MODEL_METADATA[mId];
            const active = visibleModels[mId];
            return (
              <button
                key={mId}
                type="button"
                onClick={() => onToggleModel(mId)}
                className={`inline-flex items-center gap-2 px-2.5 py-1.5 rounded text-xs border transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-[#171F2E] border-slate-600 text-slate-100'
                    : 'bg-[#0D1119] border-[#1F2735] text-slate-500 hover:text-slate-300'
                }`}
              >
                <span
                  className="inline-block w-3 h-0.5 rounded-full"
                  style={{
                    backgroundColor: active ? meta.color : '#475569',
                  }}
                />
                <span>{meta.shortName}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* 6-Tier Information Ladder Matrix */}
      <div className="bg-[#111620] border border-[#1F2735] rounded-md overflow-hidden">
        <div className="px-4 py-3 border-b border-[#1F2735] flex flex-wrap items-baseline justify-between gap-2">
          <h3 className="text-sm font-semibold text-slate-100">
            Information-Tier Accuracy &amp; Value-of-Instrumentation Matrix
          </h3>
          <span className="text-xs text-slate-400 font-mono tabular-nums">
            n = {bundle.orders.length} completed · {bundle.noiseDiagnostics.refireCount} refires ·{' '}
            {bundle.noiseDiagnostics.corruptedBumpCount} late KDS ·{' '}
            {bundle.noiseDiagnostics.prematureBumpCount} early KDS
            {bundle.noiseDiagnostics.unobservedNoteCount > 0
              ? ` · ${bundle.noiseDiagnostics.unobservedNoteCount} note holds`
              : ''}{' '}
            ({bundle.noiseDiagnostics.robustDownweightedCount} down-weighted)
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead className="bg-[#0D1119] text-slate-400 border-b border-[#1F2735]">
              <tr>
                <th className="py-2.5 px-4 font-medium">Methodology &amp; Inputs</th>
                <th className="py-2.5 px-3 font-medium text-right">Overall MAE</th>
                <th className="py-2.5 px-3 font-medium text-right">3P / Pickup MAE</th>
                <th className="py-2.5 px-3 font-medium text-right">Shift-Shock MAE</th>
                <th className="py-2.5 px-3 font-medium text-right">P95 Tail Late</th>
                <th className="py-2.5 px-3 font-medium text-right">P80 On-Time</th>
                <th className="py-2.5 px-4 font-medium text-right">Oracle Gap Closed</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1A2130]">
              {groupedTiers.map((group) => (
                <Fragment key={group.tierLabel}>
                  <tr className="bg-[#0D1119]/80">
                    <td
                      colSpan={7}
                      className="py-1.5 px-4 text-[11px] font-medium text-slate-400 border-y border-[#1F2735]"
                    >
                      {group.tierLabel}
                    </td>
                  </tr>
                  {group.models.map((mId) => {
                    const meta = MODEL_METADATA[mId];
                    const b = bundle.benchmarks[mId];
                    const isPrimary = mId === 'bayesian_queue';
                    const isFullInfo = meta.tier === 'full_info';
                    return (
                      <tr
                        key={mId}
                        className={
                          isPrimary
                            ? 'bg-amber-500/8'
                            : 'hover:bg-[#161C28] transition-colors'
                        }
                      >
                        <td className="py-2.5 px-4">
                          <div className="flex items-center gap-2">
                            <span
                              className="w-2.5 h-2.5 rounded-sm shrink-0"
                              style={{ backgroundColor: meta.color }}
                            />
                            <div>
                              <div
                                className={`font-medium ${
                                  isPrimary
                                    ? 'text-amber-300'
                                    : isFullInfo
                                      ? 'text-cyan-200'
                                      : 'text-slate-200'
                                }`}
                              >
                                {meta.name}
                              </div>
                              <div className="text-[11px] text-slate-500 mt-0.5">
                                {meta.inputsSummary}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-100 font-medium">
                          {formatMin(b.maeMin, 2)}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-200">
                          {formatMin(b.offPremiseMaeMin, 2)}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-300">
                          {formatMin(b.shiftShockMaeMin, 2)}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums text-rose-300">
                          {formatMin(b.p95LateMin, 1)}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                          <span
                            className={
                              b.p80CalibrationErrorPct <= 6
                                ? 'text-emerald-400'
                                : b.p80CalibrationErrorPct <= 14
                                  ? 'text-amber-300'
                                  : 'text-rose-400'
                            }
                          >
                            {formatPct(b.onTimeAtP80Pct, 1)}
                          </span>
                        </td>
                        <td className="py-2.5 px-4 text-right font-mono tabular-nums">
                          {mId === 'rolling_mean' ? (
                            <span className="text-slate-500">0% (Ref)</span>
                          ) : mId === 'oracle' ? (
                            <span className="text-violet-300">100% (Floor)</span>
                          ) : (
                            <span
                              className={
                                b.oracleGapRecoveredPct >= 65
                                  ? 'text-emerald-400 font-semibold'
                                  : b.oracleGapRecoveredPct > 0
                                    ? 'text-amber-300'
                                    : 'text-rose-400'
                              }
                            >
                              {formatPct(b.oracleGapRecoveredPct, 0)}
                            </span>
                          )}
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

      {/* Charts Row: Cold-Start Convergence + Quantile Calibration Reliability */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
        {/* Convergence Chart (8 cols) */}
        <div className="xl:col-span-8 bg-[#111620] border border-[#1F2735] rounded-md p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-semibold text-slate-100">
                Cold-Start &amp; Regime-Shift Error Trajectory
              </h3>
              <p className="text-xs text-slate-400 mt-0.5">
                {curveMode === 'rolling'
                  ? 'Trailing 18-order MAE across service order index (reveals shift-shock transient lag vs. full-info).'
                  : 'Cumulative MAE from Order #1 (shows cold-start convergence speed).'}
              </p>
            </div>
            <div className="flex items-center gap-1 bg-[#0D1119] p-1 rounded border border-[#1F2735]">
              {(['rolling', 'cumulative'] as const).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setCurveMode(mode)}
                  className={`px-2.5 py-1 text-xs rounded transition-colors ${
                    curveMode === mode
                      ? 'bg-[#1D2636] text-amber-300 font-medium'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {mode === 'rolling' ? 'Rolling 18-Order' : 'Cumulative'}
                </button>
              ))}
            </div>
          </div>

          <div className="relative bg-[#0D1119] border border-[#1F2735] rounded overflow-hidden">
            {hoveredPoint && (
              <div className="pointer-events-none absolute top-2 right-3 z-10 bg-[#111620]/95 border border-[#334155] rounded px-2.5 py-1.5 text-[11px] font-mono tabular-nums space-y-0.5">
                <div className="text-slate-300 font-semibold">Order #{hoveredPoint.orderIndex}</div>
                {activeModelIds.map((mId) => {
                  const val =
                    curveMode === 'rolling'
                      ? hoveredPoint.rollingMae[mId]
                      : hoveredPoint.cumulativeMae[mId];
                  return (
                    <div key={mId} className="flex items-center justify-between gap-4">
                      <span style={{ color: MODEL_METADATA[mId].color }}>
                        {MODEL_METADATA[mId].shortName}
                      </span>
                      <span className="text-slate-200">{val.toFixed(2)}m</span>
                    </div>
                  );
                })}
              </div>
            )}

            <svg
              viewBox={`0 0 ${convW} ${convH}`}
              className="w-full h-auto block cursor-crosshair select-none"
              onMouseLeave={() => setHoveredIdx(null)}
              onMouseMove={(e) => {
                const rect = e.currentTarget.getBoundingClientRect();
                const relX = ((e.clientX - rect.left) / rect.width) * convW;
                const frac = Math.max(0, Math.min(1, (relX - padL) / innerW));
                const idx = Math.round(frac * (bundle.convergenceSeries.length - 1));
                setHoveredIdx(idx);
              }}
            >
              {/* Horizontal grid */}
              {Array.from({ length: 5 }, (_, i) => (maxMaeY / 4) * i).map((val) => (
                <g key={val}>
                  <line
                    x1={padL}
                    y1={yConv(val)}
                    x2={convW - padR}
                    y2={yConv(val)}
                    stroke="#1B2230"
                    strokeWidth={1}
                  />
                  <text
                    x={padL - 8}
                    y={yConv(val) + 3.5}
                    textAnchor="end"
                    className="fill-slate-500 text-[10px] font-mono"
                  >
                    {val.toFixed(1)}m
                  </text>
                </g>
              ))}

              {/* Shaded Rush Burst & Staffing Shift regions */}
              {windowOrderSpans.burst && (
                <g>
                  <rect
                    x={xConv(windowOrderSpans.burst[0])}
                    y={padT}
                    width={Math.max(
                      2,
                      xConv(windowOrderSpans.burst[1]) - xConv(windowOrderSpans.burst[0]),
                    )}
                    height={innerH}
                    fill="#F59E0B"
                    fillOpacity={0.055}
                  />
                  <text
                    x={xConv(windowOrderSpans.burst[0]) + 4}
                    y={padT + 11}
                    className="fill-amber-500/75 text-[10px] font-mono"
                  >
                    Rush Burst
                  </text>
                </g>
              )}

              {windowOrderSpans.shift && (
                <g>
                  <rect
                    x={xConv(windowOrderSpans.shift[0])}
                    y={padT}
                    width={Math.max(
                      2,
                      xConv(windowOrderSpans.shift[1]) - xConv(windowOrderSpans.shift[0]),
                    )}
                    height={innerH}
                    fill="#06B6D4"
                    fillOpacity={0.065}
                  />
                  <text
                    x={xConv(windowOrderSpans.shift[0]) + 4}
                    y={padT + 23}
                    className="fill-cyan-400/80 text-[10px] font-mono"
                  >
                    Staffing Shift ({Math.round(bundle.config.shiftDropFactor * 100)}%)
                  </text>
                </g>
              )}

              {/* Model MAE curves */}
              {activeModelIds.map((mId) => {
                const meta = MODEL_METADATA[mId];
                const d = bundle.convergenceSeries
                  .map((pt, i) => {
                    const val =
                      curveMode === 'rolling' ? pt.rollingMae[mId] : pt.cumulativeMae[mId];
                    return `${i === 0 ? 'M' : 'L'} ${xConv(pt.orderIndex).toFixed(1)} ${yConv(val).toFixed(1)}`;
                  })
                  .join(' ');
                return (
                  <path
                    key={mId}
                    d={d}
                    fill="none"
                    stroke={meta.color}
                    strokeWidth={mId === 'bayesian_queue' ? 2.4 : mId === 'full_info_staffing' ? 2.0 : 1.4}
                    strokeDasharray={meta.strokeDash}
                    strokeOpacity={mId === 'bayesian_queue' || meta.tier === 'full_info' ? 0.98 : 0.72}
                  />
                );
              })}

              {/* Hover crosshair */}
              {hoveredPoint && (
                <line
                  x1={xConv(hoveredPoint.orderIndex)}
                  y1={padT}
                  x2={xConv(hoveredPoint.orderIndex)}
                  y2={padT + innerH}
                  stroke="#94A3B8"
                  strokeWidth={1}
                  strokeDasharray="2 2"
                />
              )}

              {/* X-axis Order Index ticks */}
              {[1, Math.round(maxOrderIdx * 0.25), Math.round(maxOrderIdx * 0.5), Math.round(maxOrderIdx * 0.75), maxOrderIdx].map(
                (ord) => (
                  <text
                    key={ord}
                    x={xConv(ord)}
                    y={convH - 9}
                    textAnchor="middle"
                    className="fill-slate-500 text-[10px] font-mono"
                  >
                    #{ord}
                  </text>
                ),
              )}
            </svg>
          </div>
        </div>

        {/* Calibration Reliability Diagram (4 cols) */}
        <div className="xl:col-span-4 bg-[#111620] border border-[#1F2735] rounded-md p-4 space-y-3">
          <div>
            <h3 className="text-sm font-semibold text-slate-100">
              Quantile Calibration Reliability
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              Observed on-time % vs. nominal quantile target (measures interval unbiasedness, not point error—pair with MAE above).
            </p>
          </div>

          <div className="bg-[#0D1119] border border-[#1F2735] rounded overflow-hidden">
            <svg viewBox={`0 0 ${calW} ${calH}`} className="w-full h-auto block select-none">
              {[40, 60, 80, 100].map((v) => (
                <g key={v}>
                  <line
                    x1={cPadL}
                    y1={yCal(v)}
                    x2={calW - cPadR}
                    y2={yCal(v)}
                    stroke="#1B2230"
                    strokeWidth={1}
                  />
                  <text
                    x={cPadL - 6}
                    y={yCal(v) + 3.5}
                    textAnchor="end"
                    className="fill-slate-500 text-[10px] font-mono"
                  >
                    {v}%
                  </text>
                </g>
              ))}

              {/* Ideal y = x diagonal */}
              <line
                x1={xCal(50)}
                y1={yCal(50)}
                x2={xCal(95)}
                y2={yCal(95)}
                stroke="#475569"
                strokeDasharray="4 4"
                strokeWidth={1.2}
              />

              {/* Empirical quantile curves for active models */}
              {activeModelIds.map((mId) => {
                const meta = MODEL_METADATA[mId];
                const d = bundle.calibrationBins
                  .map(
                    (bin, i) =>
                      `${i === 0 ? 'M' : 'L'} ${xCal(bin.nominal).toFixed(1)} ${yCal(
                        bin.empirical[mId],
                      ).toFixed(1)}`,
                  )
                  .join(' ');
                return (
                  <g key={mId}>
                    <path
                      d={d}
                      fill="none"
                      stroke={meta.color}
                      strokeWidth={mId === 'bayesian_queue' ? 2.2 : 1.5}
                      strokeDasharray={meta.strokeDash}
                    />
                    {bundle.calibrationBins.map((bin) => (
                      <circle
                        key={bin.label}
                        cx={xCal(bin.nominal)}
                        cy={yCal(bin.empirical[mId])}
                        r={mId === 'bayesian_queue' ? 3.2 : 2.3}
                        fill={meta.color}
                      />
                    ))}
                  </g>
                );
              })}

              {bundle.calibrationBins.map((bin) => (
                <text
                  key={bin.label}
                  x={xCal(bin.nominal)}
                  y={calH - 8}
                  textAnchor="middle"
                  className="fill-slate-500 text-[10px] font-mono"
                >
                  {bin.label}
                </text>
              ))}
            </svg>
          </div>
        </div>
      </div>

      {/* Hierarchical Item & Modifier Posterior Recovery Table */}
      <div className="bg-[#111620] border border-[#1F2735] rounded-md overflow-hidden">
        <div className="px-4 py-3 border-b border-[#1F2735] flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold text-slate-100">
              Zero-Config Hierarchical Posterior Recovery
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              Learned strictly from noisy POS arrival/bump timestamps (starting from a generic 6.8m item prior, 0.0m modifier prior, and 45% station batching prior).
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-1 bg-[#0D1119] p-1 rounded border border-[#1F2735]">
            {(
              [
                { id: 'item', label: `Menu Items (${itemPosteriorCount})` },
                { id: 'modifier', label: 'Modifiers (6)' },
                { id: 'batching', label: 'Station Batching β_s (3)' },
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setPosteriorTab(t.id)}
                className={`px-3 py-1 text-xs rounded transition-colors whitespace-nowrap shrink-0 ${
                  posteriorTab === t.id
                    ? 'bg-[#1D2636] text-amber-300 font-medium'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto max-h-[460px] overflow-y-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead className="sticky top-0 z-10 bg-[#0D1119] text-slate-400 border-b border-[#1F2735]">
              <tr>
                <th className="py-2 px-4 font-medium">
                  {posteriorTab === 'item'
                    ? 'Menu Item'
                    : posteriorTab === 'modifier'
                      ? 'Prep Modifier'
                      : 'Station Batching Overhead'}
                </th>
                <th className="py-2 px-3 font-medium">
                  {bundle.config.menuProfile === 'longtail_54' && posteriorTab === 'item'
                    ? 'Subcategory · Station'
                    : 'Station'}
                </th>
                <th className="py-2 px-3 font-medium text-right">Obs</th>
                <th className="py-2 px-3 font-medium text-right">
                  {posteriorTab === 'batching' ? 'True β_s' : 'True Mean'}
                </th>
                <th className="py-2 px-3 font-medium text-right">
                  {posteriorTab === 'batching' ? 'Inferred β̂_s' : 'Inferred Mean'}
                </th>
                <th className="py-2 px-3 font-medium">90% Credible Interval vs. Truth</th>
                <th className="py-2 px-4 font-medium text-right">Abs Error</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1A2130] font-mono tabular-nums">
              {filteredPosteriors.map((row) => {
                const isRatio = row.unit === 'ratio';
                const maxAxis = isRatio ? 1.0 : posteriorTab === 'item' ? 16 : 6.5;
                const toPct = (v: number) => Math.max(0, Math.min(100, (v / maxAxis) * 100));
                const insideCi = row.trueMeanMin >= row.ciLowMin && row.trueMeanMin <= row.ciHighMin;
                const fmtVal = (v: number) =>
                  isRatio ? `${Math.round(v * 100)}%` : `${v.toFixed(1)}m`;
                const fmtErr = (v: number) =>
                  isRatio ? `${(v * 100).toFixed(1)}pp` : `${v.toFixed(2)}m`;
                const isGoodErr = isRatio
                  ? insideCi && row.absErrorMin < 0.14
                  : insideCi && row.absErrorMin < 1.2;
                const isMidErr = isRatio ? row.absErrorMin < 0.24 : row.absErrorMin < 2.2;

                return (
                  <tr key={row.id} className="hover:bg-[#161C28]">
                    <td className="py-2 px-4 font-sans text-slate-200 font-medium">{row.name}</td>
                    <td className="py-2 px-3 font-sans text-slate-400">{row.categoryOrStation}</td>
                    <td className="py-2 px-3 text-right text-slate-400">{row.observations}</td>
                    <td className="py-2 px-3 text-right text-cyan-300">
                      {fmtVal(row.trueMeanMin)}
                    </td>
                    <td className="py-2 px-3 text-right text-amber-300">
                      {fmtVal(row.inferredMeanMin)}
                    </td>
                    <td className="py-2 px-3 min-w-[200px]">
                      <div className="relative h-3 bg-[#0D1119] border border-[#1F2735] rounded-sm">
                        {/* 90% CI span */}
                        <div
                          className="absolute top-0.5 bottom-0.5 bg-amber-500/35 rounded-sm"
                          style={{
                            left: `${toPct(row.ciLowMin)}%`,
                            width: `${Math.max(2, toPct(row.ciHighMin) - toPct(row.ciLowMin))}%`,
                          }}
                        />
                        {/* Inferred mean tick */}
                        <div
                          className="absolute top-0 bottom-0 w-0.5 bg-amber-400"
                          style={{ left: `${toPct(row.inferredMeanMin)}%` }}
                        />
                        {/* Hidden ground-truth diamond/tick */}
                        <div
                          className="absolute top-0 bottom-0 w-1 bg-cyan-400 rounded-full"
                          style={{ left: `calc(${toPct(row.trueMeanMin)}% - 2px)` }}
                          title={`Ground truth: ${fmtVal(row.trueMeanMin)}`}
                        />
                      </div>
                    </td>
                    <td
                      className={`py-2 px-4 text-right ${
                        isGoodErr
                          ? 'text-emerald-400'
                          : isMidErr
                            ? 'text-amber-300'
                            : 'text-rose-400'
                      }`}
                    >
                      {fmtErr(row.absErrorMin)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
