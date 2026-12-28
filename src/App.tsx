import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BenchmarksView } from './components/BenchmarksView';
import { LiveDispatchView } from './components/LiveDispatchView';
import { MethodologyView } from './components/MethodologyView';
import { OfflineModelView } from './components/OfflineModelView';
import { ParameterRail } from './components/ParameterRail';
import { QuoteThrottleView } from './components/QuoteThrottleView';
import { TracesView } from './components/TracesView';
import { fitOfflineJointBayesianModel } from './engine/offlineBayesian';
import { SCENARIO_PRESETS } from './engine/scenarios';
import { runSimulationBundle } from './engine/simulator';
import type { ModelId, ScenarioPresetId, SimulationConfig } from './engine/types';
import { buildTraceJson, triggerFileDownload } from './utils/format';

type WorkbenchTab =
  | 'offline_model'
  | 'live_dispatch'
  | 'benchmarks'
  | 'quote_throttle'
  | 'traces'
  | 'production';

const NAV_TABS: { id: WorkbenchTab; label: string }[] = [
  { id: 'offline_model', label: 'Offline Model' },
  { id: 'live_dispatch', label: 'Live Dispatch' },
  { id: 'benchmarks', label: 'Benchmarks' },
  { id: 'quote_throttle', label: 'Quote & Throttle' },
  { id: 'traces', label: 'Traces' },
  { id: 'production', label: 'Production' },
];

