import { ArrowRight } from 'lucide-react';
import { useState } from 'react';
import { MODEL_METADATA, MODEL_ORDER } from '../engine/menu';
import type { OfflineModelReport, SimulationBundle } from '../engine/types';
import { formatMin, formatPct } from '../utils/format';

interface MethodologyViewProps {
  bundle: SimulationBundle;
  offlineReport: OfflineModelReport;
  onNavigateTab: (
    tab: 'offline_model' | 'live_dispatch' | 'benchmarks' | 'quote_throttle' | 'traces',
  ) => void;
}

interface SpecRow {
  layer: string;
  formula: string;
  plainEnglish: string;
}

const PRIOR_SPEC_ROWS: SpecRow[] = [
  {
    layer: 'Category Duration Prior',
    formula: 'μ_c ~ Normal(6.8m, σ²_c = 9.0)',
    plainEnglish:
      'Every station category (Grill, Fryer/Oven, Cold) starts from the exact same neutral 6.8-minute guess with wide uncertainty—no manual recipe timers are entered beforehand.',
  },
  {
    layer: 'Hierarchical Item Prior',
    formula: 'μ_(i | c) ~ Normal(μ_c, τ²_c),  κ₀ = 3.2',
    plainEnglish:
      'Each menu item’s cook time is centered around its station category average. Rare dishes (like Seared King Salmon or Salt & Pepper Calamari) borrow strength from related dishes on the same station instead of overfitting 1–2 noisy tickets.',
  },
  {
    layer: 'Modifier Shrinkage Prior',
    formula: 'Δ_m ~ Normal(0.0m, v₀ = 2.8)',
    plainEnglish:
      'Every modifier starts assumed to add zero extra minutes. Only modifiers that repeatedly slow down bumped tickets (Well Done, Gluten-Free Prep) pull away from zero; harmless notes (No Onion / Sauce Side) stay shrunk near 0.',
  },
  {
    layer: 'Per-Station Batching Prior',
    formula: 'β_s ~ Normal(0.45, v₀ = 0.055),   β_s ∈ [0.12, 0.92]',
    plainEnglish:
      'Instead of hardcoding a single batching constant across the whole kitchen, every station starts at a 45% neutral guess and learns its own concurrency physics: Grill flattops batch efficiently (~30%), Fryers moderate (~42%), while Cold/Salad assembly is nearly sequential (~72%).',
  },
  {
    layer: 'Latent Speed State-Space',
    formula: 'log(s_t) | log(s_(t-Δt)) ~ Normal(log(s_(t-Δt)), q · Δt)',
    plainEnglish:
      'Effective kitchen throughput s_t (where 1.0 = normal speed) evolves as a smooth random walk over time (q = 0.0028/min). If a cook walks out or a line slows down, uncertainty grows naturally so new bumps shift the belief quickly.',
  },
];

const GENERATIVE_SPEC_ROWS: SpecRow[] = [
  {
    layer: 'Within-Station Batching',
    formula: 'W_(k,s) = d_(1) + β_s · Σ_(j > 1) d_(j),   d_j = μ_i + Σ Δ_m',
    plainEnglish:
      'When multiple items on one ticket hit the same station s, the slowest item sets the base duration and each additional item adds that station’s inferred batching factor β_s (learned from multi-item POS tickets rather than assumed constant).',
  },
  {
    layer: 'Virtual Station Queue',
    formula: 'Q_(k,s)(t) = FIFO_c(Recent Bumps ∪ Open Tickets; ŝ_t)',
    plainEnglish:
      'Using strictly observable POS timestamps, ReadyWindow replays recently bumped and currently open tickets across each station’s virtual cook slots. Ancient forgotten tickets past 2.2×P80 + 8m are filtered out so stale screens do not falsely jam the queue.',
  },
  {
    layer: 'Parallel Bottleneck, Refires & KDS Noise',
    formula: 'T_true ~ max_s [ Q_(k,s) + LogNormal(W_(k,s)/s_t, cv) ] + Refire + Pass;   T_pos = T_true + ε_KDS',
    plainEnglish:
      'Stations cook in parallel (hold-for-completeness) with right-skewed LogNormal variance and occasional heavy-tailed refires. Real POS logs also add human KDS corruption ε_KDS (forgotten late bumps and batch-cleared bursts) that the model must filter out.',
  },
];

