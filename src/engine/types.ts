/**
 * Strict domain types for ReadyWindow.
 * Enforces an explicit information boundary between:
 *  - Observable POS / KDS event stream (Tier A/B: Naive & Zero-Config Bayesian)
 *  - Privileged Live Kitchen Telemetry & Ground Truth (Tier C: Full-Info & Oracle)
 */

export type StationId = 'grill' | 'fryer' | 'cold';

export type OrderChannel = 'delivery_3p' | 'pickup_online' | 'dine_in';

export type DeliveryPlatform = 'DoorDash' | 'UberEats' | 'Direct Online' | 'Dine-In';

export type ModelId =
  | 'static'
  | 'rolling_mean'
  | 'item_sum'
  | 'bayesian_queue'
  | 'full_info_staffing'
  | 'oracle';

export type InformationTier = 'naive' | 'zero_config' | 'full_info';

export type ThrottleTriggerModel =
  | 'bayesian_p80'
  | 'bayesian_p50'
  | 'rolling_mean'
  | 'full_info_p80';

export interface ModelMeta {
  id: ModelId;
  name: string;
  shortName: string;
  tier: InformationTier;
  tierLabel: string;
  color: string;
  strokeDash?: string;
  description: string;
  inputsSummary: string;
}

/** Static menu metadata observable by ALL estimators (no prep times included). */
export interface MenuItemStatic {
  id: string;
  name: string;
  categoryId: string;
  categoryName: string;
  station: StationId;
  popularityWeight: number;
}

/** Static modifier metadata observable by ALL estimators (no hidden deltas). */
export interface ModifierStatic {
  id: string;
  name: string;
  appliesToStations: StationId[];
  frequency: number;
}

/** Hidden ground-truth parameters used ONLY by simulator & Oracle. */
export interface MenuItemGroundTruth extends MenuItemStatic {
  trueMeanMin: number;
  trueCv: number;
  /** Nominal configured recipe table time (realistic 10-15% drift for Full-Info Parametric). */
  nominalRecipeMin: number;
}

/** Hidden modifier ground-truth effects used ONLY by simulator & Oracle. */
export interface ModifierGroundTruth extends ModifierStatic {
  trueAddMin: number;
  nominalAddMin: number;
}

export interface OrderLineItem {
  itemId: string;
  categoryId: string;
  station: StationId;
  quantity: number;
  modifiers: string[];
}

/** TIER A/B OBSERVABLE POS ARRIVAL EVENT (only data visible at prediction time). */
export interface PosOrderArrival {
  orderId: string;
  orderNumber: number;
  arrivedAtMin: number;
  channel: OrderChannel;
  platform: DeliveryPlatform;
  items: OrderLineItem[];
}

/** TIER A/B OBSERVABLE POS BUMP EVENT (observed only once order finishes). */
export interface PosOrderBump {
  orderId: string;
  completedAtMin: number;
  actualDurationMin: number;
}

export interface PosEventLogEntry {
  eventType: 'order_arrived' | 'order_bumped' | 'online_paused' | 'online_resumed' | 'online_throttled';
  timestampMin: number;
  orderId?: string;
  channel?: OrderChannel;
  platform?: DeliveryPlatform;
  detail: string;
}

/** TIER C PRIVILEGED SNAPSHOT (ONLY accessible to Full-Info Staffing & Oracle models). */
export interface FullInfoTelemetrySnapshot {
  timestampMin: number;
  trueSpeedMultiplier: number;
  stationSpeedMultiplier?: Record<StationId, number>;
  stationQueueWaitMin: Record<StationId, number>;
  stationActiveCount: Record<StationId, number>;
  stationServers: Record<StationId, number>;
}

/** Predictive distribution output produced by each model at arrival time. */
export interface OrderForecast {
  modelId: ModelId;
  pointMin: number; // median / P50 or point estimate
  p50: number;
  p70: number;
  p80: number;
  p90: number;
  p95: number;
  meanMin: number;
  sdMin: number;
  /** Optional diagnostic decomposition (populated by Bayesian + Queue and Full-Info). */
  diagnostics?: {
    inferredQueueWaitMin: number;
    inferredPrepBottleneckMin: number;
    inferredPassMin: number;
    inferredSpeed: number;
    inferredSpeedLow: number;
    inferredSpeedHigh: number;
    governingStation: StationId;
    epistemicSdMin: number;
    aleatoricSdMin: number;
  };
}

