import {
  AdditiveItemSumEstimator,
  FullInfoStaffingQueueEstimator,
  ReadyWindowBayesianEstimator,
  RollingMeanEstimator,
  StaticQuoteEstimator,
  TheoreticalOracleEstimator,
} from './estimators';
import {
  getMenuCatalog,
  getPhysicalStationServers,
  MODEL_ORDER,
  MODIFIERS_GROUND_TRUTH,
  STATIONS,
  STATION_ORDER,
} from './menu';
import { computePhysicalModifierAdd } from './offlineBayesian';
import { quantileSorted, SeededRng } from './rng';
import type {
  BenchmarkMetrics,
  CalibrationBin,
  ConvergencePoint,
  DeliveryPlatform,
  EnrichedOrderRecord,
  ForensicErrorAttribution,
  FullInfoTelemetrySnapshot,
  GroundTruthOrderTrace,
  ModelId,
  OfflinePriorBundle,
  OrderChannel,
  OrderForecast,
  OrderLineItem,
  ParetoPoint,
  PauseWindow,
  PosEventLogEntry,
  PosOrderArrival,
  PosOrderBump,
  SimulationBundle,
  SimulationConfig,
  StationId,
  ThrottleCounterfactualResult,
  ThrottledOrderRecord,
  ThrottleTriggerModel,
  ThroughputPoint,
} from './types';

interface ProspectiveOrder {
  rawIndex: number;
  orderId: string;
  arrivedAtMin: number;
  channel: OrderChannel;
  platform: DeliveryPlatform;
  items: OrderLineItem[];
  /** Pre-sampled deterministic cooking draws so counterfactual replays are strictly apples-to-apples! */
  stationBaseWorkMin: Record<StationId, number>;
  passBaseWorkMin: number;
  itemTrueSumMin: number;
  modifierTrueAddMin: number;
  /** Operational refire / dropped-plate anomaly added to true cook duration. */
  refireAddedMin: number;
  /** Unobserved free-text POS kitchen note, allergy prep, or dine-in coursing hold. */
  unobservedNoteHoldMin: number;
  /** Human KDS bump corruption (forgotten late bump or batch-bump delay seen ONLY by POS). */
  kdsBumpDelayMin: number;
  kdsWasBatchBumped: boolean;
  /** True if cook bumped the KDS screen prematurely ("gaming ticket-time KPI"). */
  kdsWasPrematureBump: boolean;
  kdsPrematureFactor: number;
}

interface PendingBump {
  orderId: string;
  trueCompletedAtMin: number;
  observedBumpedAtMin: number;
  observedPosDurationMin: number;
}

function getTrueSpeedAtTime(
  tMin: number,
  shiftStartMin: number,
  shiftEndMin: number,
  shiftDropFactor: number,
): number {
  if (Math.abs(shiftDropFactor - 1.0) < 0.005) return 1.0;
  if (tMin < shiftStartMin) return 1.0;
  if (tMin < shiftStartMin + 2.5) {
    const u = (tMin - shiftStartMin) / 2.5;
    return 1.0 + (shiftDropFactor - 1.0) * u;
  }
  if (tMin <= shiftEndMin) return shiftDropFactor;
  if (tMin < shiftEndMin + 6.0) {
    const u = (tMin - shiftEndMin) / 6.0;
    return shiftDropFactor + (1.0 - shiftDropFactor) * u;
  }
  return 1.0;
}

/**
 * Per-station physical speed multiplier.
 * Under Adversarial Realism, bottlenecks are asymmetric (e.g., Grill gets slammed while Cold flies),
 * plus orthogonal station-level crew drift across service.
 */
function getTrueStationSpeedsAtTime(
  tMin: number,
  shiftStartMin: number,
  shiftEndMin: number,
  shiftDropFactor: number,
  adversarialRealism: boolean,
): Record<StationId, number> {
  const baseS = getTrueSpeedAtTime(tMin, shiftStartMin, shiftEndMin, shiftDropFactor);
  if (!adversarialRealism) {
    return { grill: baseS, fryer: baseS, cold: baseS };
  }
  const dropMag = 1.0 - baseS; // 0 outside shock, > 0 during shock
  const waveG = 0.07 * Math.sin(tMin * 0.055);
  const waveF = 0.07 * Math.cos(tMin * 0.047 + 1.1);
  const waveC = 0.05 * Math.sin(tMin * 0.062 + 2.4);
  return {
    grill: Math.max(0.45, Math.min(1.22, 1.0 - dropMag * 1.45 + waveG)),
    fryer: Math.max(0.52, Math.min(1.22, 1.0 - dropMag * 0.72 + waveF)),
    cold: Math.max(0.75, Math.min(1.25, 1.04 - dropMag * 0.12 + waveC)),
  };
}

/**
 * Generates an identical, seed-locked prospective demand tape (arrivals, channels,
 * menu baskets, modifiers, and intrinsic LogNormal cook draws) shared across the main
 * simulation and all closed-loop throttling counterfactuals.
 */