const UPDATE_SPEC_ROWS: SpecRow[] = [
  {
    layer: '1. Robust Student-t (ν=4) & Batch-Bump Guard',
    formula: 'w_robust = (ν + 1) / (ν + z²_std),   w_batch = 0.25 if Δt_bump < 0.25m',
    plainEnglish:
      'Before updating any parameter, ReadyWindow scores each POS bump residual with a heavy-tailed Student-t (ν=4) weight and detects rapid batch-bumped bursts (<15s apart). Forgotten KDS bumps and dropped-plate refires are automatically down-weighted instead of poisoning kitchen speed or recipe means.',
  },
  {
    layer: '2. Right-Censored Early Warning & Speed Kalman Update',
    formula: 'log(ŝ_t) ← log(ŝ_t) + K_k(w_robust) · (z_k − log(ŝ_t))',
    plainEnglish:
      'Open tickets running past P80 provide early survival evidence of a slowdown before they even bump. On every clean POS bump, a robust Kalman gain updates inferred kitchen speed log(ŝ_t) while slowly adapting the kitchen’s empirical cooking variance (CV).',
  },
  {
    layer: '3. Conjugate Item, Category & Modifier Updates',
    formula: 'μ̂_i = (κ₀ · μ̂_c + Σ w_k · y_(k,i)) / (κ₀ + Σ w_k),   Δ̂_m ← Δ̂_m + G_m · r_(k,m)',
    plainEnglish:
      'Removing inferred queue wait and pass time—and normalizing by current speed ŝ_t—yields an implied active cook time that updates the governing item, its parent station category, and any attached modifiers using robust weights.',
  },
  {
    layer: '4. Online Per-Station Batching (β_s) Inference',
    formula: 'β_obs = (y_active − d_(1)) / Σ_(j > 1) d_(j)  →  β̂_s ← β̂_s + [v_β / (v_β + R_β)] · (β_obs − β̂_s)',
    plainEnglish:
      'Whenever a governing station cooks multiple items on the same ticket (e.g., 2 Burgers on Grill or 2 Bowls on Cold), the excess active time beyond the slowest item directly updates that station’s Bayesian posterior β̂_s and narrows its epistemic variance v_β.',
  },
];

const DECISION_SPEC_ROWS: SpecRow[] = [
  {
    layer: 'Posterior Predictive Quantiles',
    formula: 'T̃^(1..48) ~ p(T_new | POS History)  →  P50, P70, P80, P90, P95',
    plainEnglish:
      'For each incoming ticket, ReadyWindow draws 48 seeded Monte Carlo futures jointly sampling latent speed uncertainty, virtual queue noise, item/modifier epistemic uncertainty, and LogNormal cooking variance to output full readiness quantiles.',
  },
  {
    layer: 'Bayes-Optimal 3P Quote',
    formula: 'argmin E[ λ · max(0, T − T̂) + max(0, T̂ − T) ]  =  Quantile( λ / (λ + 1) )',
    plainEnglish:
      'If 1 minute of a DoorDash/UberEats courier waiting late in the lobby costs λ times as much as 1 minute of food sitting on the pickup rack (e.g. λ = 4×), the mathematically optimal quote is the 4/(4+1) = 80th percentile (P80).',
  },
  {
    layer: 'Online Intake Pause Gate',
    formula: 'Pause if P80_probe ≥ θ_pause;  Resume if P80_probe ≤ 0.82 · θ_pause (hold ≥ 6m)',
    plainEnglish:
      'Evaluates a standard 2-item online probe basket continuously. Once predicted readiness crosses your threshold, online/3P intake pauses automatically with hysteresis (preventing flapping) while in-restaurant dine-in continues unimpeded.',
  },
];