/** Ground-truth station breakdown for post-hoc forensic inspection. */
export interface GroundTruthOrderTrace {
  stationWaitMin: Record<StationId, number>;
  stationPrepMin: Record<StationId, number>;
  stationFinishRelMin: Record<StationId, number>;
  governingStation: StationId;
  passHandoffMin: number;
  totalDurationMin: number;
  trueSpeedAtArrival: number;
  trueSpeedAvgDuringCook: number;
  activeBacklogAtArrival: number;
  itemTrueSumMin: number;
  modifierTrueAddMin: number;
  /** Operational anomaly added during cook (e.g. refire / dropped plate). */
  refireAddedMin: number;
  /** Unobserved free-text POS kitchen note, allergy prep, or dine-in coursing hold. */
  unobservedNoteHoldMin: number;
  /** Corrupted KDS bump error observed by POS (+ late/forgotten, - premature screen gaming). */
  kdsBumpDelayMin: number;
  /** True if ticket was batch-bumped alongside another ticket (<15s apart). */
  kdsWasBatchBumped: boolean;
  /** True if cook bumped the KDS screen early before food actually finished cooking. */
  kdsWasPrematureBump: boolean;
  /** Observed POS bump duration (true duration + kdsBumpDelayMin). */
  observedPosDurationMin: number;
}

/** Decomposition of (actualDurationMin - bayesianP50) into operational root causes. */
export interface ForensicErrorAttribution {
  totalResidualMin: number;
  staffingShiftErrorMin: number;
  queueBurstErrorMin: number;
  itemModUncertaintyMin: number;
  irreducibleNoiseMin: number;
  primaryCause: 'Staffing / Speed Shift' | 'Arrival Burst / Queue' | 'Item & Modifier Cold-Start' | 'Cooking Variance' | 'On Target';
  narrative: string;
}

/** Complete evaluated record for an accepted order. */
export interface EnrichedOrderRecord {
  orderId: string;
  orderNumber: number;
  arrivedAtMin: number;
  completedAtMin: number;
  actualDurationMin: number;
  channel: OrderChannel;
  platform: DeliveryPlatform;
  items: OrderLineItem[];
  /** Quote published to 3P / pickup customer at arrival (driven by active quote policy). */
  publishedQuoteMin: number;
  /** Positive = courier waited / late; Negative = food sat cold on rack. */
  quoteSignedErrorMin: number;
  courierWaitMin: number;
  coldHoldMin: number;
  isLateAtQuote: boolean;
  forecasts: Record<ModelId, OrderForecast>;
  groundTruth: GroundTruthOrderTrace;
  attribution: ForensicErrorAttribution;
}

export interface ThrottledOrderRecord {
  orderId: string;
  arrivedAtMin: number;
  channel: OrderChannel;
  platform: DeliveryPlatform;
  items: OrderLineItem[];
  triggerQuoteMin: number;
  thresholdMin: number;
  reason: string;
}

export interface PauseWindow {
  startMin: number;
  endMin: number;
  triggerQuoteAtStartMin: number;
  ordersDiverted: number;
}

export interface ThroughputPoint {
  timeMin: number;
  trueSpeed: number;
  inferredSpeed: number;
  inferredSpeedLow: number;
  inferredSpeedHigh: number;
  activeBacklog: number;
  liveBayesianP80Min: number;
  liveBayesianP50Min: number;
  liveRollingMeanMin: number;
  liveFullInfoP80Min: number;
  isOnlinePaused: boolean;
}

export interface ConvergencePoint {
  orderIndex: number;
  timeMin: number;
  rollingMae: Record<ModelId, number>;
  cumulativeMae: Record<ModelId, number>;
}

export interface CalibrationBin {
  nominal: number; // 0.5, 0.7, 0.8, 0.9, 0.95
  label: string;
  empirical: Record<ModelId, number>;
}

export interface PosteriorRecoveryRow {
  kind: 'item' | 'modifier' | 'batching';
  id: string;
  name: string;
  categoryOrStation: string;
  observations: number;
  trueMeanMin: number;
  inferredMeanMin: number;
  ciLowMin: number;
  ciHighMin: number;
  absErrorMin: number;
  priorMeanMin: number;
  /** Unit label for display ('min' for items/modifiers, 'ratio' for batching beta_s). */
  unit?: 'min' | 'ratio';
}