function generateDemandTape(config: SimulationConfig): {
  tape: ProspectiveOrder[];
  burstWindowMin: [number, number];
  shiftDropWindowMin: [number, number];
  approxHorizonMin: number;
} {
  const rng = new SeededRng(config.seed);

  // Estimate nominal service duration to place burst & staffing drop windows consistently
  const avgRatePerMin = (config.baseArrivalRatePerHr / 60) * (1 + 0.35 * (config.burstIntensity - 1));
  const approxHorizonMin = Math.max(90, config.totalProspectiveOrders / Math.max(0.25, avgRatePerMin));
  const burstStartMin = approxHorizonMin * config.burstStartFrac;
  const burstEndMin = approxHorizonMin * config.burstEndFrac;
  const shiftStartMin = approxHorizonMin * config.shiftDropStartFrac;
  const shiftEndMin = approxHorizonMin * config.shiftDropEndFrac;

  const catalog = getMenuCatalog(config.menuProfile, config.adversarialRealism);
  const itemWeights = catalog.groundTruth.map((m) => m.popularityWeight);
  const tape: ProspectiveOrder[] = [];
  const lastSkuDropAt: Record<string, number> = {};
  let t = 0.8;

  for (let i = 0; i < config.totalProspectiveOrders; i++) {
    const inBurst = t >= burstStartMin && t <= burstEndMin;
    let mult = 1.0;
    if (inBurst) {
      const mid = 0.5 * (burstStartMin + burstEndMin);
      const halfSpan = Math.max(1, 0.5 * (burstEndMin - burstStartMin));
      const dist = Math.abs(t - mid) / halfSpan;
      mult = 1.0 + (config.burstIntensity - 1.0) * (0.55 + 0.45 * Math.cos(dist * Math.PI * 0.5));
    }
    const ratePerMin = (config.baseArrivalRatePerHr / 60) * mult;
    t += rng.exponential(ratePerMin);

    const uCh = rng.next();
    let channel: OrderChannel;
    let platform: DeliveryPlatform;
    if (uCh < config.onlineShare * 0.68) {
      channel = 'delivery_3p';
      platform = rng.next() < 0.56 ? 'DoorDash' : 'UberEats';
    } else if (uCh < config.onlineShare) {
      channel = 'pickup_online';
      platform = 'Direct Online';
    } else {
      channel = 'dine_in';
      platform = 'Dine-In';
    }

    const uSize = rng.next();
    const numLines = uSize < 0.22 ? 1 : uSize < 0.64 ? 2 : uSize < 0.89 ? 3 : 4;
    const items: OrderLineItem[] = [];
    const usedIds = new Set<string>();

    const stationDraws: Record<StationId, number[]> = { grill: [], fryer: [], cold: [] };
    let itemTrueSumMin = 0;
    let modifierTrueAddMin = 0;

    for (let k = 0; k < numLines; k++) {
      let picked = rng.weightedPick(catalog.groundTruth, itemWeights);
      if (usedIds.has(picked.id) && k < 3) {
        picked = rng.weightedPick(catalog.groundTruth, itemWeights);
      }
      usedIds.add(picked.id);
      const qty = rng.next() < 0.16 ? 2 : 1;

      const modifiers: string[] = [];
      for (const mod of MODIFIERS_GROUND_TRUTH) {
        if (!mod.appliesToStations.includes(picked.station)) continue;
        const pAttach = Math.min(0.65, mod.frequency * config.modifierIntensity);
        if (rng.next() < pAttach && modifiers.length < 2) {
          modifiers.push(mod.id);
        }
      }

      // Stamp POS line item with OBSERVABLE static metadata (may carry messy categories/misrouted station!)
      const staticMeta = catalog.staticMap.get(picked.id)!;
      items.push({
        itemId: picked.id,
        categoryId: staticMeta.categoryId,
        station: staticMeta.station,
        quantity: qty,
        modifiers,
      });

      // Physical cook draws execute on TRUE physical station (`picked.station`)
      let modAdd = 0;
      for (const mId of modifiers) {
        modAdd += computePhysicalModifierAdd(mId, picked.trueMeanMin, config.adversarialRealism);
      }
      itemTrueSumMin += picked.trueMeanMin * qty;
      modifierTrueAddMin += modAdd * qty;

      for (let q = 0; q < qty; q++) {
        let draw = rng.logNormal(
          picked.trueMeanMin + modAdd,
          picked.trueCv * config.cookNoiseMultiplier,
        );
        // Cross-ticket batching under Adversarial Realism (identical SKU arriving within 1.8m)
        if (
          config.adversarialRealism &&
          picked.station !== 'cold' &&
          lastSkuDropAt[picked.id] !== undefined &&
          t - lastSkuDropAt[picked.id] <= 1.8
        ) {
          draw *= 0.68;
        }
        stationDraws[picked.station].push(draw);
      }
      lastSkuDropAt[picked.id] = t;
    }

    const stationBaseWorkMin: Record<StationId, number> = { grill: 0, fryer: 0, cold: 0 };
    for (const st of STATION_ORDER) {
      const arr = stationDraws[st];
      if (arr.length === 0) continue;
      arr.sort((a, b) => b - a);
      let work = arr[0];
      const trueBeta = STATIONS[st].trueBatchBeta;
      for (let j = 1; j < arr.length; j++) work += trueBeta * arr[j];
      stationBaseWorkMin[st] = work;
    }

    const totalQty = items.reduce((acc, it) => acc + it.quantity, 0);
    const passMean =
      (config.adversarialRealism ? 2.1 : 1.8) +
      0.25 * totalQty +
      (channel === 'delivery_3p' ? (config.adversarialRealism ? 0.65 : 0.35) : 0);
    const passBaseWorkMin = rng.logNormal(passMean, config.adversarialRealism ? 0.35 : 0.24);

    // Unobserved free-text notes (allergies / special instructions) & dine-in coursing holds
    let unobservedNoteHoldMin = 0;
    if (config.adversarialRealism) {
      if (rng.next() < 0.085) {
        unobservedNoteHoldMin += 2.5 + rng.next() * 4.5;
      }
      if (channel === 'dine_in' && numLines >= 2 && rng.next() < 0.1) {
        unobservedNoteHoldMin += 4.0 + rng.next() * 5.0;
      }
    }

    // Heavy-tailed refire / dropped-plate kitchen anomaly
    const refireAddedMin =
      config.refireRate > 0 && rng.next() < config.refireRate
        ? rng.logNormal(6.5, 0.34)
        : 0;

    // Two-sided Human KDS bump corruption (POS-only noise)
    let kdsBumpDelayMin = 0;
    let kdsWasBatchBumped = false;
    let kdsWasPrematureBump = false;
    let kdsPrematureFactor = 1.0;

    const uKds = rng.next();
    if (config.prematureBumpRate > 0 && uKds < config.prematureBumpRate) {
      kdsWasPrematureBump = true;
      kdsPrematureFactor = 0.36 + rng.next() * 0.28;
    } else if (
      config.kdsBumpNoiseRate > 0 &&
      uKds < config.prematureBumpRate + config.kdsBumpNoiseRate
    ) {
      if (rng.next() < 0.62) {
        kdsBumpDelayMin = 3.5 + rng.next() * 6.5;
      } else {
        kdsWasBatchBumped = true;
        kdsBumpDelayMin = 1.6 + rng.next() * 3.4;
      }
    }

    tape.push({
      rawIndex: i,
      orderId: `ORD-${String(1001 + i)}`,
      arrivedAtMin: t,
      channel,
      platform,
      items,
      stationBaseWorkMin,
      passBaseWorkMin,
      itemTrueSumMin,
      modifierTrueAddMin,
      refireAddedMin,
      unobservedNoteHoldMin,
      kdsBumpDelayMin,
      kdsWasBatchBumped,
      kdsWasPrematureBump,
      kdsPrematureFactor,
    });
  }

  return {
    tape,
    burstWindowMin: [burstStartMin, burstEndMin],
    shiftDropWindowMin: [shiftStartMin, shiftEndMin],
    approxHorizonMin,
  };
}

interface CoreRunResult {
  orders: EnrichedOrderRecord[];
  throttledOrders: ThrottledOrderRecord[];
  pauseWindows: PauseWindow[];
  posEventLog: PosEventLogEntry[];
  throughputSeries: ThroughputPoint[];
  posteriorSnapshot: ReturnType<ReadyWindowBayesianEstimator['getPosteriorSnapshot']>;
  serviceEndMin: number;
  maxBacklog: number;
  robustDownweightedCount: number;
}

