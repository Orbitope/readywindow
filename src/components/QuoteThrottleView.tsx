import { useMemo, useState } from 'react';
import { MODEL_METADATA } from '../engine/menu';
import { computeModelParetoFrontier } from '../engine/simulator';
import type { ModelId, ParetoPoint, SimulationBundle } from '../engine/types';
import { formatMin, formatPct } from '../utils/format';

interface QuoteThrottleViewProps {
  bundle: SimulationBundle;
  lateCostWeight: number;
  onChangeLateCostWeight: (val: number) => void;
  onApplyRecommendedQuantile: (q: 'p50' | 'p70' | 'p80' | 'p90') => void;
  onUpdatePauseThreshold: (min: number) => void;
}

function findOptimalPoint(pts: ParetoPoint[]): ParetoPoint {
  let best = pts[0];
  for (let i = 1; i < pts.length; i++) {
    if (pts[i].compositeCost < best.compositeCost) best = pts[i];
  }
  return best;
}

export function QuoteThrottleView({
  bundle,
  lateCostWeight,
  onChangeLateCostWeight,
  onApplyRecommendedQuantile,
  onUpdatePauseThreshold,
}: QuoteThrottleViewProps) {
  const [offPremiseOnly, setOffPremiseOnly] = useState(true);

  const frontiers = useMemo(() => {
    const models: ModelId[] = [
      'bayesian_queue',
      'full_info_staffing',
      'oracle',
      'rolling_mean',
      'item_sum',
      'static',
    ];
    const map = {} as Record<ModelId, ParetoPoint[]>;
    for (const m of models) {
      map[m] = computeModelParetoFrontier(bundle.orders, m, lateCostWeight, offPremiseOnly);
    }
    return map;
  }, [bundle.orders, lateCostWeight, offPremiseOnly]);

  const optBayes = useMemo(() => findOptimalPoint(frontiers.bayesian_queue), [frontiers]);
  const optFullInfo = useMemo(() => findOptimalPoint(frontiers.full_info_staffing), [frontiers]);
  const optOracle = useMemo(() => findOptimalPoint(frontiers.oracle), [frontiers]);
  const rollingP50 = frontiers.rolling_mean.find((p) => p.quantileLabel === 'P50') ?? frontiers.rolling_mean[0];
  const staticPt = frontiers.static[0];
  const itemSumP50 = frontiers.item_sum.find((p) => p.quantileLabel === 'P50') ?? frontiers.item_sum[0];

  // Nearest selectable UI quantile to optBayes
  const recommendedUiQuantile: 'p50' | 'p70' | 'p80' | 'p90' =
    optBayes.quantileValue <= 0.6
      ? 'p50'
      : optBayes.quantileValue <= 0.76
        ? 'p70'
        : optBayes.quantileValue <= 0.86
          ? 'p80'
          : 'p90';

  // Pareto SVG dimensions
  const svgW = 760;
  const svgH = 290;
  const padL = 52;
  const padR = 24;
  const padT = 20;
  const padB = 38;
  const innerW = svgW - padL - padR;
  const innerH = svgH - padT - padB;

  const maxColdY = useMemo(() => {
    let m = 7;
    for (const mId of ['bayesian_queue', 'full_info_staffing', 'oracle'] as ModelId[]) {
      for (const p of frontiers[mId]) {
        if (p.meanColdHoldMin > m) m = p.meanColdHoldMin;
      }
    }
    if (rollingP50.meanColdHoldMin > m) m = rollingP50.meanColdHoldMin;
    if (itemSumP50.meanColdHoldMin > m) m = itemSumP50.meanColdHoldMin;
    return Math.ceil(Math.min(14, m + 1));
  }, [frontiers, rollingP50, itemSumP50]);

  const xLate = (latePct: number) => padL + (Math.min(75, Math.max(0, latePct)) / 75) * innerW;
  const yCold = (holdMin: number) =>
    padT + innerH - (Math.min(maxColdY, Math.max(0, holdMin)) / maxColdY) * innerH;

  const buildPath = (pts: ParetoPoint[]) =>
    pts
      .map((p, i) => `${i === 0 ? 'M' : 'L'} ${xLate(p.lateRatePct).toFixed(1)} ${yCold(p.meanColdHoldMin).toFixed(1)}`)
      .join(' ');

  const unthrottledCf = bundle.throttleCounterfactuals.find((c) => c.policyId === 'none');
  const bayesianCf = bundle.throttleCounterfactuals.find((c) => c.policyId === 'bayesian_p80');
  const maxCfP95 = Math.max(
    30,
    ...bundle.throttleCounterfactuals.map((c) => Math.max(c.offPremiseP95DurationMin, c.dineInP95DurationMin)),
  );

  return (
    <div className="space-y-4">
      {/* SECTION A: Courier Wait vs. Cold-Hold Asymmetric Quote Policy */}
      <div className="bg-[#111620] border border-[#1F2735] rounded-md p-4 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold text-slate-100">
              3P Delivery &amp; Pickup Quote Optimization (Courier Wait vs. Cold Food)
            </h2>
            <p className="text-xs text-slate-400 mt-0.5 max-w-2xl">
              Calibrated quantiles let operators tune published DoorDash / UberEats prep times to their exact SLA cost ratio: penalizing late courier lobby wait (λ×) against food sitting cold on the pickup rack (1×).
            </p>
          </div>

          <div className="flex items-center gap-1 bg-[#0D1119] p-1 rounded border border-[#1F2735]">
            <button
              type="button"
              onClick={() => setOffPremiseOnly(true)}
              className={`px-2.5 py-1 text-xs rounded transition-colors ${
                offPremiseOnly
                  ? 'bg-[#1D2636] text-amber-300 font-medium'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              3P &amp; Pickup Only
            </button>
            <button
              type="button"
              onClick={() => setOffPremiseOnly(false)}
              className={`px-2.5 py-1 text-xs rounded transition-colors ${
                !offPremiseOnly
                  ? 'bg-[#1D2636] text-amber-300 font-medium'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              All Orders
            </button>
          </div>
        </div>

        {/* Asymmetric Cost Weight Slider + Optimal Recommendation */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-center bg-[#0D1119] border border-[#1F2735] rounded p-3.5">
          <div className="lg:col-span-6 space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <label htmlFor="lambda-slider" className="font-medium text-slate-200">
                Asymmetric Late Penalty Weight (λ)
              </label>
              <span className="font-mono tabular-nums text-amber-400 font-semibold">
                {lateCostWeight.toFixed(1)}× worse than cold hold
              </span>
            </div>
            <input
              id="lambda-slider"
              type="range"
              min={0.5}
              max={10.0}
              step={0.5}
              value={lateCostWeight}
              onChange={(e) => onChangeLateCostWeight(Number(e.target.value))}
              className="w-full"
            />
            <div className="flex justify-between text-[11px] font-mono text-slate-500">
              <span>0.5× (Freshness first)</span>
              <span>3.0× (Balanced 3P)</span>
              <span>10.0× (Strict courier SLA)</span>
            </div>
          </div>

          <div className="lg:col-span-6 flex flex-wrap items-center justify-between gap-3 lg:border-l lg:border-[#1F2735] lg:pl-4">
            <div className="space-y-0.5">
              <div className="text-[11px] text-slate-400">Bayes-Optimal ReadyWindow Quote</div>
              <div className="flex items-baseline gap-2.5 font-mono tabular-nums">
                <span className="text-xl font-semibold text-amber-400">
                  {optBayes.quantileLabel}
                </span>
                <span className="text-xs text-emerald-400">
                  {formatPct(100 - optBayes.lateRatePct, 1)} on-time
                </span>
                <span className="text-xs text-slate-400">
                  · {formatMin(optBayes.meanColdHoldMin)} rack hold
                </span>
              </div>
              <div className="text-[11px] font-mono tabular-nums text-slate-500">
                Composite Cost {optBayes.compositeCost.toFixed(2)} vs. Rolling Mean{' '}
                {rollingP50.compositeCost.toFixed(2)}
              </div>
            </div>

            <button
              type="button"
              onClick={() => onApplyRecommendedQuantile(recommendedUiQuantile)}
              className="px-3 py-1.5 text-xs font-medium rounded-md bg-amber-500/15 border border-amber-500/60 text-amber-300 hover:bg-amber-500/25 transition-colors whitespace-nowrap shrink-0"
            >
              Apply {recommendedUiQuantile.toUpperCase()} to Live Dispatch
            </button>
          </div>
        </div>

        {/* Multi-Model Pareto Frontier Chart + Policy Summary */}
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
          <div className="xl:col-span-8 bg-[#0D1119] border border-[#1F2735] rounded p-3">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs mb-2">
              <span className="text-slate-300 font-medium">
                Pareto Frontier: Late Rate (%) vs. Pickup Rack Cold-Hold Time (min)
              </span>
              <span className="text-[11px] text-slate-500 font-mono">
                Closer to bottom-left = better operational frontier
              </span>
            </div>

            <svg viewBox={`0 0 ${svgW} ${svgH}`} className="w-full h-auto block select-none">
              {/* Grid lines */}
              {[0, 15, 30, 45, 60, 75].map((xVal) => (
                <g key={xVal}>
                  <line
                    x1={xLate(xVal)}
                    y1={padT}
                    x2={xLate(xVal)}
                    y2={padT + innerH}
                    stroke="#18202D"
                    strokeWidth={1}
                  />
                  <text
                    x={xLate(xVal)}
                    y={svgH - 18}
                    textAnchor="middle"
                    className="fill-slate-500 text-[10px] font-mono"
                  >
                    {xVal}%
                  </text>
                </g>
              ))}
              {Array.from({ length: 5 }, (_, i) => (maxColdY / 4) * i).map((yVal) => (
                <g key={yVal}>
                  <line
                    x1={padL}
                    y1={yCold(yVal)}
                    x2={svgW - padR}
                    y2={yCold(yVal)}
                    stroke="#18202D"
                    strokeWidth={1}
                  />
                  <text
                    x={padL - 8}
                    y={yCold(yVal) + 3.5}
                    textAnchor="end"
                    className="fill-slate-500 text-[10px] font-mono"
                  >
                    {yVal.toFixed(1)}m
                  </text>
                </g>
              ))}

              {/* Axis labels */}
              <text
                x={padL + innerW / 2}
                y={svgH - 3}
                textAnchor="middle"
                className="fill-slate-400 text-[11px]"
              >
                Late Order / Courier Wait Rate (%)
              </text>
              <text
                x={14}
                y={padT + innerH / 2}
                textAnchor="middle"
                transform={`rotate(-90 14 ${padT + innerH / 2})`}
                className="fill-slate-400 text-[11px]"
              >
                Avg Rack Cold-Hold (min)
              </text>

              {/* Oracle frontier */}
              <path
                d={buildPath(frontiers.oracle)}
                fill="none"
                stroke={MODEL_METADATA.oracle.color}
                strokeWidth={1.6}
                strokeDasharray="6 3"
              />
              {/* Full-Info Staffing + Queue frontier */}
              <path
                d={buildPath(frontiers.full_info_staffing)}
                fill="none"
                stroke={MODEL_METADATA.full_info_staffing.color}
                strokeWidth={2}
              />
              {/* ReadyWindow Bayesian + Queue frontier */}
              <path
                d={buildPath(frontiers.bayesian_queue)}
                fill="none"
                stroke={MODEL_METADATA.bayesian_queue.color}
                strokeWidth={2.6}
              />

              {/* Quantile markers along ReadyWindow curve */}
              {frontiers.bayesian_queue.map((pt) => (
                <g key={pt.quantileLabel}>
                  <circle
                    cx={xLate(pt.lateRatePct)}
                    cy={yCold(pt.meanColdHoldMin)}
                    r={pt.quantileLabel === optBayes.quantileLabel ? 5.5 : 2.8}
                    fill={
                      pt.quantileLabel === optBayes.quantileLabel
                        ? '#F59E0B'
                        : '#0D1119'
                    }
                    stroke="#F59E0B"
                    strokeWidth={1.8}
                  />
                  {(['P50', 'P80', 'P90'].includes(pt.quantileLabel) ||
                    pt.quantileLabel === optBayes.quantileLabel) && (
                    <text
                      x={xLate(pt.lateRatePct) + 7}
                      y={yCold(pt.meanColdHoldMin) - 5}
                      className="fill-amber-300 text-[10px] font-mono"
                    >
                      {pt.quantileLabel}
                    </text>
                  )}
                </g>
              ))}

              {/* Optimal marker on Full-Info & Oracle */}
              <circle
                cx={xLate(optFullInfo.lateRatePct)}
                cy={yCold(optFullInfo.meanColdHoldMin)}
                r={4.5}
                fill="#06B6D4"
                stroke="#090C12"
                strokeWidth={1.2}
              />
              <circle
                cx={xLate(optOracle.lateRatePct)}
                cy={yCold(optOracle.meanColdHoldMin)}
                r={4.2}
                fill="#A78BFA"
                stroke="#090C12"
                strokeWidth={1.2}
              />

              {/* Naive Baseline Fixed Operating Points */}
              {[
                { label: 'Rolling Mean (P50)', pt: rollingP50, color: '#94A3B8' },
                { label: 'Static 16m', pt: staticPt, color: '#64748B' },
                { label: 'Item Sum', pt: itemSumP50, color: '#CBD5E1' },
              ].map((base) => (
                <g key={base.label}>
                  <rect
                    x={xLate(base.pt.lateRatePct) - 3.5}
                    y={yCold(base.pt.meanColdHoldMin) - 3.5}
                    width={7}
                    height={7}
                    fill={base.color}
                    stroke="#090C12"
                    strokeWidth={1}
                  />
                  <text
                    x={xLate(base.pt.lateRatePct) + 7}
                    y={yCold(base.pt.meanColdHoldMin) + 3}
                    className="fill-slate-400 text-[10px] font-mono"
                  >
                    {base.label}
                  </text>
                </g>
              ))}
            </svg>
          </div>

          {/* Model Comparison at Current Lambda */}
          <div className="xl:col-span-4 bg-[#0D1119] border border-[#1F2735] rounded p-3.5 flex flex-col justify-between space-y-3">
            <div className="space-y-2.5">
              <div className="text-xs font-semibold text-slate-200">
                Policy Economics at λ = {lateCostWeight.toFixed(1)}×
              </div>
              {[
                {
                  name: 'ReadyWindow (Zero-Config)',
                  color: '#F59E0B',
                  pt: optBayes,
                },
                {
                  name: 'Full-Info Staffing + Q',
                  color: '#06B6D4',
                  pt: optFullInfo,
                },
                {
                  name: 'Oracle Floor',
                  color: '#A78BFA',
                  pt: optOracle,
                },
                {
                  name: 'Naive Rolling Mean (P50)',
                  color: '#94A3B8',
                  pt: rollingP50,
                },
                {
                  name: 'Static 16m Quote',
                  color: '#64748B',
                  pt: staticPt,
                },
              ].map((row) => (
                <div
                  key={row.name}
                  className="py-2 border-b border-[#1A2130] last:border-b-0 space-y-1"
                >
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium" style={{ color: row.color }}>
                      {row.name}
                    </span>
                    <span className="font-mono tabular-nums text-slate-100 font-semibold">
                      Cost {row.pt.compositeCost.toFixed(2)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-[11px] font-mono tabular-nums text-slate-400">
                    <span>
                      {row.pt.quantileLabel} · Late {formatPct(row.pt.lateRatePct, 1)}
                    </span>
                    <span>
                      Wait {formatMin(row.pt.meanLateMin)} · Hold {formatMin(row.pt.meanColdHoldMin)}
                    </span>
                  </div>
                </div>
              ))}
            </div>
            <p className="text-[11px] leading-relaxed text-slate-500">
              Cost = λ · E[Courier Wait] + E[Pickup Rack Cold-Hold]. Lower composite cost achieves better courier SLA without leaving orders cold.
            </p>
          </div>
        </div>
      </div>

      {/* SECTION B: Closed-Loop Online Intake Throttling ("Stop Intake") Counterfactuals */}
      <div className="bg-[#111620] border border-[#1F2735] rounded-md p-4 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold text-slate-100">
              Closed-Loop Online Intake Pause (&ldquo;Stop Intake&rdquo;) Counterfactuals
            </h2>
            <p className="text-xs text-slate-400 mt-0.5 max-w-3xl">
              Replays the exact same seeded demand stream under four intake-pause policies at threshold{' '}
              <span className="font-mono text-amber-300">{bundle.config.pauseThresholdMin}m</span> (resuming ≤{' '}
              <span className="font-mono text-slate-200">
                {(bundle.config.pauseThresholdMin * bundle.config.resumeRatio).toFixed(1)}m
              </span>
              ). Dine-in orders always enter; only DoorDash / UberEats / Online Pickup intake is paused when triggered.
            </p>
          </div>

          <div className="flex items-center gap-2 bg-[#0D1119] border border-[#1F2735] rounded px-3 py-1.5">
            <span className="text-xs text-slate-400">Threshold</span>
            <input
              type="range"
              aria-label="Counterfactual online pause threshold"
              min={16}
              max={40}
              step={1}
              value={bundle.config.pauseThresholdMin}
              onChange={(e) => onUpdatePauseThreshold(Number(e.target.value))}
              className="w-24"
            />
            <span className="text-xs font-mono tabular-nums text-amber-400 w-8 text-right">
              {bundle.config.pauseThresholdMin}m
            </span>
          </div>
        </div>

        {/* Highlight Takeaway Callout (Hairline Surface, No Left Stripe) */}
        {unthrottledCf && bayesianCf && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 bg-[#0D1119] border border-[#1F2735] rounded p-3.5 text-xs">
            <div>
              <div className="text-slate-400">Worst Ticket Blowup Prevented</div>
              <div className="mt-1 font-mono tabular-nums text-base text-slate-100 font-semibold">
                {formatMin(unthrottledCf.maxDurationMin)} →{' '}
                <span className="text-emerald-400">{formatMin(bayesianCf.maxDurationMin)}</span>
              </div>
              <div className="text-[11px] text-slate-500 mt-0.5">
                Max active queue: {unthrottledCf.maxBacklogTickets} → {bayesianCf.maxBacklogTickets} tickets
              </div>
            </div>
            <div>
              <div className="text-slate-400">Dine-In Guest P95 Protected</div>
              <div className="mt-1 font-mono tabular-nums text-base text-slate-100 font-semibold">
                {formatMin(unthrottledCf.dineInP95DurationMin)} →{' '}
                <span className="text-emerald-400">{formatMin(bayesianCf.dineInP95DurationMin)}</span>
              </div>
              <div className="text-[11px] text-slate-500 mt-0.5">
                Dine-in avg ticket time: {formatMin(unthrottledCf.dineInAvgDurationMin)} →{' '}
                {formatMin(bayesianCf.dineInAvgDurationMin)}
              </div>
            </div>
            <div>
              <div className="text-slate-400">Online Volume Retained</div>
              <div className="mt-1 font-mono tabular-nums text-base text-amber-400 font-semibold">
                {formatPct(bayesianCf.onlineRetainedPct, 1)}
              </div>
              <div className="text-[11px] text-slate-500 mt-0.5">
                {bayesianCf.onlineAccepted}/{bayesianCf.onlineDemandTotal} accepted ·{' '}
                {bayesianCf.totalPauseMin.toFixed(0)}m paused across {bayesianCf.pauseWindowCount} window
                {bayesianCf.pauseWindowCount === 1 ? '' : 's'}
              </div>
            </div>
          </div>
        )}

        {/* Counterfactual Comparison Matrix */}
        <div className="overflow-x-auto bg-[#0D1119] border border-[#1F2735] rounded">
          <table className="w-full text-left border-collapse text-xs">
            <thead className="text-slate-400 border-b border-[#1F2735]">
              <tr>
                <th className="py-2.5 px-4 font-medium">Intake Throttling Policy</th>
                <th className="py-2.5 px-3 font-medium text-right">Online Retained</th>
                <th className="py-2.5 px-3 font-medium text-right">Diverted</th>
                <th className="py-2.5 px-3 font-medium text-right">Paused Time</th>
                <th className="py-2.5 px-3 font-medium text-right">3P Avg Wait</th>
                <th className="py-2.5 px-3 font-medium text-right">3P P95 Time</th>
                <th className="py-2.5 px-3 font-medium text-right">Dine-In P95</th>
                <th className="py-2.5 px-4 font-medium text-right">Peak Backlog</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1A2130] font-mono tabular-nums">
              {bundle.throttleCounterfactuals.map((cf) => {
                const isRw = cf.policyId === 'bayesian_p80';
                const isFi = cf.policyId === 'full_info_p80';
                return (
                  <tr
                    key={cf.policyId}
                    className={isRw ? 'bg-amber-500/10' : 'hover:bg-[#161C28]'}
                  >
                    <td className="py-2.5 px-4 font-sans">
                      <div
                        className={`font-medium ${
                          isRw ? 'text-amber-300' : isFi ? 'text-cyan-300' : 'text-slate-200'
                        }`}
                      >
                        {cf.label}
                      </div>
                      <div className="text-[11px] text-slate-500">{cf.tierLabel}</div>
                    </td>
                    <td className="py-2.5 px-3 text-right text-slate-100">
                      {formatPct(cf.onlineRetainedPct, 1)}
                    </td>
                    <td className="py-2.5 px-3 text-right text-rose-300">
                      {cf.onlineThrottled}
                    </td>
                    <td className="py-2.5 px-3 text-right text-slate-300">
                      {cf.totalPauseMin.toFixed(0)}m ({cf.pauseWindowCount})
                    </td>
                    <td className="py-2.5 px-3 text-right text-slate-200">
                      {formatMin(cf.offPremiseAvgCourierWaitMin, 2)}
                    </td>
                    <td className="py-2.5 px-3 text-right">
                      <div className="inline-flex items-center gap-2 justify-end">
                        <div className="w-14 h-1.5 bg-[#161C28] rounded-sm overflow-hidden hidden sm:block">
                          <div
                            className={
                              cf.offPremiseP95DurationMin > bundle.config.pauseThresholdMin + 4
                                ? 'bg-rose-400 h-full'
                                : 'bg-emerald-400 h-full'
                            }
                            style={{
                              width: `${Math.min(100, (cf.offPremiseP95DurationMin / maxCfP95) * 100)}%`,
                            }}
                          />
                        </div>
                        <span className="text-slate-100">
                          {formatMin(cf.offPremiseP95DurationMin)}
                        </span>
                      </div>
                    </td>
                    <td className="py-2.5 px-3 text-right text-slate-200">
                      {formatMin(cf.dineInP95DurationMin)}
                    </td>
                    <td className="py-2.5 px-4 text-right text-slate-300">
                      {cf.maxBacklogTickets} tix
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