const SYMBOL_GLOSSARY: { symbol: string; name: string; role: string }[] = [
  {
    symbol: 'μ_c, μ_i',
    name: 'Category & Item Mean Cook Time',
    role: 'Inferred baseline minutes to cook item i on its station at normal speed (s_t = 1.0).',
  },
  {
    symbol: 'Δ_m',
    name: 'Modifier Additive Effect',
    role: 'Extra minutes added by a customization (shrunk toward 0 unless bump data proves otherwise).',
  },
  {
    symbol: 'κ₀ = 3.2',
    name: 'Hierarchical Pooling Weight',
    role: 'Equivalent pseudo-observations anchoring a new/rare item to its station category prior.',
  },
  {
    symbol: 's_t, ŝ_t',
    name: 'True vs. Inferred Kitchen Speed',
    role: 'Time-varying throughput multiplier (1.0 = full staff; 0.52 = cook walkout slowdown).',
  },
  {
    symbol: 'Q_(k,s)',
    name: 'Virtual Station Queue Wait',
    role: 'Minutes ticket k is expected to wait before an open cook slot begins firing on station s.',
  },
  {
    symbol: 'K_k, P_t',
    name: 'Kalman Gain & Speed Variance',
    role: 'Controls how aggressively each new ticket bump shifts inferred kitchen speed log(ŝ_t).',
  },
  {
    symbol: 'β_s',
    name: 'Per-Station Batching Factor',
    role: 'Inferred marginal overhead of each additional item on station s (Grill ~30%, Fryer ~42%, Cold ~72%).',
  },
  {
    symbol: 'ν = 4',
    name: 'Student-t Outlier Robustness',
    role: 'Heavy-tailed influence weight that down-weights forgotten KDS bumps and dropped-plate refires.',
  },
  {
    symbol: 'cv (adaptive)',
    name: 'Aleatoric Cooking Variance',
    role: 'Online-tracked coefficient of variation adapting from standardized QSR (~18%) to scratch kitchens (~35%).',
  },
  {
    symbol: 'λ',
    name: 'Asymmetric Late-vs.-Cold Weight',
    role: 'Operational penalty ratio of 1 min courier lobby wait vs. 1 min pickup-rack cold hold.',
  },
];

const LATENCY_BUDGET_ROWS = [
  {
    stage: '1. POS / KDS Webhook Ingest',
    runtime: 'Edge Worker / Go / Node',
    p50: '1.2 ms',
    p99: '3.5 ms',
    detail: 'Verify HMAC signature, deduplicate idempotency key, normalize Square/Toast/Olo SKU IDs.',
  },
  {
    stage: '2. Per-Store State Hydration',
    runtime: 'Redis / In-Memory Actor',
    p50: '0.8 ms',
    p99: '2.4 ms',
    detail: 'Load ~4 KB JSON state (nightly offline priors + open ticket buffer + Kalman log(s_t) state).',
  },
  {
    stage: '3. Virtual Queue + Robust Kalman + 48-MC',
    runtime: 'Zero-Dependency TS / Rust',
    p50: '0.4 ms',
    p99: '1.1 ms',
    detail: 'Replay recent/open tickets across station slots, run Student-t update, sample 48 readiness futures.',
  },
  {
    stage: '4. Async Quote Push / Guardrail Write',
    runtime: 'Outbox Queue (Non-Blocking)',
    p50: '— (async)',
    p99: '— (async)',
    detail: 'Publish updated P80 prep time or pause toggle to DoorDash/UberEats/Olo outside checkout critical path.',
  },
];

const INTEGRATION_PHASES = [
  {
    phase: 'Stage 1 · Passive Shadow Mode (Zero Risk)',
    surface: 'Read-only POS / KDS Webhooks (Square Orders API / Toast Webhooks)',
    value: 'Collect 14–30 days of historical bumps, run the offline joint Bayesian model nightly, and measure exact P50/P80 courier-wait savings vs. current static POS quotes without touching live orders.',
  },
  {
    phase: 'Stage 2 · Dynamic Prep-Time Publisher (Soft Control)',
    surface: 'Out-of-band Store Prep-Time API (DoorDash / UberEats / Olo / Square Online)',
    value: 'Push refreshed P80 store readiness quotes every 45–60 seconds (or on regime shift). Never sits inline on payment/order-acceptance, so if ReadyWindow goes down the POS keeps taking orders with its last safe quote.',
  },
  {
    phase: 'Stage 3 · Closed-Loop Auto-Pause Guardrail (Active Protection)',
    surface: 'Marketplace Snooze / Throttle Endpoint with Hysteresis & Circuit Breakers',
    value: 'Automatically pauses online/3P intake when P80 crosses threshold θ_pause (with 6m min hold + 0.82 resume ratio) while keeping dine-in open—only enabled after Stage 2 proves <2.5m MAE and zero false pauses.',
  },
];