function buildErrorAttribution(
  actualMin: number,
  bayesianForecast: OrderForecast,
  gt: GroundTruthOrderTrace,
  oracleP50: number,
  orderNumber: number,
): ForensicErrorAttribution {
  const totalResidualMin = actualMin - bayesianForecast.p50;
  const diag = bayesianForecast.diagnostics;
  if (!diag) {
    return {
      totalResidualMin,
      staffingShiftErrorMin: 0,
      queueBurstErrorMin: 0,
      itemModUncertaintyMin: 0,
      irreducibleNoiseMin: totalResidualMin,
      primaryCause: 'On Target',
      narrative: 'Prediction aligned closely with realized completion time.',
    };
  }

  // 1. Irreducible random cook/pass variance = actual - oracleP50
  const irreducibleNoiseMin = actualMin - oracleP50;

  // 2. Remaining systematic gap = oracleP50 - bayesianP50
  const systematicGap = oracleP50 - bayesianForecast.p50;

  // Estimate speed-mismatch contribution: true prep at trueSpeed vs at inferredSpeed
  const govSt = gt.governingStation;
  const truePrepAtTrueS = gt.stationPrepMin[govSt];
  const speedRatioDiff = diag.inferredSpeed / Math.max(0.3, gt.trueSpeedAvgDuringCook) - 1;
  const rawStaffErr = truePrepAtTrueS * speedRatioDiff;

  // Estimate queue-wait mismatch contribution
  const rawQueueErr = gt.stationWaitMin[govSt] - diag.inferredQueueWaitMin;

  // Remaining systematic error attributed to item/modifier cold-start uncertainty
  const rawItemErr = systematicGap - rawStaffErr - rawQueueErr;

  // Normalize systematic components so they sum cleanly to systematicGap
  const rawSum = rawStaffErr + rawQueueErr + rawItemErr;
  const adj = Math.abs(rawSum) > 0.01 ? systematicGap / rawSum : 1;
  const staffingShiftErrorMin = Math.abs(rawStaffErr) > 0.05 ? rawStaffErr * Math.min(1.5, Math.max(0.5, adj)) : rawStaffErr;
  const queueBurstErrorMin = Math.abs(rawQueueErr) > 0.05 ? rawQueueErr * Math.min(1.5, Math.max(0.5, adj)) : rawQueueErr;
  const itemModUncertaintyMin = systematicGap - staffingShiftErrorMin - queueBurstErrorMin;

  const absRes = Math.abs(totalResidualMin);
  if (absRes < 1.35) {
    return {
      totalResidualMin,
      staffingShiftErrorMin,
      queueBurstErrorMin,
      itemModUncertaintyMin,
      irreducibleNoiseMin,
      primaryCause: 'On Target',
      narrative: `Landed within ${absRes.toFixed(1)}m of P50 median; ${STATIONS[govSt].shortName} governed completion cleanly.`,
    };
  }

  const candidates: { cause: ForensicErrorAttribution['primaryCause']; mag: number; text: string }[] = [
    {
      cause: 'Staffing / Speed Shift',
      mag: Math.abs(staffingShiftErrorMin),
      text: `Kitchen throughput was ${Math.round(gt.trueSpeedAvgDuringCook * 100)}% while ReadyWindow inferred ${Math.round(diag.inferredSpeed * 100)}%, shifting cook time by ${staffingShiftErrorMin >= 0 ? '+' : ''}${staffingShiftErrorMin.toFixed(1)}m.`,
    },
    {
      cause: 'Arrival Burst / Queue',
      mag: Math.abs(queueBurstErrorMin),
      text: `Physical ${STATIONS[govSt].shortName} queue wait (${gt.stationWaitMin[govSt].toFixed(1)}m) diverged from inferred virtual backlog (${diag.inferredQueueWaitMin.toFixed(1)}m) during concurrent ticket congestion.`,
    },
    {
      cause: 'Item & Modifier Cold-Start',
      mag: Math.abs(itemModUncertaintyMin),
      text:
        orderNumber < 35
          ? `Early cold-start ticket (#${orderNumber}): item & modifier posteriors were still converging from category priors.`
          : `Modifier or multi-item prep estimate on ${STATIONS[govSt].shortName} diverged by ${itemModUncertaintyMin >= 0 ? '+' : ''}${itemModUncertaintyMin.toFixed(1)}m.`,
    },
    {
      cause: 'Cooking Variance',
      mag: Math.abs(irreducibleNoiseMin),
      text:
        gt.refireAddedMin > 0.5
          ? `Mid-cook refire / dropped-plate anomaly added +${gt.refireAddedMin.toFixed(1)}m on ${STATIONS[govSt].shortName}, creating a heavy-tailed surprise beyond even the Oracle floor.`
          : `Intrinsic right-skewed cooking and expediting variance on ${STATIONS[govSt].shortName} accounted for ${irreducibleNoiseMin >= 0 ? '+' : ''}${irreducibleNoiseMin.toFixed(1)}m beyond even the Oracle floor.`,
    },
  ];

  candidates.sort((a, b) => b.mag - a.mag);
  const top = candidates[0];

  return {
    totalResidualMin,
    staffingShiftErrorMin,
    queueBurstErrorMin,
    itemModUncertaintyMin,
    irreducibleNoiseMin,
    primaryCause: top.cause,
    narrative: top.text,
  };
}

/**
 * Core closed-loop discrete-event simulation engine.
 * Can be executed both for the primary interactive view and for throttling counterfactuals.
 */
