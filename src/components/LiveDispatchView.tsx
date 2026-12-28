import { useMemo, useState } from 'react';
import { MENU_STATIC_MAP, MOD_STATIC_MAP, MODEL_METADATA, MODEL_ORDER, STATIONS, STATION_ORDER } from '../engine/menu';
import type { EnrichedOrderRecord, SimulationBundle } from '../engine/types';
import { formatMin, formatPct, formatServiceClock, formatSignedMin } from '../utils/format';

interface LiveDispatchViewProps {
  bundle: SimulationBundle;
  currentTimeMin: number;
  selectedOrderId: string;
  onSelectOrder: (orderId: string) => void;
  onScrubTime: (timeMin: number) => void;
}

type LedgerFilter = 'all' | 'late' | 'off_premise' | 'dine_in' | 'diverted';

export function LiveDispatchView({
  bundle,
  currentTimeMin,
  selectedOrderId,
  onSelectOrder,
  onScrubTime,
}: LiveDispatchViewProps) {
  const [ledgerFilter, setLedgerFilter] = useState<LedgerFilter>('all');
  const [hoveredOrderId, setHoveredOrderId] = useState<string | null>(null);

  const visibleOrders = useMemo(
    () => bundle.orders.filter((o) => o.arrivedAtMin <= currentTimeMin),
    [bundle.orders, currentTimeMin],
  );

  const completedNow = useMemo(
    () => visibleOrders.filter((o) => o.completedAtMin <= currentTimeMin),
    [visibleOrders, currentTimeMin],
  );

  const activeNow = useMemo(
    () => visibleOrders.filter((o) => o.completedAtMin > currentTimeMin),
    [visibleOrders, currentTimeMin],
  );

  const divertedNow = useMemo(
    () => bundle.throttledOrders.filter((t) => t.arrivedAtMin <= currentTimeMin),
    [bundle.throttledOrders, currentTimeMin],
  );

  // Latest throughput telemetry sample <= currentTimeMin
  const currentTelemetry = useMemo(() => {
    const pts = bundle.throughputSeries;
    if (pts.length === 0) return null;
    let best = pts[0];
    for (let i = 0; i < pts.length; i++) {
      if (pts[i].timeMin <= currentTimeMin) best = pts[i];
      else break;
    }
    return best;
  }, [bundle.throughputSeries, currentTimeMin]);

  const selectedOrder: EnrichedOrderRecord | undefined = useMemo(() => {
    return (
      bundle.orders.find((o) => o.orderId === selectedOrderId) ??
      bundle.orders.find((o) => o.isLateAtQuote && o.channel !== 'dine_in') ??
      bundle.orders[0]
    );
  }, [bundle.orders, selectedOrderId]);

  const hoveredOrder = useMemo(
    () => (hoveredOrderId ? bundle.orders.find((o) => o.orderId === hoveredOrderId) ?? null : null),
    [bundle.orders, hoveredOrderId],
  );

  const filteredLedgerOrders = useMemo(() => {
    const base = visibleOrders.slice().reverse();
    if (ledgerFilter === 'late') return base.filter((o) => o.isLateAtQuote);
    if (ledgerFilter === 'off_premise') return base.filter((o) => o.channel !== 'dine_in');
    if (ledgerFilter === 'dine_in') return base.filter((o) => o.channel === 'dine_in');
    return base;
  }, [visibleOrders, ledgerFilter]);

  // KPI computations
  const bayesBench = bundle.benchmarks.bayesian_queue;
  const rollingBench = bundle.benchmarks.rolling_mean;
  const offPremCompleted = completedNow.filter((o) => o.channel !== 'dine_in');
  const offPremOnTimePct =
    offPremCompleted.length > 0
      ? (offPremCompleted.filter((o) => !o.isLateAtQuote).length / offPremCompleted.length) * 100
      : bayesBench.onTimeAtP80Pct;
  const avgCourierWait =
    offPremCompleted.length > 0
      ? offPremCompleted.reduce((a, o) => a + o.courierWaitMin, 0) / offPremCompleted.length
      : 0;

  // Chart dimensions for Readiness Tape SVG
  const tapeW = 860;
  const tapeH = 248;
  const padL = 44;
  const padR = 16;
  const padT = 18;
  const padB = 28;
  const innerW = tapeW - padL - padR;
  const innerH = tapeH - padT - padB;

  const maxTime = Math.max(60, bundle.serviceEndMin);
  const maxDur = useMemo(() => {
    let m = Math.max(32, bundle.config.pauseThresholdMin + 8);
    for (const o of bundle.orders) {
      if (o.actualDurationMin > m) m = o.actualDurationMin;
      if (o.forecasts.bayesian_queue.p90 > m) m = o.forecasts.bayesian_queue.p90;
    }
    return Math.ceil(m / 5) * 5;
  }, [bundle.orders, bundle.config.pauseThresholdMin]);

  const xScale = (t: number) => padL + (Math.min(maxTime, Math.max(0, t)) / maxTime) * innerW;
  const yScaleDur = (d: number) => padT + innerH - (Math.min(maxDur, Math.max(0, d)) / maxDur) * innerH;

  // Synchronized Latent Throughput & Quote Ribbon SVG dimensions
  const ribbonH = 148;
  const rPadT = 14;
  const rPadB = 24;
  const rInnerH = ribbonH - rPadT - rPadB;
  const yScaleSpeed = (s: number) => rPadT + rInnerH - ((Math.min(1.3, Math.max(0.35, s)) - 0.35) / 0.95) * rInnerH;

  const speedPaths = useMemo(() => {
    const pts = bundle.throughputSeries;
    if (pts.length < 2) return { truePath: '', infPath: '', bandPath: '' };
    const truePath = pts
      .map((p, i) => `${i === 0 ? 'M' : 'L'} ${xScale(p.timeMin).toFixed(1)} ${yScaleSpeed(p.trueSpeed).toFixed(1)}`)
      .join(' ');
    const infPath = pts
      .map((p, i) => `${i === 0 ? 'M' : 'L'} ${xScale(p.timeMin).toFixed(1)} ${yScaleSpeed(p.inferredSpeed).toFixed(1)}`)
      .join(' ');
    const upper = pts.map((p) => `${xScale(p.timeMin).toFixed(1)} ${yScaleSpeed(p.inferredSpeedHigh).toFixed(1)}`);
    const lower = pts
      .slice()
      .reverse()
      .map((p) => `${xScale(p.timeMin).toFixed(1)} ${yScaleSpeed(p.inferredSpeedLow).toFixed(1)}`);
    const bandPath = `M ${upper.join(' L ')} L ${lower.join(' L ')} Z`;
    return { truePath, infPath, bandPath };
  }, [bundle.throughputSeries, maxTime]);

  const liveQuoteLinePath = useMemo(() => {
    const pts = bundle.throughputSeries;
    if (pts.length < 2) return '';
    return pts
      .map(
        (p, i) =>
          `${i === 0 ? 'M' : 'L'} ${xScale(p.timeMin).toFixed(1)} ${yScaleDur(
            bundle.config.quoteQuantile === 'p50' ? p.liveBayesianP50Min : p.liveBayesianP80Min,
          ).toFixed(1)}`,
      )
      .join(' ');
  }, [bundle.throughputSeries, maxTime, maxDur, bundle.config.quoteQuantile]);

  const timeTicks = useMemo(() => {
    const step = maxTime > 240 ? 45 : maxTime > 150 ? 30 : 20;
    const ticks: number[] = [];
    for (let t = 0; t <= maxTime; t += step) ticks.push(t);
    return ticks;
  }, [maxTime]);

  const durTicks = useMemo(() => {
    const step = maxDur > 45 ? 10 : 5;
    const ticks: number[] = [];
    for (let d = 0; d <= maxDur; d += step) ticks.push(d);
    return ticks;
  }, [maxDur]);

  const liveQuoteNow = currentTelemetry
    ? bundle.config.quoteQuantile === 'p50'
      ? currentTelemetry.liveBayesianP50Min
      : currentTelemetry.liveBayesianP80Min
    : 14.0;

  return (
    <div className="space-y-4">
      {/* 4-Column Tabular KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
        <div className="bg-[#111620] border border-[#1F2735] rounded-md px-4 py-3">
          <div className="text-xs text-slate-400">3P / Pickup Quote MAE</div>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="text-2xl font-mono font-semibold tabular-nums text-slate-100">
              {bayesBench.offPremiseMaeMin.toFixed(2)}
            </span>
            <span className="text-xs font-mono text-slate-400">min</span>
          </div>
          <div className="mt-1 text-xs font-mono tabular-nums text-emerald-400">
            {(rollingBench.offPremiseMaeMin - bayesBench.offPremiseMaeMin).toFixed(2)}m better than Rolling Mean
          </div>
        </div>

        <div className="bg-[#111620] border border-[#1F2735] rounded-md px-4 py-3">
          <div className="text-xs text-slate-400">
            Courier On-Time ({bundle.config.quoteQuantile.toUpperCase()} Quote)
          </div>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="text-2xl font-mono font-semibold tabular-nums text-slate-100">
              {formatPct(offPremOnTimePct, 1)}
            </span>
            <span className="text-xs font-mono text-slate-400">
              · {offPremCompleted.length} bumped
            </span>
          </div>
          <div className="mt-1 text-xs font-mono tabular-nums text-slate-400">
            Avg courier wait {avgCourierWait.toFixed(2)}m · {activeNow.length} in-flight
          </div>
        </div>

        <div className="bg-[#111620] border border-[#1F2735] rounded-md px-4 py-3">
          <div className="text-xs text-slate-400">Online Intake Gate &amp; Live 3P Quote</div>
          <div className="mt-1 flex items-baseline justify-between gap-2">
            <span
              className={`text-sm font-semibold ${
                currentTelemetry?.isOnlinePaused ? 'text-rose-400' : 'text-emerald-400'
              }`}
            >
              {currentTelemetry?.isOnlinePaused ? '▲ Online Paused' : '● Accepting Online'}
            </span>
            <span className="text-xl font-mono font-semibold tabular-nums text-amber-400">
              {liveQuoteNow.toFixed(1)}m
            </span>
          </div>
          <div className="mt-1 text-xs font-mono tabular-nums text-slate-400">
            {divertedNow.length} diverted · Gate {bundle.config.throttleEnabled ? `≥ ${bundle.config.pauseThresholdMin}m` : 'Off'}
          </div>
        </div>

        <div className="bg-[#111620] border border-[#1F2735] rounded-md px-4 py-3">
          <div className="text-xs text-slate-400">Naive → Oracle Gap Closed</div>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="text-2xl font-mono font-semibold tabular-nums text-amber-400">
              {formatPct(bayesBench.oracleGapRecoveredPct, 0)}
            </span>
            <span className="text-xs font-mono text-slate-400">zero-config</span>
          </div>
          <div className="mt-1 text-xs font-mono tabular-nums text-slate-400">
            Full-Info Staff+Q: {formatPct(bundle.benchmarks.full_info_staffing.oracleGapRecoveredPct, 0)}
          </div>
        </div>
      </div>

      {/* Primary Stage: Live Dispatch & Readiness Tape + Synchronized s_t Ribbon */}
      <div className="bg-[#111620] border border-[#1F2735] rounded-md p-4 space-y-3">
        <div className="flex flex-wrap items-baseline justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold text-slate-100">
              Live Dispatch &amp; Order Readiness Tape
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Click any ticket to inspect bottlenecks and 6-model errors · Vertical whiskers span P50–P90, dots mark actual bump duration.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-400 font-mono">
            <span className="text-emerald-400">● On-Time</span>
            <span className="text-rose-400">● Late / Courier Wait</span>
            <span className="text-amber-400">— Live 3P Quote</span>
            {bundle.config.throttleEnabled && (
              <span className="text-rose-300">■ Online Paused</span>
            )}
          </div>
        </div>

        {/* Readiness Tape SVG */}
        <div className="relative bg-[#0D1119] border border-[#1F2735] rounded overflow-hidden">
          {hoveredOrder && (
            <div className="pointer-events-none absolute top-2 right-3 z-10 bg-[#111620]/95 border border-[#334155] rounded px-2.5 py-1.5 text-[11px] font-mono tabular-nums text-slate-200">
              <span className="text-amber-400 font-semibold">{hoveredOrder.orderId}</span>
              <span className="text-slate-500"> · </span>
              <span>{hoveredOrder.platform}</span>
              <span className="text-slate-500"> · </span>
              <span>Actual {formatMin(hoveredOrder.actualDurationMin)}</span>
              <span className="text-slate-500"> · </span>
              <span>Quote {formatMin(hoveredOrder.publishedQuoteMin)}</span>
            </div>
          )}

          <svg
            viewBox={`0 0 ${tapeW} ${tapeH}`}
            className="w-full h-auto block cursor-crosshair select-none"
            onClick={(e) => {
              // Allow clicking background to scrub service clock
              const rect = e.currentTarget.getBoundingClientRect();
              const relX = ((e.clientX - rect.left) / rect.width) * tapeW;
              if (relX >= padL && relX <= tapeW - padR) {
                const t = ((relX - padL) / innerW) * maxTime;
                onScrubTime(t);
              }
            }}
          >
            {/* Horizontal grid lines */}
            {durTicks.map((d) => (
              <g key={d}>
                <line
                  x1={padL}
                  y1={yScaleDur(d)}
                  x2={tapeW - padR}
                  y2={yScaleDur(d)}
                  stroke="#1B2230"
                  strokeWidth={1}
                />
                <text
                  x={padL - 8}
                  y={yScaleDur(d) + 3.5}
                  textAnchor="end"
                  className="fill-slate-500 text-[10px] font-mono"
                >
                  {d}m
                </text>
              </g>
            ))}

            {/* Rush Burst Window shading */}
            {bundle.config.burstIntensity > 1.15 && (
              <rect
                x={xScale(bundle.burstWindowMin[0])}
                y={padT}
                width={Math.max(2, xScale(bundle.burstWindowMin[1]) - xScale(bundle.burstWindowMin[0]))}
                height={innerH}
                fill="#F59E0B"
                fillOpacity={0.05}
              />
            )}

            {/* Staffing Drop Window shading */}
            {bundle.config.shiftDropFactor < 0.96 && (
              <rect
                x={xScale(bundle.shiftDropWindowMin[0])}
                y={padT}
                width={Math.max(
                  2,
                  xScale(bundle.shiftDropWindowMin[1]) - xScale(bundle.shiftDropWindowMin[0]),
                )}
                height={innerH}
                fill="#06B6D4"
                fillOpacity={0.055}
              />
            )}

            {/* Shaded Online Intake Pause Windows */}
            {bundle.pauseWindows.map((pw, idx) => (
              <g key={idx}>
                <rect
                  x={xScale(pw.startMin)}
                  y={padT}
                  width={Math.max(3, xScale(pw.endMin) - xScale(pw.startMin))}
                  height={innerH}
                  fill="#F43F5E"
                  fillOpacity={0.14}
                />
                <line
                  x1={xScale(pw.startMin)}
                  y1={padT}
                  x2={xScale(pw.endMin)}
                  y2={padT}
                  stroke="#F43F5E"
                  strokeWidth={2}
                />
              </g>
            ))}

            {/* Online Pause Threshold horizontal line */}
            {bundle.config.throttleEnabled && (
              <g>
                <line
                  x1={padL}
                  y1={yScaleDur(bundle.config.pauseThresholdMin)}
                  x2={tapeW - padR}
                  y2={yScaleDur(bundle.config.pauseThresholdMin)}
                  stroke="#F43F5E"
                  strokeOpacity={0.65}
                  strokeDasharray="4 4"
                  strokeWidth={1.2}
                />
                <text
                  x={tapeW - padR - 4}
                  y={yScaleDur(bundle.config.pauseThresholdMin) - 4}
                  textAnchor="end"
                  className="fill-rose-400 text-[10px] font-mono"
                >
                  Pause Gate {bundle.config.pauseThresholdMin}m
                </text>
              </g>
            )}

            {/* Live published 3P quote trajectory */}
            {liveQuoteLinePath && (
              <path
                d={liveQuoteLinePath}
                fill="none"
                stroke="#F59E0B"
                strokeWidth={1.5}
                strokeOpacity={0.8}
              />
            )}

            {/* Diverted online orders marked along bottom rail */}
            {bundle.throttledOrders.map((th) => {
              const tx = xScale(th.arrivedAtMin);
              const visible = th.arrivedAtMin <= currentTimeMin;
              return (
                <line
                  key={th.orderId}
                  x1={tx}
                  y1={padT + innerH - 7}
                  x2={tx}
                  y2={padT + innerH}
                  stroke="#F43F5E"
                  strokeWidth={1.5}
                  strokeOpacity={visible ? 0.85 : 0.2}
                />
              );
            })}

            {/* Per-order P50–P90 whiskers + actual completion markers */}
            {bundle.orders.map((o) => {
              const cx = xScale(o.arrivedAtMin);
              const y50 = yScaleDur(o.forecasts.bayesian_queue.p50);
              const y90 = yScaleDur(o.forecasts.bayesian_queue.p90);
              const yAct = yScaleDur(o.actualDurationMin);
              const isSelected = o.orderId === selectedOrder?.orderId;
              const isFuture = o.arrivedAtMin > currentTimeMin;
              const isInFlight = !isFuture && o.completedAtMin > currentTimeMin;

              const dotColor = isFuture
                ? '#334155'
                : isInFlight
                  ? '#F59E0B'
                  : o.isLateAtQuote
                    ? '#F43F5E'
                    : '#10B981';

              return (
                <g
                  key={o.orderId}
                  className="cursor-pointer"
                  onMouseEnter={() => setHoveredOrderId(o.orderId)}
                  onMouseLeave={() => setHoveredOrderId(null)}
                  onClick={(e) => {
                    e.stopPropagation();
                    onSelectOrder(o.orderId);
                  }}
                >
                  {/* Selection highlight column */}
                  {isSelected && (
                    <line
                      x1={cx}
                      y1={padT}
                      x2={cx}
                      y2={padT + innerH}
                      stroke="#F59E0B"
                      strokeOpacity={0.35}
                      strokeWidth={6}
                    />
                  )}
                  {/* P50 to P90 uncertainty interval whisker */}
                  <line
                    x1={cx}
                    y1={y50}
                    x2={cx}
                    y2={y90}
                    stroke={isSelected ? '#FDE68A' : '#475569'}
                    strokeOpacity={isFuture ? 0.2 : isSelected ? 0.95 : 0.65}
                    strokeWidth={isSelected ? 2 : 1.1}
                  />
                  {/* Actual completion point */}
                  <circle
                    cx={cx}
                    cy={yAct}
                    r={isSelected ? 4.5 : o.channel === 'dine_in' ? 2.3 : 2.9}
                    fill={isInFlight ? '#0D1119' : dotColor}
                    stroke={isSelected ? '#FFFFFF' : dotColor}
                    strokeWidth={isSelected ? 1.5 : isInFlight ? 1.5 : 0.6}
                    fillOpacity={isFuture ? 0.2 : 0.92}
                    strokeOpacity={isFuture ? 0.25 : 1}
                  />
                </g>
              );
            })}

            {/* Current Service Clock Playhead */}
            <line
              x1={xScale(currentTimeMin)}
              y1={padT}
              x2={xScale(currentTimeMin)}
              y2={padT + innerH}
              stroke="#F8FAFC"
              strokeWidth={1.2}
              strokeDasharray="2 2"
              strokeOpacity={0.75}
            />

            {/* X-axis Service Clock ticks */}
            {timeTicks.map((t) => (
              <text
                key={t}
                x={xScale(t)}
                y={tapeH - 8}
                textAnchor="middle"
                className="fill-slate-500 text-[10px] font-mono"
              >
                {formatServiceClock(t)}
              </text>
            ))}
          </svg>
        </div>

        {/* Synchronized Latent Kitchen Throughput (s_t) Ribbon */}
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-medium text-slate-300">
              Latent Kitchen Speed Filter (s_t) — Inferred vs. Hidden Ground Truth
            </span>
            <div className="flex items-center gap-4 font-mono text-[11px] tabular-nums">
              <span className="text-amber-400">
                — Inferred ŝ_t {currentTelemetry ? `${Math.round(currentTelemetry.inferredSpeed * 100)}%` : '100%'}
              </span>
              <span className="text-cyan-400">
                -- True s_t {currentTelemetry ? `${Math.round(currentTelemetry.trueSpeed * 100)}%` : '100%'}
              </span>
              <span className="text-slate-500">90% Credible Band</span>
            </div>
          </div>

          <div className="bg-[#0D1119] border border-[#1F2735] rounded overflow-hidden">
            <svg viewBox={`0 0 ${tapeW} ${ribbonH}`} className="w-full h-auto block select-none">
              {[0.5, 0.75, 1.0, 1.25].map((sp) => (
                <g key={sp}>
                  <line
                    x1={padL}
                    y1={yScaleSpeed(sp)}
                    x2={tapeW - padR}
                    y2={yScaleSpeed(sp)}
                    stroke={sp === 1.0 ? '#2A3548' : '#18202D'}
                    strokeWidth={1}
                  />
                  <text
                    x={padL - 8}
                    y={yScaleSpeed(sp) + 3.5}
                    textAnchor="end"
                    className="fill-slate-500 text-[10px] font-mono"
                  >
                    {Math.round(sp * 100)}%
                  </text>
                </g>
              ))}

              {/* 90% credible band */}
              {speedPaths.bandPath && (
                <path d={speedPaths.bandPath} fill="#F59E0B" fillOpacity={0.14} />
              )}
              {/* Hidden true s_t */}
              {speedPaths.truePath && (
                <path
                  d={speedPaths.truePath}
                  fill="none"
                  stroke="#06B6D4"
                  strokeWidth={1.6}
                  strokeDasharray="5 3"
                />
              )}
              {/* ReadyWindow inferred s_t */}
              {speedPaths.infPath && (
                <path d={speedPaths.infPath} fill="none" stroke="#F59E0B" strokeWidth={2} />
              )}

              {/* Playhead */}
              <line
                x1={xScale(currentTimeMin)}
                y1={rPadT}
                x2={xScale(currentTimeMin)}
                y2={rPadT + rInnerH}
                stroke="#F8FAFC"
                strokeWidth={1.2}
                strokeDasharray="2 2"
                strokeOpacity={0.75}
              />

              {timeTicks.map((t) => (
                <text
                  key={t}
                  x={xScale(t)}
                  y={ribbonH - 6}
                  textAnchor="middle"
                  className="fill-slate-500 text-[10px] font-mono"
                >
                  {formatServiceClock(t)}
                </text>
              ))}
            </svg>
          </div>
        </div>
      </div>

      {/* Bottom Split: Filterable Ticket Ledger + "Why Was This Order Late?" Forensic Inspector */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-stretch">
        {/* Ticket Ledger (5 cols) */}
        <div className="xl:col-span-5 bg-[#111620] border border-[#1F2735] rounded-md flex flex-col min-h-[420px]">
          <div className="px-4 py-3 border-b border-[#1F2735] space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-slate-100">Ticket Stream</h3>
              <span className="text-xs font-mono tabular-nums text-slate-400">
                {visibleOrders.length} accepted · {divertedNow.length} paused
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-1 bg-[#0D1119] p-1 rounded border border-[#1F2735]">
              {(
                [
                  { id: 'all', label: 'All' },
                  { id: 'late', label: 'Late' },
                  { id: 'off_premise', label: '3P / Pickup' },
                  { id: 'dine_in', label: 'Dine-In' },
                  { id: 'diverted', label: `Paused (${divertedNow.length})` },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setLedgerFilter(tab.id)}
                  className={`px-2.5 py-1 text-xs rounded transition-colors whitespace-nowrap shrink-0 ${
                    ledgerFilter === tab.id
                      ? 'bg-[#1D2636] text-amber-300 font-medium'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          <div className="overflow-y-auto max-h-[440px] flex-1">
            {ledgerFilter === 'diverted' ? (
              divertedNow.length === 0 ? (
                <div className="p-6 text-center text-xs text-slate-500">
                  No online orders diverted up to {formatServiceClock(currentTimeMin)}. Enable Auto-Pause or lower the pause threshold to test intake throttling.
                </div>
              ) : (
                <table className="w-full text-left border-collapse text-xs">
                  <thead className="sticky top-0 bg-[#0D1119] text-slate-400 border-b border-[#1F2735]">
                    <tr>
                      <th className="py-2 px-3 font-medium">Order</th>
                      <th className="py-2 px-2 font-medium">Channel</th>
                      <th className="py-2 px-2 font-medium text-right">Time</th>
                      <th className="py-2 px-3 font-medium text-right">Gate Quote</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#1A2130] font-mono tabular-nums">
                    {divertedNow
                      .slice()
                      .reverse()
                      .map((th) => (
                        <tr key={th.orderId} className="hover:bg-[#161C28]">
                          <td className="py-2 px-3 text-rose-300">{th.orderId}</td>
                          <td className="py-2 px-2 font-sans text-slate-300">{th.platform}</td>
                          <td className="py-2 px-2 text-right text-slate-400">
                            {formatServiceClock(th.arrivedAtMin)}
                          </td>
                          <td className="py-2 px-3 text-right text-rose-400">
                            {formatMin(th.triggerQuoteMin)}
                          </td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              )
            ) : filteredLedgerOrders.length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-500">
                No tickets matching filter at {formatServiceClock(currentTimeMin)}.
              </div>
            ) : (
              <table className="w-full text-left border-collapse text-xs">
                <thead className="sticky top-0 bg-[#0D1119] text-slate-400 border-b border-[#1F2735]">
                  <tr>
                    <th className="py-2 px-3 font-medium">Ticket</th>
                    <th className="py-2 px-2 font-medium">Channel</th>
                    <th className="py-2 px-2 font-medium text-right">Quote</th>
                    <th className="py-2 px-2 font-medium text-right">Actual</th>
                    <th className="py-2 px-3 font-medium text-right">Delta</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#1A2130] font-mono tabular-nums">
                  {filteredLedgerOrders.map((o) => {
                    const isSel = o.orderId === selectedOrder?.orderId;
                    const inFlight = o.completedAtMin > currentTimeMin;
                    return (
                      <tr
                        key={o.orderId}
                        onClick={() => onSelectOrder(o.orderId)}
                        className={`cursor-pointer transition-colors ${
                          isSel ? 'bg-[#1B2435]' : 'hover:bg-[#161C28]'
                        }`}
                      >
                        <td className="py-2 px-3">
                          <span className={isSel ? 'text-amber-300 font-semibold' : 'text-slate-200'}>
                            {o.orderId}
                          </span>
                        </td>
                        <td className="py-2 px-2 font-sans text-slate-400 truncate max-w-[100px]">
                          {o.platform}
                        </td>
                        <td className="py-2 px-2 text-right text-slate-300">
                          {formatMin(o.publishedQuoteMin)}
                        </td>
                        <td className="py-2 px-2 text-right text-slate-200">
                          {inFlight ? 'Cooking' : formatMin(o.actualDurationMin)}
                        </td>
                        <td
                          className={`py-2 px-3 text-right ${
                            inFlight
                              ? 'text-amber-400'
                              : o.isLateAtQuote
                                ? 'text-rose-400'
                                : 'text-emerald-400'
                          }`}
                        >
                          {inFlight ? 'Live' : formatSignedMin(o.quoteSignedErrorMin)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>
        </div>

        {/* "Why Was This Order Late?" Forensic Inspector (7 cols) */}
        <div className="xl:col-span-7 bg-[#111620] border border-[#1F2735] rounded-md p-4 space-y-4">
          {selectedOrder ? (
            <>
              {/* Header & Channel Outcome */}
              <div className="flex flex-wrap items-start justify-between gap-3 pb-3 border-b border-[#1F2735]">
                <div>
                  <div className="flex items-center gap-2 text-xs text-slate-400">
                    <span>Forensic Order Inspector</span>
                    <span aria-hidden="true">·</span>
                    <span>{selectedOrder.platform}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">
                      {formatServiceClock(selectedOrder.arrivedAtMin)} →{' '}
                      {formatServiceClock(selectedOrder.completedAtMin)}
                    </span>
                  </div>
                  <h3 className="text-base font-semibold text-slate-100 mt-1">
                    {selectedOrder.orderId} — {selectedOrder.attribution.primaryCause}
                  </h3>
                </div>

                <div className="text-right font-mono tabular-nums">
                  <div
                    className={`text-sm font-semibold ${
                      selectedOrder.isLateAtQuote ? 'text-rose-400' : 'text-emerald-400'
                    }`}
                  >
                    {selectedOrder.isLateAtQuote
                      ? selectedOrder.channel === 'dine_in'
                        ? `Late by ${formatMin(selectedOrder.courierWaitMin)}`
                        : `Courier waited ${formatMin(selectedOrder.courierWaitMin)}`
                      : selectedOrder.channel === 'dine_in'
                        ? `Ready ${formatMin(selectedOrder.coldHoldMin)} early`
                        : `Rack hold ${formatMin(selectedOrder.coldHoldMin)}`}
                  </div>
                  <div className="text-xs text-slate-400 mt-0.5">
                    Quoted {formatMin(selectedOrder.publishedQuoteMin)} · Actual{' '}
                    {formatMin(selectedOrder.actualDurationMin)}
                  </div>
                </div>
              </div>

              {/* Order Basket Summary */}
              <div className="text-xs text-slate-300 space-y-1">
                <div className="text-slate-400">Order Basket (Observable POS Payload)</div>
                <div className="flex flex-wrap gap-x-4 gap-y-1">
                  {selectedOrder.items.map((it, idx) => {
                    const meta = MENU_STATIC_MAP.get(it.itemId);
                    const modNames = it.modifiers
                      .map((m) => MOD_STATIC_MAP.get(m)?.name ?? m)
                      .join(', ');
                    return (
                      <span key={idx} className="text-slate-200">
                        <span className="font-mono text-amber-400">{it.quantity}×</span>{' '}
                        {meta?.name ?? it.itemId}
                        <span className="text-slate-500"> ({STATIONS[it.station].shortName})</span>
                        {modNames && <span className="text-cyan-300"> [{modNames}]</span>}
                      </span>
                    );
                  })}
                </div>
                {(selectedOrder.groundTruth.refireAddedMin > 0.4 ||
                  selectedOrder.groundTruth.unobservedNoteHoldMin > 0.4 ||
                  selectedOrder.groundTruth.kdsBumpDelayMin > 0.25 ||
                  selectedOrder.groundTruth.kdsWasPrematureBump) && (
                  <div className="pt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] font-mono tabular-nums border-t border-[#1F2735]">
                    {selectedOrder.groundTruth.refireAddedMin > 0.4 && (
                      <span className="text-rose-400">
                        ▲ Kitchen Refire / Redo: +{selectedOrder.groundTruth.refireAddedMin.toFixed(1)}m true cook delay
                      </span>
                    )}
                    {selectedOrder.groundTruth.unobservedNoteHoldMin > 0.4 && (
                      <span className="text-orange-300">
                        ▲ Unobserved Note / Coursing Hold: +{selectedOrder.groundTruth.unobservedNoteHoldMin.toFixed(1)}m
                      </span>
                    )}
                    {selectedOrder.groundTruth.kdsBumpDelayMin > 0.25 && (
                      <span className="text-amber-300">
                        ▲ Late KDS Bump:{' '}
                        {selectedOrder.groundTruth.kdsWasBatchBumped
                          ? 'Batch-cleared'
                          : 'Forgotten late bump'}{' '}
                        (+{selectedOrder.groundTruth.kdsBumpDelayMin.toFixed(1)}m → POS logged{' '}
                        {formatMin(selectedOrder.groundTruth.observedPosDurationMin)} vs.{' '}
                        {formatMin(selectedOrder.actualDurationMin)} actual)
                      </span>
                    )}
                    {selectedOrder.groundTruth.kdsWasPrematureBump && (
                      <span className="text-violet-300">
                        ▼ Premature KDS Gaming ({selectedOrder.groundTruth.kdsBumpDelayMin.toFixed(1)}m → POS logged{' '}
                        {formatMin(selectedOrder.groundTruth.observedPosDurationMin)} vs.{' '}
                        {formatMin(selectedOrder.actualDurationMin)} actual)
                      </span>
                    )}
                  </div>
                )}
              </div>

              {/* Station Bottleneck Waterfall + Error Attribution */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-1">
                {/* Station Waterfall */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-slate-300">Ground-Truth Station Waterfall</span>
                    <span className="font-mono text-slate-500">
                      Bottleneck: {STATIONS[selectedOrder.groundTruth.governingStation].shortName}
                    </span>
                  </div>
                  <div className="space-y-2 bg-[#0D1119] border border-[#1F2735] rounded p-3">
                    {STATION_ORDER.map((st) => {
                      const wait = selectedOrder.groundTruth.stationWaitMin[st];
                      const prep = selectedOrder.groundTruth.stationPrepMin[st];
                      const total = wait + prep;
                      const maxBar = Math.max(1, selectedOrder.actualDurationMin);
                      const isGov = st === selectedOrder.groundTruth.governingStation;

                      return (
                        <div key={st} className="space-y-1">
                          <div className="flex items-center justify-between text-[11px]">
                            <span className={isGov ? 'text-amber-300 font-medium' : 'text-slate-400'}>
                              {STATIONS[st].shortName}
                              {isGov ? ' (Max)' : ''}
                            </span>
                            <span className="font-mono tabular-nums text-slate-300">
                              {total > 0 ? `${wait.toFixed(1)}m Q + ${prep.toFixed(1)}m cook` : 'Idle'}
                            </span>
                          </div>
                          <div className="h-2 bg-[#161C28] rounded-sm overflow-hidden flex">
                            {wait > 0 && (
                              <div
                                style={{ width: `${(wait / maxBar) * 100}%` }}
                                className="bg-rose-500/75 h-full"
                                title={`Queue wait: ${wait.toFixed(1)}m`}
                              />
                            )}
                            {prep > 0 && (
                              <div
                                style={{ width: `${(prep / maxBar) * 100}%` }}
                                className={isGov ? 'bg-amber-400 h-full' : 'bg-slate-500 h-full'}
                                title={`Active prep: ${prep.toFixed(1)}m`}
                              />
                            )}
                          </div>
                        </div>
                      );
                    })}

                    {/* Pass / Expediting Handoff */}
                    <div className="pt-1 border-t border-[#1F2735] flex items-center justify-between text-[11px] font-mono tabular-nums text-slate-400">
                      <span>Assembly / Bag Seal Pass</span>
                      <span className="text-slate-200">
                        +{selectedOrder.groundTruth.passHandoffMin.toFixed(1)}m
                      </span>
                    </div>
                  </div>
                </div>

                {/* Error Attribution Decomposition */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-slate-300">Error Attribution (Actual − P50)</span>
                    <span className="font-mono tabular-nums text-slate-200">
                      {formatSignedMin(selectedOrder.attribution.totalResidualMin)}
                    </span>
                  </div>
                  <div className="bg-[#0D1119] border border-[#1F2735] rounded p-3 space-y-2">
                    {[
                      {
                        label: 'Staffing / Speed Shift',
                        val: selectedOrder.attribution.staffingShiftErrorMin,
                        color: 'bg-cyan-400',
                      },
                      {
                        label: 'Arrival Burst / Queue',
                        val: selectedOrder.attribution.queueBurstErrorMin,
                        color: 'bg-rose-400',
                      },
                      {
                        label: 'Item & Modifier Uncertainty',
                        val: selectedOrder.attribution.itemModUncertaintyMin,
                        color: 'bg-amber-400',
                      },
                      {
                        label: 'Irreducible Cook Variance',
                        val: selectedOrder.attribution.irreducibleNoiseMin,
                        color: 'bg-violet-400',
                      },
                    ].map((row) => {
                      const pct = Math.min(100, (Math.abs(row.val) / 10) * 100);
                      return (
                        <div key={row.label} className="space-y-0.5">
                          <div className="flex items-center justify-between text-[11px]">
                            <span className="text-slate-400">{row.label}</span>
                            <span className="font-mono tabular-nums text-slate-200">
                              {formatSignedMin(row.val)}
                            </span>
                          </div>
                          <div className="h-1.5 bg-[#161C28] rounded-sm overflow-hidden">
                            <div style={{ width: `${pct}%` }} className={`${row.color} h-full`} />
                          </div>
                        </div>
                      );
                    })}
                    <p className="pt-1.5 text-[11px] leading-relaxed text-slate-400 border-t border-[#1F2735]">
                      {selectedOrder.attribution.narrative}
                    </p>
                  </div>
                </div>
              </div>

              {/* 6-Model Per-Order Comparison Strip */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-slate-300">
                    6-Model Per-Order Forecast Comparison
                  </span>
                  <span className="text-[11px] text-slate-500">
                    True s_t {Math.round(selectedOrder.groundTruth.trueSpeedAtArrival * 100)}% · Inferred ŝ_t{' '}
                    {Math.round(
                      (selectedOrder.forecasts.bayesian_queue.diagnostics?.inferredSpeed ?? 1) * 100,
                    )}
                    %
                  </span>
                </div>
                <div className="overflow-x-auto bg-[#0D1119] border border-[#1F2735] rounded">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead className="text-slate-400 border-b border-[#1F2735]">
                      <tr>
                        <th className="py-1.5 px-3 font-medium">Methodology</th>
                        <th className="py-1.5 px-2 font-medium">Information Tier</th>
                        <th className="py-1.5 px-2 font-medium text-right">P50</th>
                        <th className="py-1.5 px-2 font-medium text-right">P80</th>
                        <th className="py-1.5 px-3 font-medium text-right">Error (Act−P50)</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#1A2130] font-mono tabular-nums">
                      {MODEL_ORDER.map((mId) => {
                        const meta = MODEL_METADATA[mId];
                        const fc = selectedOrder.forecasts[mId];
                        const err = selectedOrder.actualDurationMin - fc.p50;
                        const highlight = mId === 'bayesian_queue';
                        return (
                          <tr key={mId} className={highlight ? 'bg-amber-500/10' : ''}>
                            <td className="py-1.5 px-3 font-sans">
                              <span
                                className={highlight ? 'text-amber-300 font-medium' : 'text-slate-200'}
                              >
                                {meta.shortName}
                              </span>
                            </td>
                            <td className="py-1.5 px-2 font-sans text-slate-500 text-[11px]">
                              {meta.tierLabel}
                            </td>
                            <td className="py-1.5 px-2 text-right text-slate-200">
                              {formatMin(fc.p50)}
                            </td>
                            <td className="py-1.5 px-2 text-right text-slate-400">
                              {formatMin(fc.p80)}
                            </td>
                            <td
                              className={`py-1.5 px-3 text-right ${
                                Math.abs(err) <= 2.0
                                  ? 'text-emerald-400'
                                  : err > 0
                                    ? 'text-rose-400'
                                    : 'text-slate-300'
                              }`}
                            >
                              {formatSignedMin(err)}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            </>
          ) : (
            <div className="p-8 text-center text-xs text-slate-500">
              Select any ticket from the readiness tape or ticket stream to inspect its forensic breakdown.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
