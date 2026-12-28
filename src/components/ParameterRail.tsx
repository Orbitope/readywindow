import { Pause, Play, RotateCcw, Shuffle } from 'lucide-react';
import { SCENARIO_LIST } from '../engine/scenarios';
import type {
  MenuProfileId,
  ScenarioPresetId,
  SimulationConfig,
  ThrottleTriggerModel,
} from '../engine/types';
import { formatServiceClock } from '../utils/format';

interface ParameterRailProps {
  config: SimulationConfig;
  onSelectPreset: (presetId: ScenarioPresetId) => void;
  onUpdateConfig: (patch: Partial<SimulationConfig>) => void;
  currentTimeMin: number;
  serviceEndMin: number;
  isPlaying: boolean;
  playbackSpeed: number;
  onTogglePlay: () => void;
  onSetPlaybackSpeed: (speed: number) => void;
  onScrubTime: (timeMin: number) => void;
  onResetPlayback: () => void;
}

export function ParameterRail({
  config,
  onSelectPreset,
  onUpdateConfig,
  currentTimeMin,
  serviceEndMin,
  isPlaying,
  playbackSpeed,
  onTogglePlay,
  onSetPlaybackSpeed,
  onScrubTime,
  onResetPlayback,
}: ParameterRailProps) {
  const activePreset = SCENARIO_LIST.find((s) => s.id === config.presetId);

  return (
    <aside className="w-full lg:w-[312px] shrink-0 bg-[#111620] border-b lg:border-b-0 lg:border-r border-[#1F2735] flex flex-col">
      {/* Scrollable controls body */}
      <div className="p-4 space-y-5 overflow-y-auto flex-1">
        {/* Section 1: Scenario Presets */}
        <section>
          <div className="flex items-center justify-between mb-2.5">
            <h2 className="text-xs font-semibold text-slate-300 tracking-wide">
              Stress Scenarios
            </h2>
            <span className="text-[11px] font-mono tabular-nums text-slate-500">
              Seed {config.seed}
            </span>
          </div>
          <div className="grid grid-cols-1 gap-1.5">
            {SCENARIO_LIST.map((preset) => {
              const active = preset.id === config.presetId;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => onSelectPreset(preset.id)}
                  className={`w-full text-left px-3 py-2 rounded-md border transition-colors duration-150 ${
                    active
                      ? 'bg-[#171E2C] border-amber-500/70 text-slate-100'
                      : 'bg-[#0D1119] border-[#1F2735] text-slate-400 hover:text-slate-200 hover:border-slate-700'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-medium truncate">{preset.shortName}</span>
                    {active && (
                      <span className="text-[11px] font-mono text-amber-400 shrink-0">Active</span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
          {activePreset && (
            <p className="mt-2.5 text-xs leading-relaxed text-slate-400">
              {activePreset.tagline}
            </p>
          )}
        </section>

        <div className="border-t border-[#1F2735]" />

        {/* Section 2: Online Intake Pause Guardrail (3P & Pickup) */}
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-semibold text-slate-300 tracking-wide">
              Online Intake Guardrail
            </h2>
            <button
              type="button"
              role="switch"
              aria-checked={config.throttleEnabled}
              onClick={() => onUpdateConfig({ throttleEnabled: !config.throttleEnabled })}
              className={`px-2.5 py-1 text-[11px] font-mono rounded border transition-colors whitespace-nowrap shrink-0 ${
                config.throttleEnabled
                  ? 'bg-amber-500/15 border-amber-500/60 text-amber-300'
                  : 'bg-[#0D1119] border-[#1F2735] text-slate-400 hover:text-slate-200'
              }`}
            >
              {config.throttleEnabled ? 'Auto-Pause On' : 'Auto-Pause Off'}
            </button>
          </div>

          {/* Offline Prior Warm-Start Switch */}
          <div className="flex items-center justify-between gap-2 pt-0.5">
            <span className="text-xs text-slate-400">Online Prior Mode</span>
            <button
              type="button"
              role="switch"
              aria-checked={config.useOfflinePriors}
              onClick={() => onUpdateConfig({ useOfflinePriors: !config.useOfflinePriors })}
              className={`px-2.5 py-1 text-[11px] font-mono rounded border transition-colors whitespace-nowrap shrink-0 ${
                config.useOfflinePriors
                  ? 'bg-emerald-500/15 border-emerald-500/60 text-emerald-300'
                  : 'bg-[#0D1119] border-[#1F2735] text-slate-400 hover:text-slate-200'
              }`}
            >
              {config.useOfflinePriors ? `Warm (${config.offlineHistoryDays}d)` : 'Cold (Day 1)'}
            </button>
          </div>

          {/* Menu Catalog Complexity Switch */}
          <div>
            <div className="flex items-center justify-between text-xs mb-1.5">
              <span className="text-slate-400">Menu Catalog</span>
              <span className="font-mono text-slate-300">
                {config.menuProfile === 'longtail_54' ? '54 SKUs · 9 cats' : '14 SKUs · 3 cats'}
              </span>
            </div>
            <div className="grid grid-cols-2 gap-1 bg-[#0D1119] p-1 rounded-md border border-[#1F2735]">
              {(
                [
                  { id: 'compact_14', label: '14 Core' },
                  { id: 'longtail_54', label: '54 Long-Tail' },
                ] as { id: MenuProfileId; label: string }[]
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onUpdateConfig({ menuProfile: opt.id })}
                  className={`py-1 text-xs font-mono rounded transition-colors ${
                    config.menuProfile === opt.id
                      ? 'bg-[#1D2636] text-amber-300 font-semibold'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* Adversarial Kitchen Physics & Messy POS Toggle */}
          <div>
            <div className="flex items-center justify-between text-xs mb-1.5">
              <span className="text-slate-400">Physics Realism</span>
              <span
                className={`font-mono ${
                  config.adversarialRealism ? 'text-rose-300' : 'text-slate-400'
                }`}
              >
                {config.adversarialRealism ? 'Adversarial POS' : 'Clean Spec'}
              </span>
            </div>
            <div className="grid grid-cols-2 gap-1 bg-[#0D1119] p-1 rounded-md border border-[#1F2735]">
              {(
                [
                  { val: false, label: 'Clean Model' },
                  { val: true, label: 'Adversarial POS' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.label}
                  type="button"
                  onClick={() => onUpdateConfig({ adversarialRealism: opt.val })}
                  className={`py-1 text-xs font-mono rounded transition-colors ${
                    config.adversarialRealism === opt.val
                      ? opt.val
                        ? 'bg-rose-500/20 text-rose-300 font-semibold'
                        : 'bg-[#1D2636] text-amber-300 font-semibold'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
            {config.adversarialRealism && (
              <div className="mt-1 text-[11px] font-mono text-slate-500 leading-snug">
                Messy POS cats · 4/4/3 servers · stn shocks · holds · batching
              </div>
            )}
          </div>

          {/* Pause Threshold Slider */}
          <div>
            <div className="flex items-center justify-between text-xs mb-1">
              <label htmlFor="pause-threshold" className="text-slate-400">
                Stop Online Threshold
              </label>
              <span className="font-mono tabular-nums text-slate-100">
                {config.pauseThresholdMin}m
              </span>
            </div>
            <input
              id="pause-threshold"
              type="range"
              min={16}
              max={40}
              step={1}
              value={config.pauseThresholdMin}
              onChange={(e) => onUpdateConfig({ pauseThresholdMin: Number(e.target.value) })}
              className="w-full"
            />
            <div className="flex justify-between text-[11px] font-mono text-slate-500 mt-0.5">
              <span>16m strict</span>
              <span>Resume ≤ {(config.pauseThresholdMin * config.resumeRatio).toFixed(0)}m</span>
              <span>40m loose</span>
            </div>
          </div>

          {/* Trigger Policy Selector */}
          <div>
            <label htmlFor="trigger-model" className="block text-xs text-slate-400 mb-1">
              Pause Gate Signal
            </label>
            <select
              id="trigger-model"
              value={config.triggerModel}
              onChange={(e) =>
                onUpdateConfig({ triggerModel: e.target.value as ThrottleTriggerModel })
              }
              className="w-full bg-[#0D1119] border border-[#1F2735] rounded-md px-2.5 py-1.5 text-xs text-slate-200 focus:outline-none focus:border-amber-500"
            >
              <option value="bayesian_p80">ReadyWindow P80 (Zero-Config)</option>
              <option value="bayesian_p50">ReadyWindow P50 Median</option>
              <option value="rolling_mean">Naive Rolling Mean</option>
              <option value="full_info_p80">Full-Info Staffing + Queue P80</option>
            </select>
          </div>

          {/* 3P Quoted Quantile */}
          <div>
            <div className="flex items-center justify-between text-xs mb-1.5">
              <span className="text-slate-400">3P / Pickup Quote Quantile</span>
              <span className="font-mono text-amber-400 uppercase">{config.quoteQuantile}</span>
            </div>
            <div className="grid grid-cols-4 gap-1 bg-[#0D1119] p-1 rounded-md border border-[#1F2735]">
              {(['p50', 'p70', 'p80', 'p90'] as const).map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => onUpdateConfig({ quoteQuantile: q })}
                  className={`py-1 text-xs font-mono uppercase rounded transition-colors ${
                    config.quoteQuantile === q
                      ? 'bg-[#1D2636] text-amber-300 font-semibold'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {q}
                </button>
              ))}
            </div>
          </div>
        </section>

        <div className="border-t border-[#1F2735]" />

        {/* Section 3: Demand, Channel Mix & Staffing Physics */}
        <section className="space-y-3.5">
          <h2 className="text-xs font-semibold text-slate-300 tracking-wide">
            Kitchen Physics &amp; Demand
          </h2>

          {/* Base Arrival Rate */}
          <div>
            <div className="flex items-center justify-between text-xs mb-1">
              <label htmlFor="arrival-rate" className="text-slate-400">
                Base Arrival Rate
              </label>
              <span className="font-mono tabular-nums text-slate-100">
                {config.baseArrivalRatePerHr} ord/hr
              </span>
            </div>
            <input
              id="arrival-rate"
              type="range"
              min={20}
              max={55}
              step={2}
              value={config.baseArrivalRatePerHr}
              onChange={(e) => onUpdateConfig({ baseArrivalRatePerHr: Number(e.target.value) })}
              className="w-full"
            />
          </div>

          {/* Rush Wave Burstiness */}
          <div>
            <div className="flex items-center justify-between text-xs mb-1">
              <label htmlFor="burst-intensity" className="text-slate-400">
                Rush Wave Burstiness
              </label>
              <span className="font-mono tabular-nums text-slate-100">
                {config.burstIntensity.toFixed(1)}×
              </span>
            </div>
            <input
              id="burst-intensity"
              type="range"
              min={1.0}
              max={3.4}
              step={0.1}
              value={config.burstIntensity}
              onChange={(e) => onUpdateConfig({ burstIntensity: Number(e.target.value) })}
              className="w-full"
            />
          </div>

          {/* Online / 3P Share */}
          <div>
            <div className="flex items-center justify-between text-xs mb-1">
              <label htmlFor="online-share" className="text-slate-400">
                3P Delivery + Pickup Share
              </label>
              <span className="font-mono tabular-nums text-slate-100">
                {Math.round(config.onlineShare * 100)}%
              </span>
            </div>
            <input
              id="online-share"
              type="range"
              min={20}
              max={85}
              step={5}
              value={Math.round(config.onlineShare * 100)}
              onChange={(e) => onUpdateConfig({ onlineShare: Number(e.target.value) / 100 })}
              className="w-full"
            />
          </div>

          {/* Staffing / Throughput Shift */}
          <div>
            <div className="flex items-center justify-between text-xs mb-1">
              <label htmlFor="staff-drop" className="text-slate-400">
                Mid-Shift Throughput (s_t)
              </label>
              <span
                className={`font-mono tabular-nums ${
                  config.shiftDropFactor < 0.75
                    ? 'text-rose-400'
                    : config.shiftDropFactor < 0.95
                      ? 'text-amber-400'
                      : 'text-emerald-400'
                }`}
              >
                {Math.round(config.shiftDropFactor * 100)}%
              </span>
            </div>
            <input
              id="staff-drop"
              type="range"
              min={45}
              max={115}
              step={5}
              value={Math.round(config.shiftDropFactor * 100)}
              onChange={(e) => onUpdateConfig({ shiftDropFactor: Number(e.target.value) / 100 })}
              className="w-full"
            />
          </div>

          {/* Kitchen & KDS Noise */}
          <div className="pt-2 border-t border-[#1F2735] space-y-3">
            <h3 className="text-xs font-semibold text-slate-300 tracking-wide">
              Kitchen &amp; KDS Noise
            </h3>

            {/* Cook Variance Multiplier */}
            <div>
              <div className="flex items-center justify-between text-xs mb-1">
                <label htmlFor="cook-noise" className="text-slate-400">
                  Cook Variance (CV)
                </label>
                <span className="font-mono tabular-nums text-slate-100">
                  {config.cookNoiseMultiplier.toFixed(1)}×
                </span>
              </div>
              <input
                id="cook-noise"
                type="range"
                min={0.8}
                max={1.8}
                step={0.1}
                value={config.cookNoiseMultiplier}
                onChange={(e) => onUpdateConfig({ cookNoiseMultiplier: Number(e.target.value) })}
                className="w-full"
              />
              <div className="flex justify-between text-[11px] font-mono text-slate-500 mt-0.5">
                <span>0.8× QSR</span>
                <span>1.2× Casual</span>
                <span>1.8× Scratch</span>
              </div>
            </div>

            {/* Refire / Anomaly Rate */}
            <div>
              <div className="flex items-center justify-between text-xs mb-1">
                <label htmlFor="refire-rate" className="text-slate-400">
                  Refire / Dropped-Plate Rate
                </label>
                <span
                  className={`font-mono tabular-nums ${
                    config.refireRate >= 0.05 ? 'text-rose-400' : 'text-slate-100'
                  }`}
                >
                  {Math.round(config.refireRate * 100)}%
                </span>
              </div>
              <input
                id="refire-rate"
                type="range"
                min={0}
                max={12}
                step={1}
                value={Math.round(config.refireRate * 100)}
                onChange={(e) => onUpdateConfig({ refireRate: Number(e.target.value) / 100 })}
                className="w-full"
              />
            </div>

            {/* Late / Batch KDS Bump Noise Rate */}
            <div>
              <div className="flex items-center justify-between text-xs mb-1">
                <label htmlFor="kds-noise" className="text-slate-400">
                  Late / Batch KDS Bumps
                </label>
                <span
                  className={`font-mono tabular-nums ${
                    config.kdsBumpNoiseRate >= 0.12 ? 'text-amber-400' : 'text-slate-100'
                  }`}
                >
                  {Math.round(config.kdsBumpNoiseRate * 100)}%
                </span>
              </div>
              <input
                id="kds-noise"
                type="range"
                min={0}
                max={25}
                step={1}
                value={Math.round(config.kdsBumpNoiseRate * 100)}
                onChange={(e) => onUpdateConfig({ kdsBumpNoiseRate: Number(e.target.value) / 100 })}
                className="w-full"
              />
              <div className="flex justify-between text-[11px] font-mono text-slate-500 mt-0.5">
                <span>0% Clean</span>
                <span>Right-Tail Forgotten Bumps</span>
              </div>
            </div>

            {/* Premature KDS Gaming Rate */}
            <div>
              <div className="flex items-center justify-between text-xs mb-1">
                <label htmlFor="kds-premature" className="text-slate-400">
                  Premature KDS Gaming
                </label>
                <span
                  className={`font-mono tabular-nums ${
                    config.prematureBumpRate >= 0.06 ? 'text-violet-300' : 'text-slate-100'
                  }`}
                >
                  {Math.round(config.prematureBumpRate * 100)}%
                </span>
              </div>
              <input
                id="kds-premature"
                type="range"
                min={0}
                max={18}
                step={1}
                value={Math.round(config.prematureBumpRate * 100)}
                onChange={(e) =>
                  onUpdateConfig({ prematureBumpRate: Number(e.target.value) / 100 })
                }
                className="w-full"
              />
              <div className="flex justify-between text-[11px] font-mono text-slate-500 mt-0.5">
                <span>0% Honest</span>
                <span>Left-Tail Early Screen Clears</span>
              </div>
            </div>
          </div>

          {/* Order Horizon & Seed */}
          <div className="grid grid-cols-2 gap-2.5 pt-2 border-t border-[#1F2735]">
            <div>
              <label htmlFor="order-horizon" className="block text-[11px] text-slate-400 mb-1">
                Order Count
              </label>
              <select
                id="order-horizon"
                value={config.totalProspectiveOrders}
                onChange={(e) =>
                  onUpdateConfig({ totalProspectiveOrders: Number(e.target.value) })
                }
                className="w-full bg-[#0D1119] border border-[#1F2735] rounded-md px-2 py-1.5 text-xs font-mono tabular-nums text-slate-200 focus:outline-none focus:border-amber-500"
              >
                <option value={120}>120 orders</option>
                <option value={180}>180 orders</option>
                <option value={210}>210 orders</option>
                <option value={260}>260 orders</option>
                <option value={320}>320 orders</option>
              </select>
            </div>
            <div>
              <label htmlFor="sim-seed" className="block text-[11px] text-slate-400 mb-1">
                Seed
              </label>
              <div className="flex items-center gap-1">
                <input
                  id="sim-seed"
                  type="number"
                  value={config.seed}
                  onChange={(e) =>
                    onUpdateConfig({ seed: Math.max(1, Number(e.target.value) || 1) })
                  }
                  className="w-full bg-[#0D1119] border border-[#1F2735] rounded-md px-2 py-1.5 text-xs font-mono tabular-nums text-slate-200 focus:outline-none focus:border-amber-500"
                />
                <button
                  type="button"
                  title="New deterministic seed"
                  aria-label="Randomize seed"
                  onClick={() =>
                    onUpdateConfig({ seed: ((config.seed * 1664525 + 1013904223) % 9000) + 1000 })
                  }
                  className="p-1.5 bg-[#0D1119] border border-[#1F2735] rounded-md text-slate-400 hover:text-slate-100 hover:border-slate-600 transition-colors shrink-0"
                >
                  <Shuffle className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>
        </section>
      </div>

      {/* Anchored Playback & Service Clock Scrubber */}
      <div className="p-4 border-t border-[#1F2735] bg-[#0D1119] space-y-2.5">
        <div className="flex items-center justify-between text-xs">
          <span className="text-slate-400">Service Clock</span>
          <span className="font-mono tabular-nums text-slate-100 font-medium">
            {formatServiceClock(currentTimeMin)}{' '}
            <span className="text-slate-500">/ {formatServiceClock(serviceEndMin)}</span>
          </span>
        </div>

        <input
          type="range"
          aria-label="Scrub service clock"
          min={0}
          max={Math.max(1, Math.ceil(serviceEndMin))}
          step={0.5}
          value={currentTimeMin}
          onChange={(e) => onScrubTime(Number(e.target.value))}
          className="w-full"
        />

        <div className="flex items-center justify-between gap-2 pt-0.5">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={onTogglePlay}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md bg-amber-500 text-[#090C12] hover:bg-amber-400 transition-colors whitespace-nowrap shrink-0"
            >
              {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
              {isPlaying ? 'Pause' : 'Play'}
            </button>
            <button
              type="button"
              onClick={onResetPlayback}
              title="Reset clock to start"
              aria-label="Reset service clock"
              className="p-1.5 rounded-md border border-[#1F2735] text-slate-400 hover:text-slate-100 hover:border-slate-600 transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="flex items-center gap-0.5 bg-[#111620] p-0.5 rounded border border-[#1F2735]">
            {[2, 8, 25].map((spd) => (
              <button
                key={spd}
                type="button"
                onClick={() => onSetPlaybackSpeed(spd)}
                className={`px-2 py-1 text-[11px] font-mono tabular-nums rounded transition-colors ${
                  playbackSpeed === spd
                    ? 'bg-[#1D2636] text-amber-300'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {spd}×
              </button>
            ))}
          </div>
        </div>
      </div>
    </aside>
  );
}