function runClosedLoopSimulation(
  tape: ProspectiveOrder[],
  config: SimulationConfig,
  burstWindowMin: [number, number],
  shiftDropWindowMin: [number, number],
  throttleOverride?: {
    enabled: boolean;
    triggerModel: ThrottleTriggerModel;
    pauseThresholdMin: number;
  },
  recordFullTrace = true,
  offlinePriors?: OfflinePriorBundle,
): CoreRunResult {
  const throttleEnabled = throttleOverride ? throttleOverride.enabled : config.throttleEnabled;
  const triggerModel = throttleOverride ? throttleOverride.triggerModel : config.triggerModel;
  const pauseThresholdMin = throttleOverride ? throttleOverride.pauseThresholdMin : config.pauseThresholdMin;
  const resumeThresholdMin = pauseThresholdMin * config.resumeRatio;

  // Physical station multi-server free times (mismatched vs estimator under Adversarial Realism!)
  const physServers = getPhysicalStationServers(config.adversarialRealism);
  const stationServerFree: Record<StationId, number[]> = {
    grill: Array(physServers.grill).fill(0),
    fryer: Array(physServers.fryer).fill(0),
    cold: Array(physServers.cold).fill(0),
  };

  // Instantiate all 6 benchmark estimators
  const staticEst = new StaticQuoteEstimator(16.0);
  const rollingEst = new RollingMeanEstimator(20);
  const itemSumEst = new AdditiveItemSumEstimator();
  const bayesianEst = new ReadyWindowBayesianEstimator(
    config.seed,
    config.useOfflinePriors ? offlinePriors : undefined,
    config.menuProfile,
    config.adversarialRealism,
  );
  const fullInfoEst = new FullInfoStaffingQueueEstimator(config.seed);
  const oracleEst = new TheoreticalOracleEstimator(
    config.seed,
    config.cookNoiseMultiplier,
    config.refireRate,
    config.adversarialRealism,
  );

  const pendingBumps: PendingBump[] = [];
  const orders: EnrichedOrderRecord[] = [];
  const throttledOrders: ThrottledOrderRecord[] = [];
  const pauseWindows: PauseWindow[] = [];
  const posEventLog: PosEventLogEntry[] = [];
  const throughputSeries: ThroughputPoint[] = [];

  let isOnlinePaused = false;
  let currentPauseStartMin = 0;
  let currentPauseTriggerQuote = 0;
  let currentPauseDiverted = 0;
  let acceptedCount = 0;
  let maxBacklog = 0;
  let probeCounter = 0;

  const getTelemetrySnapshot = (tMin: number): FullInfoTelemetrySnapshot => {
    const stSpeeds = getTrueStationSpeedsAtTime(
      tMin,
      shiftDropWindowMin[0],
      shiftDropWindowMin[1],
      config.shiftDropFactor,
      config.adversarialRealism,
    );
    const avgSpeed = (stSpeeds.grill * 0.44 + stSpeeds.fryer * 0.38 + stSpeeds.cold * 0.18);
    const stationQueueWaitMin: Record<StationId, number> = { grill: 0, fryer: 0, cold: 0 };
    const stationActiveCount: Record<StationId, number> = { grill: 0, fryer: 0, cold: 0 };
    for (const st of STATION_ORDER) {
      const servers = stationServerFree[st];
      stationQueueWaitMin[st] = Math.max(0, Math.min(...servers) - tMin);
      stationActiveCount[st] = servers.filter((freeT) => freeT > tMin).length;
    }
    return {
      timestampMin: tMin,
      trueSpeedMultiplier: avgSpeed,
      stationSpeedMultiplier: stSpeeds,
      stationQueueWaitMin,
      stationActiveCount,
      stationServers: { ...physServers },
    };
  };

  const evaluateGateQuote = (tMin: number, telemetry: FullInfoTelemetrySnapshot): number => {
    probeCounter += 1;
    if (triggerModel === 'rolling_mean') {
      return rollingEst.predict().p50;
    }
    if (triggerModel === 'full_info_p80') {
      return fullInfoEst.predictTypicalOnlineQuote(telemetry, probeCounter).p80;
    }
    const bayesProbe = bayesianEst.predictTypicalOnlineQuote(tMin, probeCounter);
    return triggerModel === 'bayesian_p50' ? bayesProbe.p50 : bayesProbe.p80;
  };

  const flushBumpsUpTo = (tLimit: number): void => {
    pendingBumps.sort((a, b) => a.observedBumpedAtMin - b.observedBumpedAtMin);
    while (pendingBumps.length > 0 && pendingBumps[0].observedBumpedAtMin <= tLimit) {
      const bump = pendingBumps.shift()!;
      // Strictly feed the OBSERVED POS bump timestamp (which may contain KDS human bump delay!)
      const posBump: PosOrderBump = {
        orderId: bump.orderId,
        completedAtMin: bump.observedBumpedAtMin,
        actualDurationMin: bump.observedPosDurationMin,
      };
      rollingEst.observeBump(posBump);
      itemSumEst.observeBump(posBump);
      bayesianEst.observeBump(posBump);

      if (recordFullTrace) {
        const delay = bump.observedBumpedAtMin - bump.trueCompletedAtMin;
        posEventLog.push({
          eventType: 'order_bumped',
          timestampMin: bump.observedBumpedAtMin,
          orderId: bump.orderId,
          detail:
            delay < -0.5
              ? `POS bumped in ${bump.observedPosDurationMin.toFixed(1)}m (Premature KDS ${delay.toFixed(1)}m)`
              : delay > 0.25
                ? `POS bumped in ${bump.observedPosDurationMin.toFixed(1)}m (KDS delayed +${delay.toFixed(1)}m)`
                : `Bumped in ${bump.observedPosDurationMin.toFixed(1)}m`,
        });
      }
    }
  };

  let lastSampledTime = -5;

  const sampleTelemetryTimeline = (tMin: number): void => {
    if (!recordFullTrace || tMin - lastSampledTime < 1.8) return;
    lastSampledTime = tMin;
    const telemetry = getTelemetrySnapshot(tMin);
    const latent = bayesianEst.getLatentSpeedState(tMin);
    probeCounter += 1;
    const bayesProbe = bayesianEst.predictTypicalOnlineQuote(tMin, probeCounter);
    const fiProbe = fullInfoEst.predictTypicalOnlineQuote(telemetry, probeCounter);
    throughputSeries.push({
      timeMin: tMin,
      trueSpeed: telemetry.trueSpeedMultiplier,
      inferredSpeed: latent.speed,
      inferredSpeedLow: latent.low,
      inferredSpeedHigh: latent.high,
      activeBacklog: pendingBumps.length,
      liveBayesianP80Min: bayesProbe.p80,
      liveBayesianP50Min: bayesProbe.p50,
      liveRollingMeanMin: rollingEst.predict().p50,
      liveFullInfoP80Min: fiProbe.p80,
      isOnlinePaused,
    });
  };

  for (let i = 0; i < tape.length; i++) {
    const raw = tape[i];
    const tArr = raw.arrivedAtMin;

    // 1. Advance kitchen clock: flush all ticket bumps that happened before this arrival
    flushBumpsUpTo(tArr);

    // 2. Evaluate Online Intake Pause Gate (with hysteresis + 3m min pause hold)
    const telemetry = getTelemetrySnapshot(tArr);
    if (throttleEnabled) {
      const gateQuote = evaluateGateQuote(tArr, telemetry);
      if (!isOnlinePaused && gateQuote >= pauseThresholdMin) {
        isOnlinePaused = true;
        currentPauseStartMin = tArr;
        currentPauseTriggerQuote = gateQuote;
        currentPauseDiverted = 0;
        if (recordFullTrace) {
          posEventLog.push({
            eventType: 'online_paused',
            timestampMin: tArr,
            detail: `Online intake paused (${triggerModel} quote ${gateQuote.toFixed(1)}m ≥ ${pauseThresholdMin}m)`,
          });
        }
      } else if (
        isOnlinePaused &&
        tArr - currentPauseStartMin >= 6.0 &&
        gateQuote <= resumeThresholdMin
      ) {
        isOnlinePaused = false;
        pauseWindows.push({
          startMin: currentPauseStartMin,
          endMin: tArr,
          triggerQuoteAtStartMin: currentPauseTriggerQuote,
          ordersDiverted: currentPauseDiverted,
        });
        if (recordFullTrace) {
          posEventLog.push({
            eventType: 'online_resumed',
            timestampMin: tArr,
            detail: `Online intake resumed (${gateQuote.toFixed(1)}m ≤ ${resumeThresholdMin.toFixed(1)}m)`,
          });
        }
      }
    }

    // 3. If Online Intake is paused and this is a 3P/Pickup order, divert it!
    // Dine-in orders ALWAYS enter the kitchen.
    if (throttleEnabled && isOnlinePaused && raw.channel !== 'dine_in') {
      currentPauseDiverted += 1;
      const triggerQuoteMin = evaluateGateQuote(tArr, telemetry);
      throttledOrders.push({
        orderId: raw.orderId,
        arrivedAtMin: tArr,
        channel: raw.channel,
        platform: raw.platform,
        items: raw.items,
        triggerQuoteMin,
        thresholdMin: pauseThresholdMin,
        reason: `Paused (${triggerQuoteMin.toFixed(1)}m quote exceeded ${pauseThresholdMin}m threshold)`,
      });
      if (recordFullTrace) {
        posEventLog.push({
          eventType: 'online_throttled',
          timestampMin: tArr,
          orderId: raw.orderId,
          channel: raw.channel,
          platform: raw.platform,
          detail: `${raw.platform} order diverted while online intake paused`,
        });
      }
      sampleTelemetryTimeline(tArr);
      continue;
    }

    // 4. Order is ACCEPTED into the kitchen
    acceptedCount += 1;
    const posArrival: PosOrderArrival = {
      orderId: raw.orderId,
      orderNumber: acceptedCount,
      arrivedAtMin: tArr,
      channel: raw.channel,
      platform: raw.platform,
      items: raw.items,
    };

    if (recordFullTrace) {
      posEventLog.push({
        eventType: 'order_arrived',
        timestampMin: tArr,
        orderId: raw.orderId,
        channel: raw.channel,
        platform: raw.platform,
        detail: `${raw.platform} · ${raw.items.length} item${raw.items.length > 1 ? 's' : ''}`,
      });
    }

    // 5. Generate AT-ARRIVAL predictions across all 6 models (strictly BEFORE order cooks!)
    const fcStatic = staticEst.predict();
    const fcRolling = rollingEst.predict();
    const fcItemSum = itemSumEst.predict(posArrival);
    const fcBayesian = bayesianEst.predict(posArrival, true);
    const fcFullInfo = fullInfoEst.predict(posArrival, telemetry);
    const fcOracle = oracleEst.predict(posArrival, telemetry);

    itemSumEst.observeArrival(posArrival);

    const forecasts: Record<ModelId, OrderForecast> = {
      static: fcStatic,
      rolling_mean: fcRolling,
      item_sum: fcItemSum,
      bayesian_queue: fcBayesian,
      full_info_staffing: fcFullInfo,
      oracle: fcOracle,
    };

    // 6. Execute hidden discrete-event 4-station kitchen physics
    const activeBacklogAtArrival = pendingBumps.length;
    if (activeBacklogAtArrival + 1 > maxBacklog) maxBacklog = activeBacklogAtArrival + 1;

    const stationWaitMin: Record<StationId, number> = { grill: 0, fryer: 0, cold: 0 };
    const stationPrepMin: Record<StationId, number> = { grill: 0, fryer: 0, cold: 0 };
    const stationFinishRelMin: Record<StationId, number> = { grill: 0, fryer: 0, cold: 0 };

    let maxStationFinishAbs = tArr;
    let governingStation: StationId = 'grill';
    let maxStationRel = -1;
    let avgSpeedDuringCook = telemetry.trueSpeedMultiplier;

    for (const st of STATION_ORDER) {
      const baseWork = raw.stationBaseWorkMin[st];
      if (baseWork <= 0) continue;

      const servers = stationServerFree[st];
      let minIdx = 0;
      for (let sIdx = 1; sIdx < servers.length; sIdx++) {
        if (servers[sIdx] < servers[minIdx]) minIdx = sIdx;
      }

      const startAt = Math.max(tArr, servers[minIdx]);
      const wait = startAt - tArr;
      const sStart = getTrueStationSpeedsAtTime(
        startAt,
        shiftDropWindowMin[0],
        shiftDropWindowMin[1],
        config.shiftDropFactor,
        config.adversarialRealism,
      )[st];
      const approxEnd = startAt + baseWork / Math.max(0.35, sStart);
      const sEnd = getTrueStationSpeedsAtTime(
        approxEnd,
        shiftDropWindowMin[0],
        shiftDropWindowMin[1],
        config.shiftDropFactor,
        config.adversarialRealism,
      )[st];
      const sEff = 0.6 * sStart + 0.4 * sEnd;

      const prep = baseWork / Math.max(0.35, sEff);
      const finishAbs = startAt + prep;
      servers[minIdx] = finishAbs;

      stationWaitMin[st] = wait;
      stationPrepMin[st] = prep;
      stationFinishRelMin[st] = finishAbs - tArr;

      if (finishAbs - tArr > maxStationRel) {
        maxStationRel = finishAbs - tArr;
        governingStation = st;
        maxStationFinishAbs = finishAbs;
        avgSpeedDuringCook = sEff;
      }
    }

    const sPass = getTrueSpeedAtTime(
      maxStationFinishAbs,
      shiftDropWindowMin[0],
      shiftDropWindowMin[1],
      config.shiftDropFactor,
    );
    const passHandoffMin = raw.passBaseWorkMin / Math.sqrt(Math.max(0.4, sPass));
    // Add refire & unobserved note/coursing holds to true physical readiness time
    const completedAtMin =
      maxStationFinishAbs + raw.refireAddedMin + raw.unobservedNoteHoldMin + passHandoffMin;
    const actualDurationMin = completedAtMin - tArr;

    // Compute two-sided observed POS KDS bump time (premature gaming OR forgotten/batch bump)
    let observedBumpedAtMin = completedAtMin + raw.kdsBumpDelayMin;
    if (raw.kdsWasPrematureBump) {
      observedBumpedAtMin = tArr + Math.max(2.0, actualDurationMin * raw.kdsPrematureFactor);
    } else if (raw.kdsWasBatchBumped && pendingBumps.length > 0) {
      const anchor = pendingBumps[pendingBumps.length - 1].observedBumpedAtMin;
      if (anchor >= completedAtMin && anchor - completedAtMin <= 6.5) {
        observedBumpedAtMin = anchor + 0.08;
      }
    }
    const observedPosDurationMin = observedBumpedAtMin - tArr;

    pendingBumps.push({
      orderId: raw.orderId,
      trueCompletedAtMin: completedAtMin,
      observedBumpedAtMin,
      observedPosDurationMin,
    });

    // Published 3P / pickup quote driven by active quote quantile
    const publishedQuoteMin = fcBayesian[config.quoteQuantile];
    const quoteSignedErrorMin = actualDurationMin - publishedQuoteMin;
    const courierWaitMin = Math.max(0, quoteSignedErrorMin);
    const coldHoldMin = Math.max(0, -quoteSignedErrorMin);

    const groundTruth: GroundTruthOrderTrace = {
      stationWaitMin,
      stationPrepMin,
      stationFinishRelMin,
      governingStation,
      passHandoffMin,
      totalDurationMin: actualDurationMin,
      trueSpeedAtArrival: telemetry.trueSpeedMultiplier,
      trueSpeedAvgDuringCook: avgSpeedDuringCook,
      activeBacklogAtArrival,
      itemTrueSumMin: raw.itemTrueSumMin,
      modifierTrueAddMin: raw.modifierTrueAddMin,
      refireAddedMin: raw.refireAddedMin,
      unobservedNoteHoldMin: raw.unobservedNoteHoldMin,
      kdsBumpDelayMin: observedBumpedAtMin - completedAtMin,
      kdsWasBatchBumped: raw.kdsWasBatchBumped,
      kdsWasPrematureBump: raw.kdsWasPrematureBump,
      observedPosDurationMin,
    };

    const attribution = recordFullTrace
      ? buildErrorAttribution(actualDurationMin, fcBayesian, groundTruth, fcOracle.p50, acceptedCount)
      : {
          totalResidualMin: actualDurationMin - fcBayesian.p50,
          staffingShiftErrorMin: 0,
          queueBurstErrorMin: 0,
          itemModUncertaintyMin: 0,
          irreducibleNoiseMin: 0,
          primaryCause: 'On Target' as const,
          narrative: '',
        };

    orders.push({
      orderId: raw.orderId,
      orderNumber: acceptedCount,
      arrivedAtMin: tArr,
      completedAtMin,
      actualDurationMin,
      channel: raw.channel,
      platform: raw.platform,
      items: raw.items,
      publishedQuoteMin,
      quoteSignedErrorMin,
      courierWaitMin,
      coldHoldMin,
      isLateAtQuote: actualDurationMin > publishedQuoteMin,
      forecasts,
      groundTruth,
      attribution,
    });

    sampleTelemetryTimeline(tArr);
  }

  // Drain all remaining in-flight tickets at end of service
  const finalTime =
    pendingBumps.length > 0
      ? Math.max(...pendingBumps.map((b) => b.observedBumpedAtMin)) + 1
      : (tape[tape.length - 1]?.arrivedAtMin ?? 60) + 15;

  if (isOnlinePaused) {
    pauseWindows.push({
      startMin: currentPauseStartMin,
      endMin: finalTime,
      triggerQuoteAtStartMin: currentPauseTriggerQuote,
      ordersDiverted: currentPauseDiverted,
    });
  }

  flushBumpsUpTo(finalTime + 10);
  sampleTelemetryTimeline(finalTime);

  return {
    orders,
    throttledOrders,
    pauseWindows,
    posEventLog,
    throughputSeries,
    posteriorSnapshot: bayesianEst.getPosteriorSnapshot(),
    serviceEndMin: finalTime,
    maxBacklog,
    robustDownweightedCount: bayesianEst.getRobustDownweightedCount(),
  };
}

