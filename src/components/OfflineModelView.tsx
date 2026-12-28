import { ArrowRight, Download } from 'lucide-react';
import { useMemo, useState } from 'react';
import type {
  MenuProfileId,
  OfflineHistoryDays,
  OfflineModelReport,
  OfflineParameterPosterior,
  OfflineResidualPoint,
  SimulationBundle,
  SimulationConfig,
} from '../engine/types';
import { formatMin, formatPct, triggerFileDownload } from '../utils/format';
import { ScalingSweepPanel } from './ScalingSweepPanel';

interface OfflineModelViewProps {
  config: SimulationConfig;
  report: OfflineModelReport;
  coldBundle: SimulationBundle;
  warmBundle: SimulationBundle;
  useOfflinePriors: boolean;
  onChangeHistoryDays: (days: OfflineHistoryDays) => void;
  onChangeMenuProfile: (profile: MenuProfileId) => void;
  onToggleAdversarialRealism: (enabled: boolean) => void;
  onToggleUseOfflinePriors: (enabled: boolean) => void;
  onSelectConfigPoint: (
    menuProfile: MenuProfileId,
    historyDays: 0 | OfflineHistoryDays,
  ) => void;
  onNavigateTab: (tab: 'live_dispatch' | 'benchmarks' | 'production') => void;
}

const HISTORY_DAY_OPTIONS: { days: OfflineHistoryDays; label: string }[] = [
  { days: 3, label: '3 Days' },
  { days: 7, label: '7 Days' },
  { days: 14, label: '14 Days' },
  { days: 30, label: '30 Days' },
];

const QUICK_INSPECT_COMPACT = [
  { id: 'smash_burger', label: 'Smash Burger' },
  { id: 'salmon_plate', label: 'King Salmon (Rare)' },
  { id: 'well_done', label: 'Well Done (+Mod)' },
  { id: 'no_garnish', label: 'No Onion (0m)' },
  { id: 'beta_grill', label: 'Grill β' },
  { id: 'beta_cold', label: 'Cold β' },
];

const QUICK_INSPECT_LONGTAIL = [
  { id: 'tomahawk_special', label: 'Dry-Aged Ribeye (Rare)' },
  { id: 'duck_confit_flat', label: 'Duck Confit Pie (Rare)' },
  { id: 'matcha_panna_cotta', label: 'Matcha Panna (Rare)' },
  { id: 'smash_burger', label: 'Smash Burger (Core)' },
  { id: 'beta_grill', label: 'Grill β' },
  { id: 'beta_cold', label: 'Cold β' },
];

const PYMC_REFERENCE_SPEC = `import pymc as pm
import pytensor.tensor as pt

with pm.Model() as readywindow_offline:
    # 1. Hierarchical station category & item cook-time priors
    mu_cat   = pm.Normal("mu_cat", mu=6.8, sigma=3.0, shape=N_CATS)
    tau_cat  = pm.HalfNormal("tau_cat", sigma=2.5, shape=N_CATS)
    mu_item  = pm.Normal("mu_item", mu=mu_cat[item_cat_idx],
                         sigma=tau_cat[item_cat_idx], shape=N_ITEMS)

    # 2. Zero-centered shrinkage priors for prep modifiers
    delta_mod = pm.Normal("delta_mod", mu=0.0, sigma=2.5, shape=N_MODS)

    # 3. Per-station within-station batching overhead (Grill / Fryer / Cold)
    beta_st  = pm.TruncatedNormal("beta_st", mu=0.45, sigma=0.22,
                                  lower=0.05, upper=0.98, shape=N_STATIONS)

    # 4. Forward parallel-station batching likelihood (governing station s)
    d_max    = mu_item[dom_item] + pm.math.dot(dom_mod_X, delta_mod)
    d_extra  = pm.math.dot(extra_item_X, mu_item) + pm.math.dot(extra_mod_X, delta_mod)
    mu_cook  = d_max + beta_st[gov_station] * d_extra

    # 5. Heavy-tailed Student-t (nu=4) absorbs refires & forgotten KDS bumps
    cv_cook  = pm.HalfNormal("cv_cook", sigma=0.30)
    sigma_k  = pt.sqrt((cv_cook * mu_cook)**2 + q_err_var)
    y_obs    = pm.StudentT("y_obs", nu=4, mu=mu_cook, sigma=sigma_k,
                           observed=pos_active_cook_min)

    idata = pm.sample(1500, tune=1000, target_accept=0.92)`;

function normalPdf(x: number, mean: number, sd: number): number {
  const s = Math.max(1e-4, sd);
  const z = (x - mean) / s;
  return Math.exp(-0.5 * z * z) / (s * Math.sqrt(2 * Math.PI));
}

function fmtParamVal(val: number, unit: 'min' | 'ratio'): string {
  return unit === 'ratio' ? `${Math.round(val * 100)}%` : `${val.toFixed(2)}m`;
}

function fmtParamErr(val: number, unit: 'min' | 'ratio'): string {
  return unit === 'ratio' ? `${(val * 100).toFixed(1)}pp` : `${val.toFixed(2)}m`;
}