const FAILURE_MODE_ROWS = [
  {
    hazard: 'Forgotten KDS Bumps (+4m to +15m late taps)',
    guardrail: 'Student-t (ν=4) influence weighting + stale open-ticket eviction (>2.2×P80 + 8m) prevents phantom queue jams.',
  },
  {
    hazard: 'Batch-Cleared KDS Bursts (<15s apart)',
    guardrail: 'Inter-bump gap detector scales observation weight by 0.25–0.32× so batch clearing does not distort speed s_t.',
  },
  {
    hazard: 'New Seasonal Menu Items / SKU Renames',
    guardrail: 'Hierarchical station category prior (μ_c) gives an immediate calibrated estimate on Order #1 before tonight’s offline PyMC/Laplace retrain.',
  },
  {
    hazard: 'Mid-Shift Cook Walkout or Equipment Down',
    guardrail: 'Online 1D Kalman log(s_t) filter + right-censored overdue ticket warning lifts live quotes within 4–6 minutes without manual staff input.',
  },
  {
    hazard: 'Service Outage / Webhook Delay (>10s)',
    guardrail: 'Fail-open architecture: POS never blocks checkout; marketplace prep-time gracefully falls back to the cached offline baseline quote.',
  },
];

export function MethodologyView({
  bundle,
  offlineReport,
  onNavigateTab,
}: MethodologyViewProps) {
  const [section, setSection] = useState<'production' | 'model_spec'>('production');

  const rareItem =
    (bundle.config.menuProfile === 'longtail_54'
      ? bundle.posteriorSnapshot.find((r) => r.kind === 'item' && r.id === 'tomahawk_special')
      : undefined) ??
    bundle.posteriorSnapshot.find((r) => r.kind === 'item' && r.id === 'salmon_plate') ??
    bundle.posteriorSnapshot.find((r) => r.kind === 'item');
  const grillBeta = bundle.posteriorSnapshot.find(
    (r) => r.kind === 'batching' && r.id === 'beta_grill',
  );
  const coldBeta = bundle.posteriorSnapshot.find(
    (r) => r.kind === 'batching' && r.id === 'beta_cold',
  );

  const latestTelemetry = bundle.throughputSeries[bundle.throughputSeries.length - 1];
  const bayesBench = bundle.benchmarks.bayesian_queue;
  const fullInfoBench = bundle.benchmarks.full_info_staffing;
  const rollingBench = bundle.benchmarks.rolling_mean;

  const renderSpecSection = (title: string, subtitle: string, rows: SpecRow[]) => (
    <div className="bg-[#111620] border border-[#1F2735] rounded-md overflow-hidden">
      <div className="px-4 py-3 border-b border-[#1F2735] flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-sm font-semibold text-slate-100">{title}</h2>
        <span className="text-xs text-slate-400">{subtitle}</span>
      </div>
      <div className="divide-y divide-[#1A2130]">
        {rows.map((row) => (
          <div
            key={row.layer}
            className="grid grid-cols-1 lg:grid-cols-12 gap-3 px-4 py-3.5 items-start"
          >
            <div className="lg:col-span-5 space-y-1.5">
              <div className="text-xs font-semibold text-amber-300">{row.layer}</div>
              <div className="bg-[#0D1119] border border-[#1F2735] rounded px-3 py-2 font-mono text-xs text-slate-100 overflow-x-auto">
                {row.formula}
              </div>
            </div>
            <div className="lg:col-span-7 text-xs leading-relaxed text-slate-300 lg:pt-5">
              {row.plainEnglish}
            </div>
          </div>
        ))}
      </div>
    </div>
  );

  return (
    <div className="space-y-4">
      {/* Top Two-Part Article Switcher */}
      <div className="bg-[#111620] border border-[#1F2735] rounded-md p-4 flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="text-xs font-mono text-amber-400">
            {section === 'production'
              ? 'Phase 2 · Productionization Blueprint'
              : 'Mathematical Specification · Offline + Online Bayesian Engine'}
          </div>
          <h1 className="text-lg font-semibold text-slate-100 mt-0.5">
            {section === 'production'
              ? 'Separating Nightly Offline Priors from Real-Time POS Quoting'
              : 'ReadyWindow’s Zero-Config Bayesian + Queueing Model in Plain English'}
          </h1>
        </div>

        <div className="flex items-center gap-1 bg-[#0D1119] p-1 rounded border border-[#1F2735]">
          {(
            [
              { id: 'production', label: 'Productionization Blueprint' },
              { id: 'model_spec', label: 'Bayesian Model Spec' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSection(tab.id)}
              className={`px-3 py-1.5 text-xs rounded transition-colors whitespace-nowrap shrink-0 ${
                section === tab.id
                  ? 'bg-[#1D2636] text-amber-300 font-medium'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {section === 'production' ? (
        <>
          {/* Two-Stage Hybrid Architecture Blueprint */}
          <div className="bg-[#111620] border border-[#1F2735] rounded-md p-5 space-y-4">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <div>
                <h2 className="text-sm font-semibold text-slate-100">
                  Two-Stage Hybrid Architecture: Offline Joint Inference → Online &lt;15ms Filter
                </h2>
                <p className="text-xs text-slate-400 mt-0.5 max-w-3xl">
                  Running MCMC (PyMC / Stan / NumPyro) inline on live DoorDash webhooks is too slow, while running purely sequential online updates from Day 1 suffers from cold-start correlation. Production systems split the math cleanly across two cadences:
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigateTab('offline_model')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded bg-[#171F2E] border border-slate-600 text-slate-100 hover:border-amber-500/60 transition-colors whitespace-nowrap shrink-0"
              >
                Open Offline Model Lab
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {/* Stage A: Nightly Offline Batch */}
              <div className="bg-[#0D1119] border border-[#1F2735] rounded p-4 space-y-2.5">
                <div className="flex items-center justify-between text-xs font-mono">
                  <span className="text-cyan-300 font-semibold">STAGE A · NIGHTLY OFFLINE BATCH</span>
                  <span className="text-slate-500">PyMC / NumPyro / IRLS-Laplace</span>
                </div>
                <p className="text-xs text-slate-300 leading-relaxed">
                  Runs once per night per store on the trailing 14–30 days of historical POS tickets ({offlineReport.metrics.totalHistoricalTickets} tickets in active lab run). Jointly estimates all item cook times (μ_i), modifier slowdowns (Δ_m), per-station batching factors (β_s), and kitchen variance (cv) while rejecting KDS outliers via Student-t (ν=4).
                </p>
                <div className="pt-2 border-t border-[#1F2735] grid grid-cols-3 gap-2 text-[11px] font-mono tabular-nums">
                  <div>
                    <div className="text-slate-500">Cadence</div>
                    <div className="text-slate-200">Nightly (3 AM)</div>
                  </div>
                  <div>
                    <div className="text-slate-500">Artifact Size</div>
                    <div className="text-amber-300">
                      {offlineReport.menuProfile === 'longtail_54' ? '~6.8 KB JSON' : '~2.4 KB JSON'}
                    </div>
                  </div>
                  <div>
                    <div className="text-slate-500">Item MAE</div>
                    <div className="text-emerald-400">{offlineReport.metrics.itemMaeMin.toFixed(2)}m</div>
                  </div>
                </div>
              </div>

              {/* Stage B: Real-Time Online Stream */}
              <div className="bg-[#0D1119] border border-[#1F2735] rounded p-4 space-y-2.5">
                <div className="flex items-center justify-between text-xs font-mono">
                  <span className="text-amber-300 font-semibold">STAGE B · REAL-TIME ONLINE FILTER</span>
                  <span className="text-slate-500">Zero-Dep TS / Rust Actor</span>
                </div>
                <p className="text-xs text-slate-300 leading-relaxed">
                  Hydrates the nightly offline posterior JSON as its prior and processes live POS arrival &amp; KDS bump webhooks in O(1) arithmetic. Tracks fast-moving operational state that offline models cannot know: live virtual station queues Q_s(t), mid-shift staffing speed s_t, right-censored overdue tickets, and P80 quote / Auto-Pause signals.
                </p>
                <div className="pt-2 border-t border-[#1F2735] grid grid-cols-3 gap-2 text-[11px] font-mono tabular-nums">
                  <div>
                    <div className="text-slate-500">Compute P99</div>
                    <div className="text-emerald-400">&lt; 1.1 ms</div>
                  </div>
                  <div>
                    <div className="text-slate-500">Store RAM</div>
                    <div className="text-slate-200">~4 KB / store</div>
                  </div>
                  <div>
                    <div className="text-slate-500">Failure Mode</div>
                    <div className="text-cyan-300">Fail-Open Safe</div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Rollout & Integration Architecture (Avoid Middleware Trap) */}
          <div className="bg-[#111620] border border-[#1F2735] rounded-md overflow-hidden">
            <div className="px-4 py-3 border-b border-[#1F2735] flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="text-sm font-semibold text-slate-100">
                POS &amp; 3P Rollout Path (Out-of-Band Sidecar vs. Inline Middleware)
              </h2>
              <span className="text-xs text-slate-400">
                Never sit synchronously in the checkout payment path
              </span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x divide-[#1F2735]">
              {INTEGRATION_PHASES.map((p) => (
                <div key={p.phase} className="p-4 space-y-2">
                  <div className="text-xs font-semibold text-amber-300">{p.phase}</div>
                  <div className="text-[11px] font-mono text-cyan-300">{p.surface}</div>
                  <p className="text-xs text-slate-300 leading-relaxed">{p.value}</p>
                </div>
              ))}
            </div>
          </div>

          {/* Latency Budget & Production Failure-Mode Guardrails */}
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
            <div className="xl:col-span-6 bg-[#111620] border border-[#1F2735] rounded-md overflow-hidden">
              <div className="px-4 py-3 border-b border-[#1F2735] flex items-baseline justify-between gap-2">
                <h2 className="text-sm font-semibold text-slate-100">
                  Real-Time Quoting Latency &amp; SLA Budget
                </h2>
                <span className="text-xs font-mono text-emerald-400">Target P99 &lt; 15 ms</span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead className="bg-[#0D1119] text-slate-400 border-b border-[#1F2735]">
                    <tr>
                      <th className="py-2 px-3 font-medium">Pipeline Stage</th>
                      <th className="py-2 px-2 font-medium text-right">P50</th>
                      <th className="py-2 px-3 font-medium text-right">P99</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#1A2130]">
                    {LATENCY_BUDGET_ROWS.map((r) => (
                      <tr key={r.stage}>
                        <td className="py-2.5 px-3">
                          <div className="font-medium text-slate-200">{r.stage}</div>
                          <div className="text-[11px] text-slate-500 mt-0.5">{r.detail}</div>
                        </td>
                        <td className="py-2.5 px-2 text-right font-mono tabular-nums text-slate-300 whitespace-nowrap">
                          {r.p50}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums text-amber-300 whitespace-nowrap">
                          {r.p99}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="xl:col-span-6 bg-[#111620] border border-[#1F2735] rounded-md overflow-hidden">
              <div className="px-4 py-3 border-b border-[#1F2735] flex items-baseline justify-between gap-2">
                <h2 className="text-sm font-semibold text-slate-100">
                  Operational Failure Modes &amp; Guardrails
                </h2>
                <span className="text-xs text-slate-400">Defending against messy real kitchens</span>
              </div>
              <div className="divide-y divide-[#1A2130]">
                {FAILURE_MODE_ROWS.map((row) => (
                  <div key={row.hazard} className="px-4 py-2.5 space-y-0.5">
                    <div className="text-xs font-medium text-rose-300">{row.hazard}</div>
                    <p className="text-xs text-slate-300 leading-relaxed">{row.guardrail}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </>
      ) : (
        <>
          {/* Intro & Strict Information Boundary */}
          <div className="bg-[#111620] border border-[#1F2735] rounded-md p-5 space-y-3">
            <div className="flex flex-wrap items-center gap-2 text-xs font-mono text-amber-400">
              <span>Bayesian Model Definition</span>
              <span aria-hidden="true" className="text-slate-600">·</span>
              <span className="text-slate-400">
                Active Run Seed {bundle.config.seed} · {bundle.orders.length} Orders ·{' '}
                {bundle.config.menuProfile === 'longtail_54' ? '54-SKU Long-Tail' : '14-SKU Core'} ·{' '}
                {bundle.config.useOfflinePriors
                  ? `Warm-Start (${bundle.config.offlineHistoryDays}d Offline Priors)`
                  : 'Cold-Start (Day 1)'}
              </span>
            </div>
            <p className="text-sm leading-relaxed text-slate-300 max-w-3xl">
              Instead of asking restaurant staff to maintain per-item cook timers, modifier tables, or live shift headcount logs, ReadyWindow specifies a hierarchical Bayesian model paired with a virtual multi-server station queue. Below is the exact probabilistic definition running in this simulator—each mathematical component paired with what it means operationally.
            </p>

            {/* Strict Information Boundary Comparison */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
              <div className="bg-[#0D1119] border border-[#1F2735] rounded p-3.5 space-y-1.5">
                <div className="text-xs font-semibold text-emerald-400">
                  Observable Data Entering the Model (POS Only)
                </div>
                <ul className="text-xs text-slate-300 space-y-1 leading-relaxed">
                  <li>• Ticket arrival timestamp, channel (DoorDash / UberEats / Pickup / Dine-In), items, quantities, and modifiers.</li>
                  <li>• Ticket bump timestamp once the full order is ready at the pass (including realistic KDS noise).</li>
                  <li>• Static menu-to-station category map (Grill, Fryer/Oven, Cold/Prep).</li>
                </ul>
              </div>
              <div className="bg-[#0D1119] border border-[#1F2735] rounded p-3.5 space-y-1.5">
                <div className="text-xs font-semibold text-cyan-400">
                  Latent Quantities Inferred (Never Observed Directly)
                </div>
                <ul className="text-xs text-slate-300 space-y-1 leading-relaxed">
                  <li>• Per-item cook time means (μ_i), category means (μ_c), and per-station batching (β_s).</li>
                  <li>• Per-modifier additive slowdowns (Δ_m) and virtual station queue waits (Q_s).</li>
                  <li>• Live kitchen throughput / staffing state (s_t) during rush waves or cook walkouts.</li>
                </ul>
              </div>
            </div>
          </div>

      {/* Live Snapshot Strip Connected to Active Run */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
        <div className="bg-[#111620] border border-[#1F2735] rounded-md px-4 py-3">
          <div className="text-xs text-slate-400">Live Speed Filter (End of Shift)</div>
          <div className="mt-1 font-mono tabular-nums text-base font-semibold text-amber-300">
            ŝ_t {latestTelemetry ? `${Math.round(latestTelemetry.inferredSpeed * 100)}%` : '100%'}{' '}
            <span className="text-xs font-normal text-cyan-300">
              vs. truth {latestTelemetry ? `${Math.round(latestTelemetry.trueSpeed * 100)}%` : '100%'}
            </span>
          </div>
          <div className="mt-1 text-[11px] font-mono text-slate-500">
            Shift-shock MAE {formatMin(bayesBench.shiftShockMaeMin, 2)} (Full-Info {formatMin(fullInfoBench.shiftShockMaeMin, 2)})
          </div>
        </div>

        <div className="bg-[#111620] border border-[#1F2735] rounded-md px-4 py-3">
          <div className="text-xs text-slate-400">Rare Item Pooling Check</div>
          <div className="mt-1 font-mono tabular-nums text-base font-semibold text-slate-100">
            {rareItem ? `${rareItem.inferredMeanMin.toFixed(1)}m` : '—'}{' '}
            <span className="text-xs font-normal text-cyan-300">
              vs. {rareItem ? `${rareItem.trueMeanMin.toFixed(1)}m truth` : '—'}
            </span>
          </div>
          <div className="mt-1 text-[11px] text-slate-500 truncate">
            {rareItem ? `${rareItem.name} (${rareItem.observations} obs from 6.8m prior)` : ''}
          </div>
        </div>

        <div className="bg-[#111620] border border-[#1F2735] rounded-md px-4 py-3">
          <div className="text-xs text-slate-400">Inferred Station Batching (β̂_s)</div>
          <div className="mt-1 font-mono tabular-nums text-base font-semibold text-amber-300">
            G {grillBeta ? `${Math.round(grillBeta.inferredMeanMin * 100)}%` : '—'}{' '}
            <span className="text-xs font-normal text-slate-400">vs.</span>{' '}
            <span className="text-cyan-300">
              C {coldBeta ? `${Math.round(coldBeta.inferredMeanMin * 100)}%` : '—'}
            </span>
          </div>
          <div className="mt-1 text-[11px] font-mono text-slate-500">
            Truth 30% / 72% · {bundle.noiseDiagnostics.robustDownweightedCount} noisy bumps guarded
          </div>
        </div>

        <div className="bg-[#111620] border border-[#1F2735] rounded-md px-4 py-3">
          <div className="text-xs text-slate-400">Active Run Performance</div>
          <div className="mt-1 font-mono tabular-nums text-base font-semibold text-emerald-400">
            {formatMin(bayesBench.maeMin, 2)} MAE{' '}
            <span className="text-xs font-normal text-slate-400">
              ({formatPct(bayesBench.oracleGapRecoveredPct, 0)} gap closed)
            </span>
          </div>
          <div className="mt-1 text-[11px] font-mono text-slate-500">
            Rolling Mean {formatMin(rollingBench.maeMin, 2)} · {bundle.noiseDiagnostics.refireCount} refires ·{' '}
            {bundle.noiseDiagnostics.corruptedBumpCount} late / {bundle.noiseDiagnostics.prematureBumpCount} early KDS
          </div>
        </div>
      </div>

      {/* Part 1: Priors & Hierarchy */}
      {renderSpecSection(
        'Part 1 · Hierarchical Priors & State-Space Dynamics',
        'What the model assumes before observing tickets',
        PRIOR_SPEC_ROWS,
      )}

      {/* Part 2: Forward Generative Queueing Model */}
      {renderSpecSection(
        'Part 2 · Generative Queue & Bottleneck Likelihood',
        'How an order’s completion time arises from parallel kitchen stations',
        GENERATIVE_SPEC_ROWS,
      )}

      {/* Part 3: Online Bayesian Inference & Filtering */}
      {renderSpecSection(
        'Part 3 · Online Posterior & Kalman Filter Updates',
        'How beliefs update automatically on every POS bump event',
        UPDATE_SPEC_ROWS,
      )}

      {/* Part 4: Decision Policy (Quoting & Throttling) */}
      {renderSpecSection(
        'Part 4 · Posterior Predictive Quantiles, 3P Quoting & Auto-Pause Policy',
        'Turning uncertainty intervals into DoorDash / UberEats dispatch actions',
        DECISION_SPEC_ROWS,
      )}

      {/* Compact Symbol & Parameter Glossary */}
      <div className="bg-[#111620] border border-[#1F2735] rounded-md overflow-hidden">
        <div className="px-4 py-3 border-b border-[#1F2735] flex items-baseline justify-between gap-2">
          <h2 className="text-sm font-semibold text-slate-100">Quick Symbol Glossary</h2>
          <span className="text-xs text-slate-400">Plain-English key to notation above</span>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 md:gap-px bg-[#1F2735]">
          {SYMBOL_GLOSSARY.map((item) => (
            <div key={item.symbol} className="bg-[#111620] px-4 py-3 flex items-start gap-3">
              <div className="font-mono text-xs font-semibold text-amber-300 w-20 shrink-0 pt-0.5">
                {item.symbol}
              </div>
              <div className="space-y-0.5">
                <div className="text-xs font-medium text-slate-200">{item.name}</div>
                <p className="text-xs text-slate-400 leading-relaxed">{item.role}</p>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Benchmark Ladder Reference */}
      <div className="bg-[#111620] border border-[#1F2735] rounded-md p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold text-slate-100">
              How This Compares Against the 6-Tier Benchmark Ladder
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Each benchmark isolates a specific tier of information—comparing naive POS rules, ReadyWindow’s zero-config inference, and privileged full-information telemetry.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onNavigateTab('benchmarks')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md bg-[#171F2E] border border-slate-600 text-slate-100 hover:border-amber-500/60 transition-colors whitespace-nowrap shrink-0"
            >
              Open Benchmarks
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => onNavigateTab('quote_throttle')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md bg-[#171F2E] border border-slate-600 text-slate-100 hover:border-amber-500/60 transition-colors whitespace-nowrap shrink-0"
            >
              Test Quote &amp; Throttle
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
          {MODEL_ORDER.map((mId) => {
            const meta = MODEL_METADATA[mId];
            const bench = bundle.benchmarks[mId];
            return (
              <div
                key={mId}
                className="bg-[#0D1119] border border-[#1F2735] rounded p-3 space-y-1.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold" style={{ color: meta.color }}>
                    {meta.shortName}
                  </span>
                  <span className="text-[11px] font-mono tabular-nums text-slate-300">
                    MAE {formatMin(bench.maeMin, 2)}
                  </span>
                </div>
                <div className="text-[11px] text-slate-500">{meta.tierLabel}</div>
                <p className="text-xs leading-relaxed text-slate-300">{meta.description}</p>
              </div>
            );
          })}
        </div>
      </div>
        </>
      )}
    </div>
  );
}