function computeBenchmarkMetrics(
  orders: EnrichedOrderRecord[],
  shiftDropWindowMin: [number, number],
): Record<ModelId, BenchmarkMetrics> {
  // Warm-up slice: evaluate overall across all orders, and track shift-shock subset
  const shockOrders = orders.filter(
    (o) => o.arrivedAtMin >= shiftDropWindowMin[0] && o.arrivedAtMin <= shiftDropWindowMin[0] + 18,
  );
  const offPremiseOrders = orders.filter((o) => o.channel !== 'dine_in');

  const rawMetrics = {} as Record<ModelId, BenchmarkMetrics>;

  for (const mId of MODEL_ORDER) {
    const n = Math.max(1, orders.length);
    let absErrSum = 0;
    let sqErrSum = 0;
    let lateSumWhenLate = 0;
    let lateCount = 0;
    let holdP50Sum = 0;
    let holdP80Sum = 0;
    let onTime50 = 0;
    let onTime80 = 0;
    let onTime90 = 0;
    const lateResiduals: number[] = [];

    for (const o of orders) {
      const fc = o.forecasts[mId];
      const err = o.actualDurationMin - fc.p50;
      absErrSum += Math.abs(err);
      sqErrSum += err * err;

      if (err > 0) {
        lateSumWhenLate += err;
        lateCount += 1;
        lateResiduals.push(err);
      } else {
        holdP50Sum += -err;
        lateResiduals.push(0);
      }

      if (o.actualDurationMin <= fc.p50) onTime50 += 1;
      if (o.actualDurationMin <= fc.p80) onTime80 += 1;
      if (o.actualDurationMin <= fc.p90) onTime90 += 1;
      holdP80Sum += Math.max(0, fc.p80 - o.actualDurationMin);
    }

    lateResiduals.sort((a, b) => a - b);

    const shockMae =
      shockOrders.length > 0
        ? shockOrders.reduce((acc, o) => acc + Math.abs(o.actualDurationMin - o.forecasts[mId].p50), 0) /
          shockOrders.length
        : absErrSum / n;

    const offPremMae =
      offPremiseOrders.length > 0
        ? offPremiseOrders.reduce((acc, o) => acc + Math.abs(o.actualDurationMin - o.forecasts[mId].p50), 0) /
          offPremiseOrders.length
        : absErrSum / n;

    const onTimeAtP80Pct = (onTime80 / n) * 100;

    rawMetrics[mId] = {
      modelId: mId,
      maeMin: absErrSum / n,
      rmseMin: Math.sqrt(sqErrSum / n),
      p95LateMin: quantileSorted(lateResiduals, 0.95),
      meanLateWhenLateMin: lateCount > 0 ? lateSumWhenLate / lateCount : 0,
      meanColdHoldAtP50Min: holdP50Sum / n,
      meanColdHoldAtP80Min: holdP80Sum / n,
      onTimeAtP50Pct: (onTime50 / n) * 100,
      onTimeAtP80Pct,
      onTimeAtP90Pct: (onTime90 / n) * 100,
      p80CalibrationErrorPct: Math.abs(onTimeAtP80Pct - 80),
      oracleGapRecoveredPct: 0, // filled below
      shiftShockMaeMin: shockMae,
      offPremiseMaeMin: offPremMae,
    };
  }

  const baselineMae = rawMetrics.rolling_mean.maeMin;
  const oracleMae = rawMetrics.oracle.maeMin;
  const denom = Math.max(0.15, baselineMae - oracleMae);

  for (const mId of MODEL_ORDER) {
    const recovered = ((baselineMae - rawMetrics[mId].maeMin) / denom) * 100;
    rawMetrics[mId].oracleGapRecoveredPct = Math.max(-50, Math.min(100, recovered));
  }

  return rawMetrics;
}