export function OfflineModelView({
  config,
  report,
  coldBundle,
  warmBundle,
  useOfflinePriors,
  onChangeHistoryDays,
  onChangeMenuProfile,
  onToggleAdversarialRealism,
  onToggleUseOfflinePriors,
  onSelectConfigPoint,
  onNavigateTab,
}: OfflineModelViewProps) {
  const [subView, setSubView] = useState<'single_fit' | 'scaling_sweep'>('single_fit');
  const [tableFilter, setTableFilter] = useState<'all' | 'item' | 'longtail' | 'modifier' | 'batching'>('all');
  const [selectedParamId, setSelectedParamId] = useState<string>('salmon_plate');
  const [hoveredResid, setHoveredResid] = useState<OfflineResidualPoint | null>(null);
  const [showPymcSpec, setShowPymcSpec] = useState<boolean>(false);

  const isLongTail = report.menuProfile === 'longtail_54';
  const quickInspectList = isLongTail ? QUICK_INSPECT_LONGTAIL : QUICK_INSPECT_COMPACT;
  const totalParamCount = report.parameters.length;
  const itemCount = useMemo(
    () => report.parameters.filter((p) => p.kind === 'item').length,
    [report.parameters],
  );

  const selectedParam: OfflineParameterPosterior = useMemo(() => {
    return (
      report.parameters.find((p) => p.id === selectedParamId) ??
      report.parameters[0]
    );
  }, [report.parameters, selectedParamId]);

  const filteredParameters = useMemo(() => {
    if (tableFilter === 'all') return report.parameters;
    if (tableFilter === 'longtail') {
      return report.parameters.filter(
        (p) => p.kind === 'item' && (p.observations <= 12 || p.rawEmpiricalMean === null),
      );
    }
    return report.parameters.filter((p) => p.kind === tableFilter);
  }, [report.parameters, tableFilter]);

  // First-40-orders MAE comparison (where offline warm-start priors shine most dramatically)
  const first40Comparison = useMemo(() => {
    const calcFirstN = (b: SimulationBundle, n: number) => {
      const slice = b.orders.slice(0, Math.min(n, b.orders.length));
      if (slice.length === 0) return 0;
      return (
        slice.reduce(
          (acc, o) => acc + Math.abs(o.actualDurationMin - o.forecasts.bayesian_queue.p50),
          0,
        ) / slice.length
      );
    };
    return {
      coldFirst40: calcFirstN(coldBundle, 40),
      warmFirst40: calcFirstN(warmBundle, 40),
    };
  }, [coldBundle, warmBundle]);

  // Density curve SVG geometry for selectedParam
  const densW = 460;
  const densH = 210;
  const dPadL = 36;
  const dPadR = 16;
  const dPadT = 18;
  const dPadB = 30;
  const dInnerW = densW - dPadL - dPadR;
  const dInnerH = densH - dPadT - dPadB;

  const densityPlot = useMemo(() => {
    const p = selectedParam;
    const isRatio = p.unit === 'ratio';
    const xMin = isRatio
      ? 0.0
      : p.kind === 'modifier'
        ? Math.min(-2.5, p.ciLow - 1.2)
        : Math.max(0, Math.min(p.priorMean - 5.5, p.ciLow - 2.0, p.trueValue - 2.0));
    const xMax = isRatio
      ? 1.05
      : p.kind === 'modifier'
        ? Math.max(6.5, p.ciHigh + 1.5, p.trueValue + 1.5)
        : Math.max(15.5, p.ciHigh + 2.2, p.trueValue + 2.2);

    const steps = 90;
    const xs: number[] = [];
    const priorY: number[] = [];
    const postY: number[] = [];
    let maxY = 0.01;

    for (let i = 0; i <= steps; i++) {
      const x = xMin + (i / steps) * (xMax - xMin);
      const yPr = normalPdf(x, p.priorMean, p.priorSd);
      const yPo = normalPdf(x, p.posteriorMean, p.posteriorSd);
      xs.push(x);
      priorY.push(yPr);
      postY.push(yPo);
      if (yPo > maxY) maxY = yPo;
      if (yPr > maxY) maxY = yPr;
    }

    const xScale = (x: number) => dPadL + ((x - xMin) / Math.max(0.01, xMax - xMin)) * dInnerW;
    const yScale = (y: number) => dPadT + dInnerH - (y / (maxY * 1.12)) * dInnerH;

    const priorPath = xs
      .map((x, i) => `${i === 0 ? 'M' : 'L'} ${xScale(x).toFixed(1)} ${yScale(priorY[i]).toFixed(1)}`)
      .join(' ');
    const postPath = xs
      .map((x, i) => `${i === 0 ? 'M' : 'L'} ${xScale(x).toFixed(1)} ${yScale(postY[i]).toFixed(1)}`)
      .join(' ');

    // Shaded 90% CI region under posterior curve
    const ciPts: string[] = [];
    for (let i = 0; i <= steps; i++) {
      if (xs[i] >= p.ciLow && xs[i] <= p.ciHigh) {
        ciPts.push(`${xScale(xs[i]).toFixed(1)} ${yScale(postY[i]).toFixed(1)}`);
      }
    }
    const ciArea =
      ciPts.length > 1
        ? `M ${xScale(p.ciLow).toFixed(1)} ${(dPadT + dInnerH).toFixed(1)} L ${ciPts.join(' L ')} L ${xScale(p.ciHigh).toFixed(1)} ${(dPadT + dInnerH).toFixed(1)} Z`
        : '';

    const ticks = Array.from({ length: 5 }, (_, i) => xMin + (i / 4) * (xMax - xMin));

    return { xMin, xMax, xScale, yScale, priorPath, postPath, ciArea, ticks };
  }, [selectedParam]);

  // Residual scatter SVG geometry
  const scW = 460;
  const scH = 210;
  const sPadL = 42;
  const sPadR = 16;
  const sPadT = 16;
  const sPadB = 30;
  const sInnerW = scW - sPadL - sPadR;
  const sInnerH = scH - sPadT - sPadB;

  const scatterMax = useMemo(() => {
    let m = 22;
    for (const r of report.residuals) {
      if (r.predictedActiveMin > m) m = r.predictedActiveMin;
      if (r.observedPosActiveMin > m) m = r.observedPosActiveMin;
    }
    return Math.ceil(Math.min(40, m + 2) / 5) * 5;
  }, [report.residuals]);

  const xSc = (v: number) => sPadL + (Math.min(scatterMax, Math.max(0, v)) / scatterMax) * sInnerW;
  const ySc = (v: number) =>
    sPadT + sInnerH - (Math.min(scatterMax, Math.max(0, v)) / scatterMax) * sInnerH;

  const handleExportPriors = () => {
    const json = JSON.stringify(
      {
        schema: 'readywindow.offline_priors.v1',
        generatedFromSeed: report.seed,
        menuProfile: report.menuProfile,
        historyDays: report.historyDays,
        adversarialRealism: report.adversarialRealism,
        noiseProfile: {
          cookNoiseMultiplier: report.cookNoiseMultiplier,
          refireRate: report.refireRate,
          kdsBumpNoiseRate: report.kdsBumpNoiseRate,
          prematureBumpRate: report.prematureBumpRate,
        },
        metrics: report.metrics,
        priorBundle: report.priorBundle,
        parameters: report.parameters,
      },
      null,
      2,
    );
    triggerFileDownload(
      `readywindow_offline_priors_${report.menuProfile}_${report.historyDays}d_seed${report.seed}.json`,
      json,
      'application/json',
    );
  };

  const m = report.metrics;

  return (
    <div className="space-y-4">
      {/* Phase 1 Header, Lookback Horizon Controls & Warm-Start Bridge */}
      <div className="bg-[#111620] border border-[#1F2735] rounded-md p-4 flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1 max-w-2xl">
          <div className="flex flex-wrap items-center gap-2 text-xs font-mono text-amber-400">
            <span>Phase 1 · Offline Joint Bayesian Modeling</span>
            <span aria-hidden="true" className="text-slate-600">·</span>
            <span className="text-slate-400">
              {m.trainTickets} train / {m.holdoutTickets} forward holdout ({m.temporalHoldoutDays}d) · Observable POS replay · {totalParamCount}×{totalParamCount} Laplace ({m.fitTimeMs.toFixed(0)}ms)
            </span>
          </div>
          <h1 className="text-base font-semibold text-slate-100">
            Historical POS Batch Fit &amp; Posterior Prior Diagnostics
          </h1>
          <p className="text-xs text-slate-400 leading-relaxed">
            Fits all {itemCount} menu items ({report.adversarialRealism ? '4 messy diner POS groups, ~15% misrouted stations' : isLongTail ? '9 POS subcategories, Zipf long-tail' : '3 station categories'}), 6 modifiers, and 3 station batching factors (β_s) using only observable POS timestamps—evaluated on strict forward-day holdouts with two-sided Student-t (ν=4) outlier protection.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {/* Menu Complexity Selector (14 Core vs 54 Long-Tail) */}
          <div className="flex items-center gap-1 bg-[#0D1119] p-1 rounded border border-[#1F2735]">
            {(
              [
                { id: 'compact_14', label: '14 SKUs' },
                { id: 'longtail_54', label: '54 Long-Tail' },
              ] as { id: MenuProfileId; label: string }[]
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => onChangeMenuProfile(opt.id)}
                className={`px-2.5 py-1 text-xs font-mono rounded transition-colors whitespace-nowrap shrink-0 ${
                  report.menuProfile === opt.id
                    ? 'bg-[#1D2636] text-amber-300 font-medium'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {/* Adversarial Realism Toggle */}
          <button
            type="button"
            role="switch"
            aria-checked={report.adversarialRealism}
            onClick={() => onToggleAdversarialRealism(!report.adversarialRealism)}
            className={`px-2.5 py-1.5 text-xs font-mono rounded border transition-colors whitespace-nowrap shrink-0 ${
              report.adversarialRealism
                ? 'bg-rose-500/15 border-rose-500/60 text-rose-300 font-medium'
                : 'bg-[#0D1119] border-[#1F2735] text-slate-400 hover:text-slate-200'
            }`}
          >
            {report.adversarialRealism ? '● Adversarial POS' : 'Clean Spec'}
          </button>

          {/* Historical Lookback Selector */}
          <div className="flex items-center gap-1 bg-[#0D1119] p-1 rounded border border-[#1F2735]">
            {HISTORY_DAY_OPTIONS.map((opt) => (
              <button
                key={opt.days}
                type="button"
                onClick={() => onChangeHistoryDays(opt.days)}
                className={`px-2.5 py-1 text-xs font-mono rounded transition-colors whitespace-nowrap shrink-0 ${
                  report.historyDays === opt.days
                    ? 'bg-[#1D2636] text-amber-300 font-medium'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {/* Warm-Start Bridge Switch */}
          <button
            type="button"
            role="switch"
            aria-checked={useOfflinePriors}
            onClick={() => onToggleUseOfflinePriors(!useOfflinePriors)}
            className={`px-3 py-1.5 text-xs font-medium rounded border transition-colors whitespace-nowrap shrink-0 ${
              useOfflinePriors
                ? 'bg-emerald-500/15 border-emerald-500/60 text-emerald-300'
                : 'bg-[#0D1119] border-[#1F2735] text-slate-300 hover:border-amber-500/60'
            }`}
          >
            {useOfflinePriors ? '● Live Shift: Warm-Start Active' : 'Load Priors into Live Shift'}
          </button>

          <button
            type="button"
            onClick={handleExportPriors}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded border border-[#1F2735] bg-[#0D1119] text-slate-300 hover:text-slate-100 hover:border-slate-600 transition-colors whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5" />
            Priors JSON
          </button>
        </div>

        {/* Sub-view Switcher: Single-Fit Diagnostics vs. Multi-Horizon & Menu-Size Scaling Comparison */}
        <div className="w-full pt-3 mt-1 border-t border-[#1F2735] flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1 bg-[#0D1119] p-1 rounded border border-[#1F2735]">
            {(
              [
                { id: 'single_fit', label: 'Single-Fit Diagnostics' },
                { id: 'scaling_sweep', label: 'Time × Menu Scaling (3d–30d · 14 vs. 54 SKUs)' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setSubView(tab.id)}
                className={`px-3 py-1 text-xs rounded transition-colors whitespace-nowrap shrink-0 ${
                  subView === tab.id
                    ? 'bg-[#1D2636] text-amber-300 font-medium'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
          <span className="text-[11px] font-mono text-slate-500">
            {subView === 'single_fit'
              ? `Inspecting ${itemCount} SKUs · ${report.historyDays}d lookback`
              : 'Comparing 0d Cold + 3d / 7d / 14d / 30d across 14 and 54 SKUs'}
          </span>
        </div>
      </div>

      {subView === 'scaling_sweep' ? (
        <ScalingSweepPanel
          config={config}
          activeMenuProfile={report.menuProfile}
          activeHistoryDays={report.historyDays}
          useOfflinePriors={useOfflinePriors}
          onSelectConfigPoint={(menuProfile, historyDays) => {
            onSelectConfigPoint(menuProfile, historyDays);
          }}
        />
      ) : (
        <>

      {/* 4-Column Offline Fit Quality KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
        <div className="bg-[#111620] border border-[#1F2735] rounded-md px-4 py-3">
          <div className="text-xs text-slate-400">Item Posterior Recovery ({itemCount} SKUs)</div>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="text-2xl font-mono font-semibold tabular-nums text-emerald-400">
              {m.itemMaeMin.toFixed(2)}m
            </span>
            <span className="text-xs font-mono text-slate-400">MAE</span>
          </div>
          <div className="mt-1 text-xs font-mono tabular-nums text-slate-400">
            RMSE {m.itemRmseMin.toFixed(2)}m · 90% CI covers {formatPct(m.ci90CoveragePct, 0)} of {totalParamCount} params
          </div>
        </div>

        <div className="bg-[#111620] border border-[#1F2735] rounded-md px-4 py-3">
          <div className="text-xs text-slate-400">Modifiers (6) &amp; Station Batching (β_s)</div>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="text-2xl font-mono font-semibold tabular-nums text-amber-300">
              {m.modifierMaeMin.toFixed(2)}m
            </span>
            <span className="text-xs font-mono text-slate-400">
              · β_s {m.batchBetaMaePp.toFixed(1)}pp MAE
            </span>
          </div>
          <div className="mt-1 text-xs font-mono tabular-nums text-slate-400">
            G {Math.round(report.priorBundle.batchBeta.grill.mean * 100)}% · F{' '}
            {Math.round(report.priorBundle.batchBeta.fryer.mean * 100)}% · C{' '}
            {Math.round(report.priorBundle.batchBeta.cold.mean * 100)}% (Truth 30/42/72%)
          </div>
        </div>

        <div className="bg-[#111620] border border-[#1F2735] rounded-md px-4 py-3">
          {m.longTailItemCount > 0 ? (
            <>
              <div className="text-xs text-slate-400">
                Long-Tail Shrinkage ({m.longTailItemCount} Rare SKUs)
              </div>
              <div className="mt-1 flex items-baseline gap-2">
                <span className="text-2xl font-mono font-semibold tabular-nums text-slate-100">
                  {m.longTailBayesMaeMin.toFixed(2)}m
                </span>
                <span className="text-xs font-mono text-emerald-400">
                  vs. {m.longTailRawMaeMin.toFixed(2)}m raw
                </span>
              </div>
              <div className="mt-1 text-xs font-mono tabular-nums text-slate-400">
                Holdout {m.holdoutCleanMaeMin.toFixed(2)}m vs {m.holdoutRawUnpooledMaeMin.toFixed(2)}m · {m.missingRawItemsCount} zero-solo SKUs
              </div>
            </>
          ) : (
            <>
              <div className="text-xs text-slate-400">Out-of-Sample Holdout Active MAE</div>
              <div className="mt-1 flex items-baseline gap-2">
                <span className="text-2xl font-mono font-semibold tabular-nums text-slate-100">
                  {m.holdoutCleanMaeMin.toFixed(2)}m
                </span>
                <span className="text-xs font-mono text-emerald-400">
                  vs. {m.holdoutRawUnpooledMaeMin.toFixed(2)}m raw
                </span>
              </div>
              <div className="mt-1 text-xs font-mono tabular-nums text-slate-400">
                Inferred cook CV {(m.inferredCv * 100).toFixed(0)}% (true avg {(m.trueAvgCv * 100).toFixed(0)}%)
              </div>
            </>
          )}
        </div>

        <div className="bg-[#111620] border border-[#1F2735] rounded-md px-4 py-3">
          <div className="text-xs text-slate-400">Two-Sided Student-t (ν=4) Guard</div>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="text-2xl font-mono font-semibold tabular-nums text-cyan-300">
              {formatPct(m.outlierRecallPct, 0)}
            </span>
            <span className="text-xs font-mono text-slate-400">anomaly recall</span>
          </div>
          <div className="mt-1 text-xs font-mono tabular-nums text-slate-400">
            {m.flaggedDownweightedInTrain} flagged / {m.trueAnomaliesInTrain} anomalies ({m.prematureBumpsInTrain} early KDS)
          </div>
        </div>
      </div>

      {/* Interactive Plots Row: Prior→Posterior Density Explorer + Residual Outlier Scatter */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
        {/* Left: Prior vs. Posterior Density Plot (6 cols) */}
        <div className="xl:col-span-6 bg-[#111620] border border-[#1F2735] rounded-md p-4 space-y-3">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-slate-100">
                Prior → Offline Posterior Density: {selectedParam.name}
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                Click any parameter below to inspect uncertainty contraction vs. hidden ground truth.
              </p>
            </div>
            <div className="text-xs font-mono tabular-nums text-slate-400">
              SD {fmtParamVal(selectedParam.priorSd, selectedParam.unit)} →{' '}
              <span className="text-amber-300">
                {fmtParamVal(selectedParam.posteriorSd, selectedParam.unit)}
              </span>{' '}
              ({(selectedParam.priorSd / Math.max(0.01, selectedParam.posteriorSd)).toFixed(1)}× tighter)
            </div>
          </div>

          {/* Quick-pick selector strip */}
          <div className="flex flex-wrap items-center gap-1.5">
            {quickInspectList.map((q) => {
              const active = selectedParam.id === q.id;
              return (
                <button
                  key={q.id}
                  type="button"
                  onClick={() => setSelectedParamId(q.id)}
                  className={`px-2.5 py-1 text-[11px] font-mono rounded border transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-[#1D2636] border-amber-500/70 text-amber-300'
                      : 'bg-[#0D1119] border-[#1F2735] text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {q.label}
                </button>
              );
            })}
          </div>

          <div className="bg-[#0D1119] border border-[#1F2735] rounded overflow-hidden">
            <svg viewBox={`0 0 ${densW} ${densH}`} className="w-full h-auto block select-none">
              {/* Baseline */}
              <line
                x1={dPadL}
                y1={dPadT + dInnerH}
                x2={densW - dPadR}
                y2={dPadT + dInnerH}
                stroke="#253042"
                strokeWidth={1}
              />

              {/* 90% CI shaded region */}
              {densityPlot.ciArea && (
                <path d={densityPlot.ciArea} fill="#F59E0B" fillOpacity={0.2} />
              )}

              {/* Prior density curve (dashed slate) */}
              <path
                d={densityPlot.priorPath}
                fill="none"
                stroke="#64748B"
                strokeWidth={1.4}
                strokeDasharray="4 3"
              />

              {/* Posterior density curve (amber) */}
              <path d={densityPlot.postPath} fill="none" stroke="#F59E0B" strokeWidth={2.2} />

              {/* Raw unpooled empirical mean marker (violet) if item has solo obs */}
              {selectedParam.rawEmpiricalMean !== null && (
                <g>
                  <line
                    x1={densityPlot.xScale(selectedParam.rawEmpiricalMean)}
                    y1={dPadT + 14}
                    x2={densityPlot.xScale(selectedParam.rawEmpiricalMean)}
                    y2={dPadT + dInnerH}
                    stroke="#A78BFA"
                    strokeWidth={1.4}
                    strokeDasharray="2 2"
                  />
                </g>
              )}

              {/* Hidden ground truth vertical line (cyan) */}
              <line
                x1={densityPlot.xScale(selectedParam.trueValue)}
                y1={dPadT}
                x2={densityPlot.xScale(selectedParam.trueValue)}
                y2={dPadT + dInnerH}
                stroke="#06B6D4"
                strokeWidth={2}
              />

              {/* Posterior mean vertical tick */}
              <line
                x1={densityPlot.xScale(selectedParam.posteriorMean)}
                y1={dPadT + 8}
                x2={densityPlot.xScale(selectedParam.posteriorMean)}
                y2={dPadT + dInnerH}
                stroke="#F59E0B"
                strokeWidth={1.2}
                strokeDasharray="3 2"
              />

              {/* X-axis ticks */}
              {densityPlot.ticks.map((tk, i) => (
                <text
                  key={i}
                  x={densityPlot.xScale(tk)}
                  y={densH - 9}
                  textAnchor="middle"
                  className="fill-slate-500 text-[10px] font-mono"
                >
                  {selectedParam.unit === 'ratio' ? `${Math.round(tk * 100)}%` : `${tk.toFixed(1)}m`}
                </text>
              ))}
            </svg>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono tabular-nums text-slate-400">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
              <span className="text-slate-400">-- Prior {fmtParamVal(selectedParam.priorMean, selectedParam.unit)}</span>
              <span className="text-amber-300">
                — Post {fmtParamVal(selectedParam.posteriorMean, selectedParam.unit)} [{fmtParamVal(selectedParam.ciLow, selectedParam.unit)},{' '}
                {fmtParamVal(selectedParam.ciHigh, selectedParam.unit)}]
              </span>
              <span className="text-cyan-300">
                | Truth {fmtParamVal(selectedParam.trueValue, selectedParam.unit)}
              </span>
              {selectedParam.rawEmpiricalMean !== null && (
                <span className="text-violet-300">
                  : Raw {fmtParamVal(selectedParam.rawEmpiricalMean, selectedParam.unit)}
                </span>
              )}
            </div>
            <span className={selectedParam.insideCi90 ? 'text-emerald-400' : 'text-rose-400'}>
              {selectedParam.insideCi90 ? 'Truth inside 90% CI' : 'Outside 90% CI'}
            </span>
          </div>
        </div>

        {/* Right: Holdout Predicted vs. Observed POS Residual & Outlier Scatter (6 cols) */}
        <div className="xl:col-span-6 bg-[#111620] border border-[#1F2735] rounded-md p-4 space-y-3">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-slate-100">
                Forward Holdout Predicted vs. Observed POS Cook Time
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                Two-sided Student-t (ν=4) guards against both late KDS/refires (above diagonal) and premature KDS gaming (below diagonal).
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2.5 text-[11px] font-mono">
              <span className="text-emerald-400">● Clean</span>
              <span className="text-amber-400">○ Late KDS</span>
              <span className="text-violet-300">○ Early KDS</span>
              <span className="text-rose-400">● Refire</span>
            </div>
          </div>

          <div className="relative bg-[#0D1119] border border-[#1F2735] rounded overflow-hidden">
            {hoveredResid && (
              <div className="pointer-events-none absolute top-2 right-3 z-10 bg-[#111620]/95 border border-[#334155] rounded px-2.5 py-1.5 text-[11px] font-mono tabular-nums space-y-0.5">
                <div className="text-slate-200 font-semibold">
                  {hoveredResid.orderId} · {hoveredResid.governingStation}
                </div>
                <div className="text-slate-400">
                  Pred {hoveredResid.predictedActiveMin.toFixed(1)}m · POS{' '}
                  {hoveredResid.observedPosActiveMin.toFixed(1)}m · True{' '}
                  {hoveredResid.trueActiveMin.toFixed(1)}m
                </div>
                <div
                  className={
                    hoveredResid.studentTWeight < 0.65 ? 'text-amber-300' : 'text-emerald-400'
                  }
                >
                  Student-t weight w = {hoveredResid.studentTWeight.toFixed(2)} ({hoveredResid.anomalyKind})
                </div>
              </div>
            )}

            <svg
              viewBox={`0 0 ${scW} ${scH}`}
              className="w-full h-auto block select-none"
              onMouseLeave={() => setHoveredResid(null)}
            >
              {[0, 0.25, 0.5, 0.75, 1].map((f) => {
                const v = f * scatterMax;
                return (
                  <g key={f}>
                    <line
                      x1={sPadL}
                      y1={ySc(v)}
                      x2={scW - sPadR}
                      y2={ySc(v)}
                      stroke="#1B2230"
                      strokeWidth={1}
                    />
                    <text
                      x={sPadL - 6}
                      y={ySc(v) + 3.5}
                      textAnchor="end"
                      className="fill-slate-500 text-[10px] font-mono"
                    >
                      {v.toFixed(0)}m
                    </text>
                    <text
                      x={xSc(v)}
                      y={scH - 9}
                      textAnchor="middle"
                      className="fill-slate-500 text-[10px] font-mono"
                    >
                      {v.toFixed(0)}m
                    </text>
                  </g>
                );
              })}

              {/* Ideal y = x diagonal */}
              <line
                x1={xSc(0)}
                y1={ySc(0)}
                x2={xSc(scatterMax)}
                y2={ySc(scatterMax)}
                stroke="#475569"
                strokeDasharray="4 3"
                strokeWidth={1.2}
              />

              {/* Residual dots */}
              {report.residuals.map((r) => {
                const cx = xSc(r.predictedActiveMin);
                const cy = ySc(r.observedPosActiveMin);
                const isLateKds = r.anomalyKind === 'kds_late';
                const isEarlyKds = r.anomalyKind === 'kds_premature';
                const isRefire = r.anomalyKind === 'refire';
                const isDown = r.studentTWeight < 0.65;
                const isHollow = isLateKds || isEarlyKds;
                return (
                  <circle
                    key={r.orderId}
                    cx={cx}
                    cy={cy}
                    r={isRefire || isHollow ? 3.5 : 2.5}
                    fill={isHollow ? '#0D1119' : isRefire ? '#F43F5E' : '#10B981'}
                    stroke={
                      isLateKds
                        ? '#F59E0B'
                        : isEarlyKds
                          ? '#A78BFA'
                          : isRefire
                            ? '#FDA4AF'
                            : '#10B981'
                    }
                    strokeWidth={isHollow ? 1.5 : isDown ? 1.1 : 0.6}
                    fillOpacity={isHollow ? 1 : 0.8}
                    className="cursor-pointer"
                    onMouseEnter={() => setHoveredResid(r)}
                  />
                );
              })}
            </svg>
          </div>

          <div className="flex items-center justify-between text-[11px] font-mono text-slate-400">
            <span>X: Joint Model Predicted Active Cook (min)</span>
            <span>Y: Noisy POS Observed Active (min)</span>
          </div>
        </div>
      </div>

      {/* Full Joint Posterior Forest Plot & Measurement Table */}
      <div className="bg-[#111620] border border-[#1F2735] rounded-md overflow-hidden">
        <div className="px-4 py-3 border-b border-[#1F2735] flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold text-slate-100">
              Joint Offline Posterior Estimates &amp; Shrinkage Table ({totalParamCount} Parameters)
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Click any row to plot its Prior → Posterior density above · Violet tick shows raw unpooled solo-item mean vs. hierarchical posterior (amber) and truth (cyan).
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-1 bg-[#0D1119] p-1 rounded border border-[#1F2735]">
            {(
              [
                { id: 'all', label: `All (${totalParamCount})` },
                { id: 'item', label: `Items (${itemCount})` },
                { id: 'longtail', label: `Rare Long-Tail (${m.longTailItemCount})` },
                { id: 'modifier', label: 'Modifiers (6)' },
                { id: 'batching', label: 'Batching β_s (3)' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setTableFilter(tab.id)}
                className={`px-2.5 py-1 text-xs rounded transition-colors whitespace-nowrap shrink-0 ${
                  tableFilter === tab.id
                    ? 'bg-[#1D2636] text-amber-300 font-medium'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto max-h-[460px] overflow-y-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead className="sticky top-0 z-10 bg-[#0D1119] text-slate-400 border-b border-[#1F2735]">
              <tr>
                <th className="py-2 px-4 font-medium">Parameter</th>
                <th className="py-2 px-3 font-medium">
                  {isLongTail ? 'Subcategory / Station' : 'Station'}
                </th>
                <th className="py-2 px-2 font-medium text-right">Obs</th>
                <th className="py-2 px-3 font-medium text-right">Raw Unpooled</th>
                <th className="py-2 px-3 font-medium text-right">Offline Post ± SD</th>
                <th className="py-2 px-3 font-medium text-right">Truth</th>
                <th className="py-2 px-3 font-medium">90% Credible Interval vs. Truth</th>
                <th className="py-2 px-4 font-medium text-right">Abs Err</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1A2130] font-mono tabular-nums">
              {filteredParameters.map((row) => {
                const isSelected = row.id === selectedParam.id;
                const isRatio = row.unit === 'ratio';
                const maxAxis = isRatio ? 1.0 : row.kind === 'modifier' ? 6.5 : 15.5;
                const minAxis = row.kind === 'modifier' ? -1.0 : 0.0;
                const toPct = (v: number) =>
                  Math.max(0, Math.min(100, ((v - minAxis) / (maxAxis - minAxis)) * 100));
                const goodErr = isRatio ? row.absError < 0.08 : row.absError < 0.65;
                const midErr = isRatio ? row.absError < 0.16 : row.absError < 1.25;

                return (
                  <tr
                    key={row.id}
                    onClick={() => setSelectedParamId(row.id)}
                    className={`cursor-pointer transition-colors ${
                      isSelected ? 'bg-[#1A2334]' : 'hover:bg-[#161C28]'
                    }`}
                  >
                    <td className="py-2 px-4 font-sans font-medium">
                      <span className={isSelected ? 'text-amber-300' : 'text-slate-200'}>
                        {row.name}
                      </span>
                    </td>
                    <td className="py-2 px-3 font-sans text-slate-400">{row.categoryOrStation}</td>
                    <td className="py-2 px-2 text-right text-slate-400">{row.observations}</td>
                    <td className="py-2 px-3 text-right text-violet-300">
                      {row.rawEmpiricalMean !== null
                        ? fmtParamVal(row.rawEmpiricalMean, row.unit)
                        : '—'}
                    </td>
                    <td className="py-2 px-3 text-right text-amber-300">
                      {fmtParamVal(row.posteriorMean, row.unit)}{' '}
                      <span className="text-slate-500">
                        ±{isRatio ? `${Math.round(row.posteriorSd * 100)}%` : row.posteriorSd.toFixed(2)}
                      </span>
                    </td>
                    <td className="py-2 px-3 text-right text-cyan-300">
                      {fmtParamVal(row.trueValue, row.unit)}
                    </td>
                    <td className="py-2 px-3 min-w-[180px]">
                      <div className="relative h-3 bg-[#0D1119] border border-[#1F2735] rounded-sm">
                        <div
                          className="absolute top-0.5 bottom-0.5 bg-amber-500/35 rounded-sm"
                          style={{
                            left: `${toPct(row.ciLow)}%`,
                            width: `${Math.max(2, toPct(row.ciHigh) - toPct(row.ciLow))}%`,
                          }}
                        />
                        {row.rawEmpiricalMean !== null && (
                          <div
                            className="absolute top-0.5 bottom-0.5 w-0.5 bg-violet-400"
                            style={{ left: `${toPct(row.rawEmpiricalMean)}%` }}
                            title={`Raw unpooled: ${fmtParamVal(row.rawEmpiricalMean, row.unit)}`}
                          />
                        )}
                        <div
                          className="absolute top-0 bottom-0 w-0.5 bg-amber-400"
                          style={{ left: `${toPct(row.posteriorMean)}%` }}
                        />
                        <div
                          className="absolute top-0 bottom-0 w-1 bg-cyan-400 rounded-full"
                          style={{ left: `calc(${toPct(row.trueValue)}% - 2px)` }}
                          title={`Ground truth: ${fmtParamVal(row.trueValue, row.unit)}`}
                        />
                      </div>
                    </td>
                    <td
                      className={`py-2 px-4 text-right ${
                        goodErr ? 'text-emerald-400' : midErr ? 'text-amber-300' : 'text-rose-400'
                      }`}
                    >
                      {fmtParamErr(row.absError, row.unit)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Bottom Split: Cold-Start vs. Warm-Start A/B Bridge + Joint Correlations & PyMC Spec */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
        {/* Cold-Start vs Warm-Start Live Shift Impact (7 cols) */}
        <div className="xl:col-span-7 bg-[#111620] border border-[#1F2735] rounded-md p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-slate-100">
                Measured Handoff: Cold-Start vs. Offline Warm-Start on Live Shift
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                Same dinner shift ({coldBundle.config.presetId.replace(/_/g, ' ')}), comparing Day-1 cold start against loading these {report.historyDays}-day offline priors into the &lt;1ms online filter.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                onToggleUseOfflinePriors(true);
                onNavigateTab('benchmarks');
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded bg-amber-500 text-[#090C12] hover:bg-amber-400 transition-colors whitespace-nowrap shrink-0"
            >
              Inspect Warm-Start Benchmarks
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="overflow-x-auto bg-[#0D1119] border border-[#1F2735] rounded">
            <table className="w-full text-left border-collapse text-xs">
              <thead className="text-slate-400 border-b border-[#1F2735]">
                <tr>
                  <th className="py-2 px-3 font-medium">Live Shift Metric</th>
                  <th className="py-2 px-3 font-medium text-right">Cold-Start (Day 1)</th>
                  <th className="py-2 px-3 font-medium text-right">Warm-Start ({report.historyDays}d Priors)</th>
                  <th className="py-2 px-3 font-medium text-right">Delta</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1A2130] font-mono tabular-nums">
                {[
                  {
                    label: 'First-40-Orders MAE (Warmup)',
                    cold: first40Comparison.coldFirst40,
                    warm: first40Comparison.warmFirst40,
                    fmt: (v: number) => formatMin(v, 2),
                    lowerBetter: true,
                  },
                  {
                    label: 'Full-Shift Overall MAE',
                    cold: coldBundle.benchmarks.bayesian_queue.maeMin,
                    warm: warmBundle.benchmarks.bayesian_queue.maeMin,
                    fmt: (v: number) => formatMin(v, 2),
                    lowerBetter: true,
                  },
                  {
                    label: '3P / Pickup Quote MAE',
                    cold: coldBundle.benchmarks.bayesian_queue.offPremiseMaeMin,
                    warm: warmBundle.benchmarks.bayesian_queue.offPremiseMaeMin,
                    fmt: (v: number) => formatMin(v, 2),
                    lowerBetter: true,
                  },
                  {
                    label: 'Shift-Shock Window MAE',
                    cold: coldBundle.benchmarks.bayesian_queue.shiftShockMaeMin,
                    warm: warmBundle.benchmarks.bayesian_queue.shiftShockMaeMin,
                    fmt: (v: number) => formatMin(v, 2),
                    lowerBetter: true,
                  },
                  {
                    label: 'Oracle Gap Closed',
                    cold: coldBundle.benchmarks.bayesian_queue.oracleGapRecoveredPct,
                    warm: warmBundle.benchmarks.bayesian_queue.oracleGapRecoveredPct,
                    fmt: (v: number) => formatPct(v, 0),
                    lowerBetter: false,
                  },
                ].map((row) => {
                  const diff = row.warm - row.cold;
                  const improved = row.lowerBetter ? diff < -0.02 : diff > 0.5;
                  return (
                    <tr key={row.label}>
                      <td className="py-2 px-3 font-sans text-slate-300">{row.label}</td>
                      <td className="py-2 px-3 text-right text-slate-400">{row.fmt(row.cold)}</td>
                      <td className="py-2 px-3 text-right text-amber-300 font-medium">
                        {row.fmt(row.warm)}
                      </td>
                      <td
                        className={`py-2 px-3 text-right ${
                          improved ? 'text-emerald-400' : 'text-slate-400'
                        }`}
                      >
                        {diff > 0 ? '+' : ''}
                        {row.lowerBetter ? `${diff.toFixed(2)}m` : `${diff.toFixed(0)}pp`}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* Posterior Correlations & PyMC Reference Spec (5 cols) */}
        <div className="xl:col-span-5 bg-[#111620] border border-[#1F2735] rounded-md p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-slate-100">
                Laplace Posterior Correlations (H⁻¹)
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                Why joint offline estimation beats sequential updates: correlated items, modifiers &amp; β_s untangle together.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowPymcSpec((v) => !v)}
              className="px-2.5 py-1 text-xs font-mono rounded border border-[#1F2735] bg-[#0D1119] text-amber-300 hover:border-amber-500/60 transition-colors whitespace-nowrap shrink-0"
            >
              {showPymcSpec ? 'Show Correlations' : 'PyMC Spec'}
            </button>
          </div>

          {showPymcSpec ? (
            <pre className="bg-[#0D1119] border border-[#1F2735] rounded p-3 text-[11px] font-mono leading-relaxed text-slate-300 overflow-x-auto max-h-[245px]">
              {PYMC_REFERENCE_SPEC}
            </pre>
          ) : (
            <div className="bg-[#0D1119] border border-[#1F2735] rounded divide-y divide-[#1A2130]">
              {report.topCorrelations.length === 0 ? (
                <div className="p-4 text-xs text-slate-500">
                  Parameters are cleanly decoupled across this sample size.
                </div>
              ) : (
                report.topCorrelations.map((c, idx) => (
                  <div
                    key={idx}
                    className="px-3 py-2 flex items-center justify-between gap-2 text-xs"
                  >
                    <div className="text-slate-300 truncate">
                      <span>{c.paramA}</span>
                      <span className="text-slate-500"> ↔ </span>
                      <span>{c.paramB}</span>
                    </div>
                    <span
                      className={`font-mono tabular-nums shrink-0 ${
                        c.corr < 0 ? 'text-cyan-300' : 'text-amber-300'
                      }`}
                    >
                      r = {c.corr > 0 ? '+' : ''}
                      {c.corr.toFixed(2)}
                    </span>
                  </div>
                ))
              )}
            </div>
          )}

          <div className="pt-1 flex items-center justify-between text-xs">
            <span className="text-slate-400">Next section of the article:</span>
            <button
              type="button"
              onClick={() => onNavigateTab('production')}
              className="inline-flex items-center gap-1 text-amber-400 hover:text-amber-300 font-medium"
            >
              Productionization Blueprint
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>
        </>
      )}
    </div>
  );
}