export default function App() {
  const [activeTab, setActiveTab] = useState<WorkbenchTab>('offline_model');
  const [config, setConfig] = useState<SimulationConfig>(() => ({
    ...SCENARIO_PRESETS.friday_3p_rush.config,
  }));

  // Phase 1: Offline Joint Hierarchical Bayesian Fit on multi-day historical POS corpus
  const offlineReport = useMemo(
    () =>
      fitOfflineJointBayesianModel({
        seed: config.seed,
        historyDays: config.offlineHistoryDays,
        menuProfile: config.menuProfile,
        cookNoiseMultiplier: config.cookNoiseMultiplier,
        refireRate: config.refireRate,
        kdsBumpNoiseRate: config.kdsBumpNoiseRate,
        prematureBumpRate: config.prematureBumpRate,
        adversarialRealism: config.adversarialRealism,
      }),
    [
      config.seed,
      config.offlineHistoryDays,
      config.menuProfile,
      config.cookNoiseMultiplier,
      config.refireRate,
      config.kdsBumpNoiseRate,
      config.prematureBumpRate,
      config.adversarialRealism,
    ],
  );

  // Phase 2: Online dinner-shift simulation (Cold-Start vs. Warm-Start with Offline Priors)
  const coldBundle = useMemo(
    () => runSimulationBundle({ ...config, useOfflinePriors: false }),
    [config],
  );
  const warmBundle = useMemo(
    () =>
      runSimulationBundle(
        { ...config, useOfflinePriors: true },
        offlineReport.priorBundle,
      ),
    [config, offlineReport.priorBundle],
  );
  const bundle = config.useOfflinePriors ? warmBundle : coldBundle;

  // Playback & service clock state (start at end of service so full shift is immediately inspectable)
  const [currentTimeMin, setCurrentTimeMin] = useState<number>(() => bundle.serviceEndMin);
  const [isPlaying, setIsPlaying] = useState(false);
  const [playbackSpeed, setPlaybackSpeed] = useState(8);

  // Selected order for Forensic Inspector (default to a late 3P order for immediate insight)
  const [selectedOrderId, setSelectedOrderId] = useState<string>(() => {
    const interesting =
      bundle.orders.find((o) => o.isLateAtQuote && o.channel === 'delivery_3p' && o.orderNumber > 30) ??
      bundle.orders.find((o) => o.isLateAtQuote) ??
      bundle.orders[0];
    return interesting?.orderId ?? '';
  });

  // Shared benchmark visibility toggles across charts
  const [visibleModels, setVisibleModels] = useState<Record<ModelId, boolean>>({
    static: false,
    rolling_mean: true,
    item_sum: true,
    bayesian_queue: true,
    full_info_staffing: true,
    oracle: true,
  });

  // Asymmetric late-vs-cold cost weight (lambda)
  const [lateCostWeight, setLateCostWeight] = useState<number>(3.0);

  // Keep selectedOrderId & clock clamped cleanly whenever simulation bundle changes
  useEffect(() => {
    setCurrentTimeMin((prev) =>
      prev <= 0.1 || prev > bundle.serviceEndMin ? bundle.serviceEndMin : prev,
    );
    setSelectedOrderId((prev) => {
      if (bundle.orders.some((o) => o.orderId === prev)) return prev;
      const interesting =
        bundle.orders.find(
          (o) => o.isLateAtQuote && o.channel === 'delivery_3p' && o.orderNumber > 25,
        ) ??
        bundle.orders.find((o) => o.isLateAtQuote) ??
        bundle.orders[0];
      return interesting?.orderId ?? '';
    });
  }, [bundle]);

  // Smooth requestAnimationFrame service-clock playback
  const lastFrameRef = useRef<number | null>(null);
  useEffect(() => {
    if (!isPlaying) {
      lastFrameRef.current = null;
      return;
    }

    let rafId = 0;
    const tick = (ts: number) => {
      if (lastFrameRef.current === null) {
        lastFrameRef.current = ts;
      }
      const dtSec = Math.min(0.1, (ts - lastFrameRef.current) / 1000);
      lastFrameRef.current = ts;

      setCurrentTimeMin((prev) => {
        const next = prev + dtSec * playbackSpeed;
        if (next >= bundle.serviceEndMin) {
          setIsPlaying(false);
          return bundle.serviceEndMin;
        }
        return next;
      });
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [isPlaying, playbackSpeed, bundle.serviceEndMin]);

  const handleSelectPreset = useCallback((presetId: ScenarioPresetId) => {
    setIsPlaying(false);
    setConfig((prev) => {
      const presetCfg = SCENARIO_PRESETS[presetId].config;
      const isAdversarialPreset = presetId === 'adversarial_pos';
      return {
        ...presetCfg,
        useOfflinePriors:
          presetId === 'cold_start'
            ? false
            : isAdversarialPreset
              ? true
              : prev.useOfflinePriors,
        offlineHistoryDays: prev.offlineHistoryDays,
        menuProfile: isAdversarialPreset ? presetCfg.menuProfile : prev.menuProfile,
      };
    });
    setCurrentTimeMin(9999);
  }, []);

  const handleUpdateConfig = useCallback((patch: Partial<SimulationConfig>) => {
    setConfig((prev) => ({ ...prev, ...patch }));
  }, []);

  const handleTogglePlay = useCallback(() => {
    setIsPlaying((playing) => {
      if (!playing && currentTimeMin >= bundle.serviceEndMin - 0.5) {
        setCurrentTimeMin(0);
      }
      return !playing;
    });
  }, [currentTimeMin, bundle.serviceEndMin]);

  const handleResetPlayback = useCallback(() => {
    setIsPlaying(false);
    setCurrentTimeMin(0);
  }, []);

  const handleScrubTime = useCallback((t: number) => {
    setIsPlaying(false);
    setCurrentTimeMin(t);
  }, []);

  const handleToggleModel = useCallback((modelId: ModelId) => {
    setVisibleModels((prev) => {
      const next = { ...prev, [modelId]: !prev[modelId] };
      if (!Object.values(next).some(Boolean)) return prev;
      return next;
    });
  }, []);

  const handleHeaderExport = useCallback(() => {
    const json = buildTraceJson(bundle);
    const filename = `readywindow_${bundle.config.presetId}_seed${bundle.config.seed}.json`;
    triggerFileDownload(filename, json, 'application/json');
  }, [bundle]);

  return (
    <div className="min-h-screen bg-[#090C12] text-[#F1F5F9] flex flex-col">
      {/* Strict 3-Zone Top Bar Contract: [Brand] — [single-line nav links] — [1 primary CTA] */}
      <header className="sticky top-0 z-30 h-14 bg-[#0D1119]/95 backdrop-blur border-b border-[#1F2735] px-5 flex items-center justify-between gap-6">
        <a
          href="#top"
          onClick={(e) => {
            e.preventDefault();
            setActiveTab('offline_model');
          }}
          className="text-base font-semibold tracking-tight text-slate-100 whitespace-nowrap shrink-0"
        >
          ReadyWindow
        </a>

        <nav aria-label="Workbench views" className="flex items-center gap-5 overflow-x-auto">
          {NAV_TABS.map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`h-14 inline-flex items-center text-sm font-medium border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'border-amber-500 text-slate-100'
                    : 'border-transparent text-slate-400 hover:text-slate-200'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </nav>

        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={handleHeaderExport}
            className="px-4 py-2 text-xs font-semibold rounded-md bg-amber-500 text-[#090C12] hover:bg-amber-400 transition-colors whitespace-nowrap shrink-0"
          >
            Export JSON
          </button>
        </div>
      </header>

      {/* Main Split Console: Left Parameter Rail + Right Tabbed Viewport */}
      <div className="flex-1 flex flex-col lg:flex-row min-h-0">
        <ParameterRail
          config={config}
          onSelectPreset={handleSelectPreset}
          onUpdateConfig={handleUpdateConfig}
          currentTimeMin={Math.min(currentTimeMin, bundle.serviceEndMin)}
          serviceEndMin={bundle.serviceEndMin}
          isPlaying={isPlaying}
          playbackSpeed={playbackSpeed}
          onTogglePlay={handleTogglePlay}
          onSetPlaybackSpeed={setPlaybackSpeed}
          onScrubTime={handleScrubTime}
          onResetPlayback={handleResetPlayback}
        />

        <main className="flex-1 min-w-0 p-4 lg:p-5 overflow-y-auto">
          <div className="max-w-[1280px] mx-auto">
            {activeTab === 'offline_model' && (
              <OfflineModelView
                config={config}
                report={offlineReport}
                coldBundle={coldBundle}
                warmBundle={warmBundle}
                useOfflinePriors={config.useOfflinePriors}
                onChangeHistoryDays={(days) => handleUpdateConfig({ offlineHistoryDays: days })}
                onChangeMenuProfile={(menuProfile) => handleUpdateConfig({ menuProfile })}
                onToggleAdversarialRealism={(adversarialRealism) =>
                  handleUpdateConfig({ adversarialRealism })
                }
                onToggleUseOfflinePriors={(enabled) =>
                  handleUpdateConfig({ useOfflinePriors: enabled })
                }
                onSelectConfigPoint={(menuProfile, historyDays) => {
                  if (historyDays === 0) {
                    handleUpdateConfig({ menuProfile, useOfflinePriors: false });
                  } else {
                    handleUpdateConfig({
                      menuProfile,
                      offlineHistoryDays: historyDays,
                      useOfflinePriors: true,
                    });
                  }
                }}
                onNavigateTab={setActiveTab}
              />
            )}

            {activeTab === 'live_dispatch' && (
              <LiveDispatchView
                bundle={bundle}
                currentTimeMin={Math.min(currentTimeMin, bundle.serviceEndMin)}
                selectedOrderId={selectedOrderId}
                onSelectOrder={setSelectedOrderId}
                onScrubTime={handleScrubTime}
              />
            )}

            {activeTab === 'benchmarks' && (
              <BenchmarksView
                bundle={bundle}
                visibleModels={visibleModels}
                onToggleModel={handleToggleModel}
              />
            )}

            {activeTab === 'quote_throttle' && (
              <QuoteThrottleView
                bundle={bundle}
                lateCostWeight={lateCostWeight}
                onChangeLateCostWeight={setLateCostWeight}
                onApplyRecommendedQuantile={(q) => {
                  handleUpdateConfig({ quoteQuantile: q });
                  setActiveTab('live_dispatch');
                }}
                onUpdatePauseThreshold={(min) =>
                  handleUpdateConfig({ pauseThresholdMin: min, throttleEnabled: true })
                }
              />
            )}

            {activeTab === 'traces' && <TracesView bundle={bundle} />}

            {activeTab === 'production' && (
              <MethodologyView
                bundle={bundle}
                offlineReport={offlineReport}
                onNavigateTab={setActiveTab}
              />
            )}
          </div>
        </main>
      </div>
    </div>
  );
}