function computeConvergenceSeries(orders: EnrichedOrderRecord[]): ConvergencePoint[] {
  const series: ConvergencePoint[] = [];
  const rollWindow = 18;
  const cumSums: Record<ModelId, number> = {
    static: 0,
    rolling_mean: 0,
    item_sum: 0,
    bayesian_queue: 0,
    full_info_staffing: 0,
    oracle: 0,
  };
  const rollQueues: Record<ModelId, number[]> = {
    static: [],
    rolling_mean: [],
    item_sum: [],
    bayesian_queue: [],
    full_info_staffing: [],
    oracle: [],
  };

  for (let i = 0; i < orders.length; i++) {
    const o = orders[i];
    const rollingMae = {} as Record<ModelId, number>;
    const cumulativeMae = {} as Record<ModelId, number>;

    for (const mId of MODEL_ORDER) {
      const ae = Math.abs(o.actualDurationMin - o.forecasts[mId].p50);
      cumSums[mId] += ae;
      rollQueues[mId].push(ae);
      if (rollQueues[mId].length > rollWindow) rollQueues[mId].shift();
      const rSum = rollQueues[mId].reduce((a, b) => a + b, 0);
      rollingMae[mId] = rSum / rollQueues[mId].length;
      cumulativeMae[mId] = cumSums[mId] / (i + 1);
    }

    // Sample cleanly every 2-3 orders (and always include first 10 + final order)
    if (i < 10 || i % 2 === 0 || i === orders.length - 1) {
      series.push({
        orderIndex: i + 1,
        timeMin: o.arrivedAtMin,
        rollingMae,
        cumulativeMae,
      });
    }
  }

  return series;
}