export interface BenchmarkMetrics {
  modelId: ModelId;
  maeMin: number;
  rmseMin: number;
  p95LateMin: number;
  meanLateWhenLateMin: number;
  meanColdHoldAtP50Min: number;
  meanColdHoldAtP80Min: number;
  onTimeAtP50Pct: number;
  onTimeAtP80Pct: number;
  onTimeAtP90Pct: number;
  p80CalibrationErrorPct: number;
  /** % of (Rolling Mean MAE -> Oracle MAE) closed by this model. */
  oracleGapRecoveredPct: number;
  /** MAE specifically during staffing-drop transition window (first 15 orders after drop). */
  shiftShockMaeMin: number;
  /** MAE specifically on online/3P orders. */
  offPremiseMaeMin: number;
}

export interface ParetoPoint {
  quantileLabel: string;
  quantileValue: number;
  lateRatePct: number;
  meanColdHoldMin: number;
  meanLateMin: number;
  compositeCost: number;
}

export interface ThrottleCounterfactualResult {
  policyId: 'none' | 'rolling_mean' | 'bayesian_p80' | 'full_info_p80';
  label: string;
  tierLabel: string;
  onlineDemandTotal: number;
  onlineAccepted: number;
  onlineThrottled: number;
  onlineRetainedPct: number;
  totalPauseMin: number;
  pauseWindowCount: number;
  offPremiseAvgDurationMin: number;
  offPremiseP95DurationMin: number;
  offPremiseLateRatePct: number;
  offPremiseAvgCourierWaitMin: number;
  dineInAvgDurationMin: number;
  dineInP95DurationMin: number;
  maxBacklogTickets: number;
  maxDurationMin: number;
}

export type ScenarioPresetId =
  | 'friday_3p_rush'
  | 'adversarial_pos'
  | 'cook_walkout'
  | 'messy_kds_night'
  | 'cold_start'
  | 'modifier_heavy'
  | 'normal_service';

export interface SimulationConfig {
  presetId: ScenarioPresetId;
  seed: number;
  totalProspectiveOrders: number;
  baseArrivalRatePerHr: number;
  onlineShare: number; // fraction of orders that are 3P delivery + online pickup (0.2 - 0.85)
  burstIntensity: number; // multiplier on arrival rate during burst window (1.0 - 3.5)
  burstStartFrac: number; // 0 - 1 of service timeline
  burstEndFrac: number;
  shiftDropFactor: number; // cook speed multiplier during staffing shift (0.45 - 1.15)
  shiftDropStartFrac: number;
  shiftDropEndFrac: number;
  modifierIntensity: number; // multiplier on modifier attachment rate (0.5 - 2.2)
  /** Multiplier on LogNormal cooking CV (0.8 = standardized QSR, 1.6+ = scratch kitchen) */
  cookNoiseMultiplier: number;
  /** Probability of a heavy-tailed refire / dropped-plate anomaly (0 - 0.12) */
  refireRate: number;
  /** Probability of messy human KDS late/batch bump corruption (0 - 0.25) */
  kdsBumpNoiseRate: number;
  /** Probability of premature KDS bump ("gaming the ticket-time screen", left-tail corruption) */
  prematureBumpRate: number;
  /**
   * Adversarial Realism / Model Mis-Specification mode:
   * Enables mismatched physical server counts, diner-facing noisy POS categories + ~15% misrouted stations,
   * station-specific bottlenecks, item×modifier interactions, unobserved free-text/coursing holds, and cross-ticket batching.
   */
  adversarialRealism: boolean;
  /** Active Online Intake Pause Guardrail */
  throttleEnabled: boolean;
  pauseThresholdMin: number;
  resumeRatio: number; // e.g., 0.85
  triggerModel: ThrottleTriggerModel;
  /** Published quote quantile used for 3P / pickup orders */
  quoteQuantile: 'p50' | 'p70' | 'p80' | 'p90';
  /** Menu complexity profile: 14-item core menu vs. 54-item realistic long-tail POS menu */
  menuProfile: MenuProfileId;
  /** Whether the live online estimator initializes from offline joint Bayesian priors (Warm Start) or Day-1 Cold Start */
  useOfflinePriors: boolean;
  /** Days of historical POS logs used by the offline joint Bayesian model */
  offlineHistoryDays: OfflineHistoryDays;
}