function computeCalibrationBins(orders: EnrichedOrderRecord[]): CalibrationBin[] {
  const targets: { key: 'p50' | 'p70' | 'p80' | 'p90' | 'p95'; nominal: number; label: string }[] = [
    { key: 'p50', nominal: 50, label: 'P50' },
    { key: 'p70', nominal: 70, label: 'P70' },
    { key: 'p80', nominal: 80, label: 'P80' },
    { key: 'p90', nominal: 90, label: 'P90' },
    { key: 'p95', nominal: 95, label: 'P95' },
  ];

  const evalOrders = orders.slice(Math.min(15, Math.floor(orders.length * 0.1)));
  const n = Math.max(1, evalOrders.length);

  return targets.map((t) => {
    const empirical = {} as Record<ModelId, number>;
    for (const mId of MODEL_ORDER) {
      let covered = 0;
      for (const o of evalOrders) {
        if (o.actualDurationMin <= o.forecasts[mId][t.key]) covered += 1;
      }
      empirical[mId] = (covered / n) * 100;
    }
    return {
      nominal: t.nominal,
      label: t.label,
      empirical,
    };
  });
}

function summarizeThrottleRun(
  policyId: ThrottleCounterfactualResult['policyId'],
  label: string,
  tierLabel: string,
  run: CoreRunResult,
  totalOnlineDemand: number,
  quoteQuantile: SimulationConfig['quoteQuantile'],
): ThrottleCounterfactualResult {
  const offPrem = run.orders.filter((o) => o.channel !== 'dine_in');
  const dineIn = run.orders.filter((o) => o.channel === 'dine_in');

  const offDurs = offPrem.map((o) => o.actualDurationMin).sort((a, b) => a - b);
  const dineDurs = dineIn.map((o) => o.actualDurationMin).sort((a, b) => a - b);
  const allDurs = run.orders.map((o) => o.actualDurationMin);

  const quoteModel: ModelId =
    policyId === 'rolling_mean'
      ? 'rolling_mean'
      : policyId === 'full_info_p80'
        ? 'full_info_staffing'
        : 'bayesian_queue';

  let offLateCount = 0;
  let offCourierWaitSum = 0;
  for (const o of offPrem) {
    const quote = o.forecasts[quoteModel][quoteQuantile];
    const wait = Math.max(0, o.actualDurationMin - quote);
    if (wait > 0) offLateCount += 1;
    offCourierWaitSum += wait;
  }

  const totalPauseMin = run.pauseWindows.reduce((acc, w) => acc + (w.endMin - w.startMin), 0);

  return {
    policyId,
    label,
    tierLabel,
    onlineDemandTotal: totalOnlineDemand,
    onlineAccepted: offPrem.length,
    onlineThrottled: run.throttledOrders.length,
    onlineRetainedPct: totalOnlineDemand > 0 ? (offPrem.length / totalOnlineDemand) * 100 : 100,
    totalPauseMin,
    pauseWindowCount: run.pauseWindows.length,
    offPremiseAvgDurationMin:
      offPrem.length > 0 ? offDurs.reduce((a, b) => a + b, 0) / offPrem.length : 0,
    offPremiseP95DurationMin: quantileSorted(offDurs, 0.95),
    offPremiseLateRatePct: offPrem.length > 0 ? (offLateCount / offPrem.length) * 100 : 0,
    offPremiseAvgCourierWaitMin: offPrem.length > 0 ? offCourierWaitSum / offPrem.length : 0,
    dineInAvgDurationMin:
      dineIn.length > 0 ? dineDurs.reduce((a, b) => a + b, 0) / dineIn.length : 0,
    dineInP95DurationMin: quantileSorted(dineDurs, 0.95),
    maxBacklogTickets: run.maxBacklog,
    maxDurationMin: allDurs.length > 0 ? Math.max(...allDurs) : 0,
  };
}

/**
 * Computes Pareto frontier curves across quote quantiles for any model under asymmetric cost lambda.
 * Cost(lambda) = lambda * meanCourierWaitMin + 1.0 * meanColdHoldMin
 */