export type MenuProfileId = 'compact_14' | 'longtail_54';

export type OfflineHistoryDays = 3 | 7 | 14 | 30;

export interface OfflineParameterPosterior {
  kind: 'item' | 'modifier' | 'batching';
  id: string;
  name: string;
  categoryOrStation: string;
  unit: 'min' | 'ratio';
  observations: number;
  priorMean: number;
  priorSd: number;
  rawEmpiricalMean: number | null;
  posteriorMean: number;
  posteriorSd: number;
  ciLow: number;
  ciHigh: number;
  trueValue: number;
  absError: number;
  insideCi90: boolean;
}

export interface OfflineResidualPoint {
  orderId: string;
  governingStation: StationId;
  predictedActiveMin: number;
  observedPosActiveMin: number;
  trueActiveMin: number;
  studentTWeight: number;
  anomalyKind: 'clean' | 'refire' | 'kds_late' | 'kds_premature';
}

export interface OfflinePriorBundle {
  historyDays: OfflineHistoryDays;
  trainingTickets: number;
  inferredCv: number;
  categoryMeans: Record<string, number>;
  categoryVars: Record<string, number>;
  items: Record<string, { mean: number; variance: number; observations: number }>;
  modifiers: Record<string, { mean: number; variance: number; observations: number }>;
  batchBeta: Record<StationId, { mean: number; variance: number; observations: number }>;
}

export interface OfflineModelMetrics {
  totalHistoricalTickets: number;
  trainTickets: number;
  holdoutTickets: number;
  temporalHoldoutDays: number;
  solverIterations: number;
  fitTimeMs: number;
  itemMaeMin: number;
  itemRmseMin: number;
  longTailItemCount: number;
  longTailBayesMaeMin: number;
  longTailRawMaeMin: number;
  missingRawItemsCount: number;
  modifierMaeMin: number;
  batchBetaMaePp: number;
  ci90CoveragePct: number;
  holdoutCleanMaeMin: number;
  holdoutRawUnpooledMaeMin: number;
  inferredCv: number;
  trueAvgCv: number;
  trueAnomaliesInTrain: number;
  prematureBumpsInTrain: number;
  flaggedDownweightedInTrain: number;
  outlierRecallPct: number;
  outlierPrecisionPct: number;
}

export interface OfflineModelReport {
  seed: number;
  menuProfile: MenuProfileId;
  historyDays: OfflineHistoryDays;
  cookNoiseMultiplier: number;
  refireRate: number;
  kdsBumpNoiseRate: number;
  prematureBumpRate: number;
  adversarialRealism: boolean;
  priorBundle: OfflinePriorBundle;
  parameters: OfflineParameterPosterior[];
  residuals: OfflineResidualPoint[];
  metrics: OfflineModelMetrics;
  /** Top posterior parameter correlation pairs from Laplace Hessian inverse */
  topCorrelations: { paramA: string; paramB: string; corr: number }[];
}

export interface NoiseDiagnosticsSummary {
  refireCount: number;
  corruptedBumpCount: number;
  batchBumpCount: number;
  prematureBumpCount: number;
  unobservedNoteCount: number;
  robustDownweightedCount: number;
}

export interface SimulationBundle {
  config: SimulationConfig;
  serviceEndMin: number;
  burstWindowMin: [number, number];
  shiftDropWindowMin: [number, number];
  orders: EnrichedOrderRecord[];
  throttledOrders: ThrottledOrderRecord[];
  pauseWindows: PauseWindow[];
  posEventLog: PosEventLogEntry[];
  throughputSeries: ThroughputPoint[];
  convergenceSeries: ConvergencePoint[];
  calibrationBins: CalibrationBin[];
  posteriorSnapshot: PosteriorRecoveryRow[];
  benchmarks: Record<ModelId, BenchmarkMetrics>;
  throttleCounterfactuals: ThrottleCounterfactualResult[];
  noiseDiagnostics: NoiseDiagnosticsSummary;
}