export function computeModelParetoFrontier(
  orders: EnrichedOrderRecord[],
  modelId: ModelId,
  lateCostWeight: number,
  offPremiseOnly = true,
): ParetoPoint[] {
  const subset = offPremiseOnly ? orders.filter((o) => o.channel !== 'dine_in') : orders;
  const evalSet = subset.length > 0 ? subset : orders;
  const n = Math.max(1, evalSet.length);

  // Evaluate smooth sweep from P40 to P96 using interpolated quantile / normal approx
  const quantiles = [
    { q: 0.4, label: 'P40', z: -0.253 },
    { q: 0.5, label: 'P50', z: 0.0 },
    { q: 0.6, label: 'P60', z: 0.253 },
    { q: 0.7, label: 'P70', z: 0.524 },
    { q: 0.75, label: 'P75', z: 0.674 },
    { q: 0.8, label: 'P80', z: 0.842 },
    { q: 0.85, label: 'P85', z: 1.036 },
    { q: 0.9, label: 'P90', z: 1.282 },
    { q: 0.95, label: 'P95', z: 1.645 },
  ];

  const getQuoteAtQ = (fc: OrderForecast, q: number, z: number): number => {
    if (modelId === 'static') return fc.p50;
    if (q === 0.5) return fc.p50;
    if (q === 0.7) return fc.p70;
    if (q === 0.8) return fc.p80;
    if (q === 0.9) return fc.p90;
    if (q === 0.95) return fc.p95;
    if (q < 0.5) return Math.max(2, fc.p50 + z * fc.sdMin);
    if (q < 0.7) return fc.p50 + ((q - 0.5) / 0.2) * (fc.p70 - fc.p50);
    if (q < 0.8) return fc.p70 + ((q - 0.7) / 0.1) * (fc.p80 - fc.p70);
    if (q < 0.9) return fc.p80 + ((q - 0.8) / 0.1) * (fc.p90 - fc.p80);
    return fc.p90 + ((q - 0.9) / 0.05) * (fc.p95 - fc.p90);
  };

  return quantiles.map(({ q, label, z }) => {
    let lateCount = 0;
    let lateSum = 0;
    let coldSum = 0;
    for (const o of evalSet) {
      const quote = getQuoteAtQ(o.forecasts[modelId], q, z);
      const diff = o.actualDurationMin - quote;
      if (diff > 0) {
        lateCount += 1;
        lateSum += diff;
      } else {
        coldSum += -diff;
      }
    }
    const meanLateMin = lateSum / n;
    const meanColdHoldMin = coldSum / n;
    return {
      quantileLabel: label,
      quantileValue: q,
      lateRatePct: (lateCount / n) * 100,
      meanColdHoldMin,
      meanLateMin,
      compositeCost: lateCostWeight * meanLateMin + meanColdHoldMin,
    };
  });
}

/**
 * Primary deterministic entry point: runs the main simulation plus 4 closed-loop
 * throttling counterfactuals over the exact same demand tape.
 */
export function runSimulationBundle(
  config: SimulationConfig,
  offlinePriors?: OfflinePriorBundle,
): SimulationBundle {
  const { tape, burstWindowMin, shiftDropWindowMin } = generateDemandTape(config);
  const totalOnlineDemand = tape.filter((o) => o.channel !== 'dine_in').length;

  // Main interactive simulation run
  const primary = runClosedLoopSimulation(
    tape,
    config,
    burstWindowMin,
    shiftDropWindowMin,
    undefined,
    true,
    offlinePriors,
  );

  // Closed-loop counterfactuals on the IDENTICAL demand tape
  const cfNone = runClosedLoopSimulation(
    tape,
    config,
    burstWindowMin,
    shiftDropWindowMin,
    { enabled: false, triggerModel: 'bayesian_p80', pauseThresholdMin: config.pauseThresholdMin },
    false,
    offlinePriors,
  );
  const cfRolling = runClosedLoopSimulation(
    tape,
    config,
    burstWindowMin,
    shiftDropWindowMin,
    { enabled: true, triggerModel: 'rolling_mean', pauseThresholdMin: config.pauseThresholdMin },
    false,
    offlinePriors,
  );
  const cfBayesian = runClosedLoopSimulation(
    tape,
    config,
    burstWindowMin,
    shiftDropWindowMin,
    { enabled: true, triggerModel: 'bayesian_p80', pauseThresholdMin: config.pauseThresholdMin },
    false,
    offlinePriors,
  );
  const cfFullInfo = runClosedLoopSimulation(
    tape,
    config,
    burstWindowMin,
    shiftDropWindowMin,
    { enabled: true, triggerModel: 'full_info_p80', pauseThresholdMin: config.pauseThresholdMin },
    false,
    offlinePriors,
  );

  const throttleCounterfactuals: ThrottleCounterfactualResult[] = [
    summarizeThrottleRun(
      'none',
      'No Throttling (Accept All)',
      'Unprotected Baseline',
      cfNone,
      totalOnlineDemand,
      config.quoteQuantile,
    ),
    summarizeThrottleRun(
      'rolling_mean',
      'Naive Rolling-Mean Gate',
      'Naive POS Rule',
      cfRolling,
      totalOnlineDemand,
      config.quoteQuantile,
    ),
    summarizeThrottleRun(
      'bayesian_p80',
      'ReadyWindow P80 Gate',
      'Zero-Config POS Inference',
      cfBayesian,
      totalOnlineDemand,
      config.quoteQuantile,
    ),
    summarizeThrottleRun(
      'full_info_p80',
      'Full-Info Staffing + Q Gate',
      'Full-Information Telemetry',
      cfFullInfo,
      totalOnlineDemand,
      config.quoteQuantile,
    ),
  ];

  const benchmarks = computeBenchmarkMetrics(primary.orders, shiftDropWindowMin);
  const convergenceSeries = computeConvergenceSeries(primary.orders);
  const calibrationBins = computeCalibrationBins(primary.orders);

  const noiseDiagnostics = {
    refireCount: primary.orders.filter((o) => o.groundTruth.refireAddedMin > 0.5).length,
    corruptedBumpCount: primary.orders.filter((o) => o.groundTruth.kdsBumpDelayMin > 0.25).length,
    batchBumpCount: primary.orders.filter((o) => o.groundTruth.kdsWasBatchBumped).length,
    prematureBumpCount: primary.orders.filter((o) => o.groundTruth.kdsWasPrematureBump).length,
    unobservedNoteCount: primary.orders.filter((o) => o.groundTruth.unobservedNoteHoldMin > 0.5)
      .length,
    robustDownweightedCount: primary.robustDownweightedCount,
  };

  return {
    config,
    serviceEndMin: primary.serviceEndMin,
    burstWindowMin,
    shiftDropWindowMin,
    orders: primary.orders,
    throttledOrders: primary.throttledOrders,
    pauseWindows: primary.pauseWindows,
    posEventLog: primary.posEventLog,
    throughputSeries: primary.throughputSeries,
    convergenceSeries,
    calibrationBins,
    posteriorSnapshot: primary.posteriorSnapshot,
    benchmarks,
    throttleCounterfactuals,
    noiseDiagnostics,
  };
}
