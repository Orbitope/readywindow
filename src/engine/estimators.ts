import {
  getMenuCatalog,
  MENU_GT_MAP,
  MOD_GT_MAP,
  MODIFIERS_STATIC,
  STATIONS,
  STATION_ORDER,
  type MenuCatalog,
} from './menu';
import { computePhysicalModifierAdd } from './offlineBayesian';
import { quantileSorted, SeededRng } from './rng';
import type {
  FullInfoTelemetrySnapshot,
  MenuProfileId,
  OfflinePriorBundle,
  OrderForecast,
  OrderLineItem,
  PosOrderArrival,
  PosOrderBump,
  PosteriorRecoveryRow,
  StationId,
} from './types';

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

function normalQuantiles(mean: number, sd: number): {
  p50: number;
  p70: number;
  p80: number;
  p90: number;
  p95: number;
} {
  const safeSd = Math.max(0.4, sd);
  return {
    p50: Math.max(2, mean),
    p70: Math.max(2, mean + 0.524 * safeSd),
    p80: Math.max(2, mean + 0.842 * safeSd),
    p90: Math.max(2, mean + 1.282 * safeSd),
    p95: Math.max(2, mean + 1.645 * safeSd),
  };
}

/**
 * TIER A (NAIVE 1): Static Fixed Quote (constant 16 min).
 */
export class StaticQuoteEstimator {
  private readonly fixedQuoteMin: number;

  constructor(fixedQuoteMin = 16.0) {
    this.fixedQuoteMin = fixedQuoteMin;
  }

  predict(): OrderForecast {
    const q = this.fixedQuoteMin;
    return {
      modelId: 'static',
      pointMin: q,
      p50: q,
      p70: q,
      p80: q,
      p90: q,
      p95: q,
      meanMin: q,
      sdMin: 0,
    };
  }
}

/**
 * TIER A (NAIVE 2): Global Rolling Mean (trailing K completed orders).
 * Strictly observes only POS bump durations (including noisy/forgotten KDS bumps).
 */
export class RollingMeanEstimator {
  private readonly windowSize: number;
  private history: number[] = [];

  constructor(windowSize = 20) {
    this.windowSize = windowSize;
  }

  observeBump(bump: PosOrderBump): void {
    this.history.push(bump.actualDurationMin);
    if (this.history.length > this.windowSize) {
      this.history.shift();
    }
  }

  getCurrentMean(): number {
    if (this.history.length === 0) return 14.0;
    let sum = 0;
    for (let i = 0; i < this.history.length; i++) sum += this.history[i];
    return sum / this.history.length;
  }

  predict(): OrderForecast {
    const mean = this.getCurrentMean();
    let sd = 3.8;
    if (this.history.length >= 3) {
      let sq = 0;
      for (let i = 0; i < this.history.length; i++) {
        const d = this.history[i] - mean;
        sq += d * d;
      }
      sd = Math.max(1.2, Math.sqrt(sq / (this.history.length - 1)));
    }
    const qs = normalQuantiles(mean, sd);
    return {
      modelId: 'rolling_mean',
      pointMin: mean,
      ...qs,
      meanMin: mean,
      sdMin: sd,
    };
  }
}

/**
 * TIER A (NAIVE 3): Additive Item-Sum Estimator (no station max(), no queue state).
 * Learns per-item empirical averages and naively sums across all items in the basket.
 */
export class AdditiveItemSumEstimator {
  private itemSum = new Map<string, number>();
  private itemCount = new Map<string, number>();
  private globalItemMean = 6.2;
  private globalCount = 0;
  private openOrders = new Map<string, PosOrderArrival>();

  observeArrival(arrival: PosOrderArrival): void {
    this.openOrders.set(arrival.orderId, arrival);
  }

  observeBump(bump: PosOrderBump): void {
    const order = this.openOrders.get(bump.orderId);
    if (!order) return;
    this.openOrders.delete(bump.orderId);

    const totalQty = order.items.reduce((acc, it) => acc + it.quantity, 0);
    const sharePerUnit = bump.actualDurationMin / Math.max(1, totalQty);

    this.globalCount += 1;
    this.globalItemMean += (sharePerUnit - this.globalItemMean) / Math.min(40, this.globalCount + 2);

    for (const line of order.items) {
      const prevSum = this.itemSum.get(line.itemId) ?? 0;
      const prevN = this.itemCount.get(line.itemId) ?? 0;
      this.itemSum.set(line.itemId, prevSum + sharePerUnit * line.quantity);
      this.itemCount.set(line.itemId, prevN + line.quantity);
    }
  }

  predict(arrival: PosOrderArrival): OrderForecast {
    let total = 2.0; // base ticket overhead
    for (const line of arrival.items) {
      const n = this.itemCount.get(line.itemId) ?? 0;
      const emp = n > 0 ? (this.itemSum.get(line.itemId) ?? 0) / n : this.globalItemMean;
      const shrunk = (2 * this.globalItemMean + n * emp) / (2 + n);
      total += shrunk * line.quantity;
    }
    const sd = Math.max(2.0, total * 0.24);
    const qs = normalQuantiles(total, sd);
    return {
      modelId: 'item_sum',
      pointMin: total,
      ...qs,
      meanMin: total,
      sdMin: sd,
    };
  }
}

interface OpenOrderInternal {
  arrival: PosOrderArrival;
  nominalStationWork: Record<StationId, number>;
  stationMaxItem: Record<StationId, number>;
  stationExtraSum: Record<StationId, number>;
  predictedP80AtArrival: number;
  inferredQueueWaitAtArrival: number;
  inferredPassAtArrival: number;
  governingStationAtArrival: StationId;
  speedAtArrival: number;
}

interface PosteriorParam {
  mean: number;
  variance: number;
  obsCount: number;
}

/**
 * TIER B (ZERO-CONFIG): ReadyWindow Bayesian + Queueing Readiness Estimator.
 *
 * Strict Information Boundary:
 * Consumes ONLY observable POS events (`PosOrderArrival`, `PosOrderBump`) and
 * static menu category/station mappings (`MENU_STATIC`, `MODIFIERS_STATIC`).
 *
 * Features:
 *  - Hierarchical item & zero-centered modifier posteriors
 *  - Online per-station batching overhead inference (beta_s per station)
 *  - Adaptive aleatoric CV tracking for noisy scratch kitchens
 *  - Robust Student-t / Huber outlier weighting & KDS batch-bump down-weighting
 *  - Virtual multi-server station queues + 1D Kalman latent speed filter (s_t)
 */
export class ReadyWindowBayesianEstimator {
  private readonly rng: SeededRng;
  private readonly catalog: MenuCatalog;

  // Hierarchical category posteriors (start at generic uninformative prior ~6.8m)
  private categoryPost = new Map<string, PosteriorParam>();
  // Item-level observations (hierarchically shrunk toward category posterior or offline joint prior)
  private itemObsSum = new Map<string, number>();
  private itemObsCount = new Map<string, number>();
  private itemPriorMean = new Map<string, number>();
  private itemOfflinePriorWeight = new Map<string, number>();
  private itemOfflinePriorVar = new Map<string, number>();
  private readonly isWarmStarted: boolean;

  // Modifier additive posteriors (zero-centered hierarchical shrinkage)
  private modMean = new Map<string, number>();
  private modVar = new Map<string, number>();
  private modCount = new Map<string, number>();

  // Per-station inferred batching overhead beta_s (prior ~0.45 across all stations)
  private batchBeta = new Map<StationId, PosteriorParam>();

  // Adaptive inferred aleatoric cooking CV (adapts upward in noisy scratch kitchens)
  private inferredCv = 0.215;

  // Latent kitchen speed filter state: log(s_t), where s_t = 1.0 is nominal
  private logS = 0.0;
  private pLogS = 0.035;
  private lastFilterTimeMin = 0.0;
  private lastBumpTimeMin = -10.0;
  private completedCount = 0;
  private robustDownweightedCount = 0;

  // Observable open tickets (arrived, not yet bumped)
  private openOrders = new Map<string, OpenOrderInternal>();
  // Observable recently bumped tickets (last 22m) so virtual station queues remember line occupancy
  private recentBumped: {
    arrivedAtMin: number;
    completedAtMin: number;
    nominalStationWork: Record<StationId, number>;
    governingStation: StationId;
  }[] = [];

  constructor(
    seed: number,
    offlinePriors?: OfflinePriorBundle,
    menuProfile: MenuProfileId = 'compact_14',
    messyPosCategories = false,
  ) {
    this.rng = new SeededRng(seed ^ 0x51a7b3);
    this.catalog = getMenuCatalog(menuProfile, messyPosCategories);
    this.isWarmStarted = Boolean(offlinePriors);

    const uniqueCats = new Set(this.catalog.staticItems.map((m) => m.categoryId));
    for (const catId of uniqueCats) {
      if (offlinePriors && offlinePriors.categoryMeans[catId] !== undefined) {
        this.categoryPost.set(catId, {
          mean: offlinePriors.categoryMeans[catId],
          variance: Math.max(0.6, offlinePriors.categoryVars[catId] ?? 2.0),
          obsCount: 30,
        });
      } else {
        this.categoryPost.set(catId, { mean: 6.8, variance: 9.0, obsCount: 0 });
      }
    }
    for (const item of this.catalog.staticItems) {
      this.itemObsSum.set(item.id, 0);
      this.itemObsCount.set(item.id, 0);
      const offItem = offlinePriors?.items[item.id];
      if (offItem) {
        this.itemPriorMean.set(item.id, offItem.mean);
        this.itemOfflinePriorWeight.set(item.id, clamp(3.5 / Math.max(0.18, offItem.variance), 5, 24));
        this.itemOfflinePriorVar.set(item.id, Math.max(0.08, offItem.variance));
      } else {
        this.itemPriorMean.set(item.id, 6.8);
        this.itemOfflinePriorWeight.set(item.id, 0);
        this.itemOfflinePriorVar.set(item.id, 9.0);
      }
    }
    for (const mod of MODIFIERS_STATIC) {
      const offMod = offlinePriors?.modifiers[mod.id];
      if (offMod) {
        this.modMean.set(mod.id, offMod.mean);
        this.modVar.set(mod.id, clamp(offMod.variance, 0.08, 1.2));
        this.modCount.set(mod.id, Math.min(25, Math.round(offMod.observations * 0.25)));
      } else {
        this.modMean.set(mod.id, 0.0);
        this.modVar.set(mod.id, 2.8);
        this.modCount.set(mod.id, 0);
      }
    }
    for (const st of STATION_ORDER) {
      const offBeta = offlinePriors?.batchBeta[st];
      if (offBeta) {
        this.batchBeta.set(st, {
          mean: offBeta.mean,
          variance: clamp(offBeta.variance, 0.0025, 0.03),
          obsCount: Math.min(30, Math.round(offBeta.observations * 0.25)),
        });
      } else {
        this.batchBeta.set(st, { mean: 0.45, variance: 0.055, obsCount: 0 });
      }
    }
    if (offlinePriors) {
      this.inferredCv = clamp(offlinePriors.inferredCv, 0.16, 0.38);
    }
  }

  getRobustDownweightedCount(): number {
    return this.robustDownweightedCount;
  }

  private getItemPosterior(itemId: string): { mean: number; sd: number; obs: number } {
    const meta = this.catalog.staticMap.get(itemId);
    const cat = this.categoryPost.get(meta?.categoryId ?? 'grill_mains') ?? {
      mean: 6.8,
      variance: 9.0,
      obsCount: 0,
    };
    const obsN = this.itemObsCount.get(itemId) ?? 0;
    const obsSum = this.itemObsSum.get(itemId) ?? 0;

    if (this.isWarmStarted) {
      const offW = this.itemOfflinePriorWeight.get(itemId) ?? 8.0;
      const offMean = this.itemPriorMean.get(itemId) ?? cat.mean;
      const offVar = this.itemOfflinePriorVar.get(itemId) ?? 0.6;
      const mean = clamp((offW * offMean + obsSum) / (offW + obsN), 1.8, 22.0);
      const epistemicVar = offVar / (1 + obsN * 0.15) + 0.06;
      return { mean, sd: Math.sqrt(epistemicVar), obs: obsN };
    }

    const priorWeight = 3.2;
    const mean = clamp((priorWeight * cat.mean + obsSum) / (priorWeight + obsN), 1.8, 22.0);
    const epistemicVar = cat.variance / (1 + obsN * 0.65) + 0.25;
    return { mean, sd: Math.sqrt(epistemicVar), obs: obsN };
  }

  private getModifierPosterior(modId: string): { mean: number; sd: number; obs: number } {
    const mean = this.modMean.get(modId) ?? 0;
    const v = this.modVar.get(modId) ?? 2.8;
    const obs = this.modCount.get(modId) ?? 0;
    return { mean, sd: Math.sqrt(Math.max(0.08, v)), obs };
  }

  private getBatchBetaPosterior(st: StationId): PosteriorParam {
    return this.batchBeta.get(st) ?? { mean: 0.45, variance: 0.055, obsCount: 0 };
  }

  /** Compute inferred nominal station workload (at s_t = 1.0) using inferred per-station beta_s. */
  private inferNominalStationWork(items: OrderLineItem[]): {
    stationWork: Record<StationId, number>;
    stationMaxItem: Record<StationId, number>;
    stationExtraSum: Record<StationId, number>;
    stationEpistemicVar: Record<StationId, number>;
    activeStations: StationId[];
  } {
    const stationItems: Record<StationId, number[]> = { grill: [], fryer: [], cold: [] };
    const stationEpistemicVar: Record<StationId, number> = { grill: 0, fryer: 0, cold: 0 };

    for (const line of items) {
      const itemP = this.getItemPosterior(line.itemId);
      let modAdd = 0;
      let modVar = 0;
      for (const mId of line.modifiers) {
        const mp = this.getModifierPosterior(mId);
        modAdd += mp.mean;
        modVar += mp.sd * mp.sd;
      }
      const singleMean = Math.max(1.5, itemP.mean + modAdd);
      for (let q = 0; q < line.quantity; q++) {
        stationItems[line.station].push(singleMean);
      }
      stationEpistemicVar[line.station] += itemP.sd * itemP.sd + modVar;
    }

    const stationWork: Record<StationId, number> = { grill: 0, fryer: 0, cold: 0 };
    const stationMaxItem: Record<StationId, number> = { grill: 0, fryer: 0, cold: 0 };
    const stationExtraSum: Record<StationId, number> = { grill: 0, fryer: 0, cold: 0 };
    const activeStations: StationId[] = [];

    for (const st of STATION_ORDER) {
      const arr = stationItems[st];
      if (arr.length === 0) continue;
      activeStations.push(st);
      arr.sort((a, b) => b - a);
      const maxItem = arr[0];
      let extraSum = 0;
      for (let i = 1; i < arr.length; i++) extraSum += arr[i];

      const betaP = this.getBatchBetaPosterior(st);
      stationMaxItem[st] = maxItem;
      stationExtraSum[st] = extraSum;
      stationWork[st] = maxItem + betaP.mean * extraSum;
      // Add batch-parameter epistemic uncertainty when multiple items share a station
      if (extraSum > 0) {
        stationEpistemicVar[st] += betaP.variance * extraSum * extraSum * 0.45;
      }
    }

    return { stationWork, stationMaxItem, stationExtraSum, stationEpistemicVar, activeStations };
  }

  /**
   * Right-censored early warning from overdue open tickets.
   */
  private getEffectiveSpeedEstimate(nowMin: number): {
    speed: number;
    logS: number;
    logSSd: number;
  } {
    const dt = Math.max(0, nowMin - this.lastFilterTimeMin);
    const predVar = Math.min(0.28, this.pLogS + 0.0024 * dt);

    let overduePressure = 0;
    let overdueCount = 0;
    for (const open of this.openOrders.values()) {
      const elapsed = nowMin - open.arrival.arrivedAtMin;
      // Ignore single ancient forgotten KDS ticket (>2.6x predicted P80) when computing slowdown
      if (elapsed > open.predictedP80AtArrival + 1.2 && elapsed < open.predictedP80AtArrival * 2.4) {
        const excessRatio = Math.log(elapsed / Math.max(4, open.predictedP80AtArrival));
        overduePressure += clamp(excessRatio, 0, 0.5);
        overdueCount += 1;
      }
    }

    const censoringShift =
      overdueCount >= 2
        ? -clamp((overduePressure / Math.max(2, overdueCount)) * 0.5, 0, 0.32)
        : 0;
    const effectiveLogS = clamp(this.logS + censoringShift, -0.95, 0.45);
    return {
      speed: Math.exp(effectiveLogS),
      logS: effectiveLogS,
      logSSd: Math.sqrt(predVar),
    };
  }

  /**
   * Infer virtual multi-server queue wait purely from observable POS history.
   */
  private estimateVirtualStationQueues(nowMin: number, effSpeed: number): Record<StationId, number> {
    const serverFree: Record<StationId, number[]> = {
      grill: Array(STATIONS.grill.nominalServers).fill(0),
      fryer: Array(STATIONS.fryer.nominalServers).fill(0),
      cold: Array(STATIONS.cold.nominalServers).fill(0),
    };

    type ReplayTicket = {
      arrivedAtMin: number;
      bumpedAtMin: number | null;
      nominalStationWork: Record<StationId, number>;
      governingStation: StationId;
      predictedP80: number;
    };

    const replay: ReplayTicket[] = [];
    for (const r of this.recentBumped) {
      if (nowMin - r.completedAtMin <= 22) {
        replay.push({
          arrivedAtMin: r.arrivedAtMin,
          bumpedAtMin: r.completedAtMin,
          nominalStationWork: r.nominalStationWork,
          governingStation: r.governingStation,
          predictedP80: 25,
        });
      }
    }
    for (const open of this.openOrders.values()) {
      // Robust guard: if an open ticket is ridiculously past due (>2.3x P80 + 8m),
      // it is likely a forgotten KDS bump rather than an active physical pan on the grill.
      const elapsed = nowMin - open.arrival.arrivedAtMin;
      if (elapsed > open.predictedP80AtArrival * 2.2 + 8.0) continue;
      replay.push({
        arrivedAtMin: open.arrival.arrivedAtMin,
        bumpedAtMin: null,
        nominalStationWork: open.nominalStationWork,
        governingStation: open.governingStationAtArrival,
        predictedP80: open.predictedP80AtArrival,
      });
    }

    replay.sort((a, b) => a.arrivedAtMin - b.arrivedAtMin);

    for (const tix of replay) {
      const tArr = tix.arrivedAtMin;
      for (const st of STATION_ORDER) {
        const nomWork = tix.nominalStationWork[st];
        if (nomWork <= 0) continue;
        const servers = serverFree[st];
        let minIdx = 0;
        for (let i = 1; i < servers.length; i++) {
          if (servers[i] < servers[minIdx]) minIdx = i;
        }
        const startAt = Math.max(tArr, servers[minIdx]);
        const estDur = nomWork / effSpeed;
        let finishAt = startAt + estDur;

        if (tix.bumpedAtMin !== null) {
          // Guard against forgotten late bump anchoring a station artificially far into the future
          const maxPlausibleStationDone = startAt + estDur * 1.9 + 3.5;
          const approxStationDone = Math.min(
            maxPlausibleStationDone,
            Math.max(tArr + 1.5, tix.bumpedAtMin - 2.1),
          );
          if (st === tix.governingStation) {
            finishAt = approxStationDone;
          } else {
            finishAt = Math.min(finishAt, approxStationDone);
          }
        } else if (st === tix.governingStation && finishAt < nowMin + 0.65) {
          finishAt = nowMin + Math.min(2.2, 0.65 + 0.14 * Math.max(0, nowMin - finishAt));
        }
        servers[minIdx] = finishAt;
      }
    }

    const waitByStation: Record<StationId, number> = { grill: 0, fryer: 0, cold: 0 };
    for (const st of STATION_ORDER) {
      const earliestFree = Math.min(...serverFree[st]);
      const rawWait = Math.max(0, earliestFree - nowMin);
      waitByStation[st] = rawWait > 0.3 ? rawWait * 1.07 + 0.25 : rawWait;
    }
    return waitByStation;
  }

  predict(arrival: PosOrderArrival, registerArrival = false): OrderForecast {
    const nowMin = arrival.arrivedAtMin;
    const { speed: effSpeed, logS: effLogS, logSSd } = this.getEffectiveSpeedEstimate(nowMin);
    const virtualWait = this.estimateVirtualStationQueues(nowMin, effSpeed);
    const {
      stationWork,
      stationMaxItem,
      stationExtraSum,
      stationEpistemicVar,
      activeStations,
    } = this.inferNominalStationWork(arrival.items);

    const totalQty = arrival.items.reduce((acc, it) => acc + it.quantity, 0);
    // Generic uncalibrated pass/expedite estimate (does not assume exact hidden pass formula)
    const passBase = 2.0 + 0.19 * totalQty + (arrival.channel === 'delivery_3p' ? 0.3 : 0);
    const passExpected = passBase / Math.sqrt(effSpeed);

    const sampleRng = this.rng.fork(arrival.orderNumber * 7919 + 131);
    const numSamples = 48;
    const samples: number[] = new Array(numSamples);

    let governingStation: StationId = activeStations[0] ?? 'grill';
    let maxExpectedStationFinish = -1;
    for (const st of activeStations) {
      const stFinish = virtualWait[st] + stationWork[st] / effSpeed;
      if (stFinish > maxExpectedStationFinish) {
        maxExpectedStationFinish = stFinish;
        governingStation = st;
      }
    }

    const aleatoricCv = this.inferredCv;
    for (let m = 0; m < numSamples; m++) {
      const sDraw = clamp(Math.exp(effLogS + logSSd * sampleRng.normal()), 0.35, 1.65);
      let maxFinish = 0;

      for (const st of activeStations) {
        const wMean = virtualWait[st];
        const wNoise = wMean > 0.15 ? sampleRng.normal() * (0.34 * wMean + 0.85) : 0;
        const wDraw = Math.max(0, wMean * (effSpeed / sDraw) * 0.55 + wMean * 0.45 + wNoise);

        const baseNom = stationWork[st];
        const epiSd = Math.sqrt(stationEpistemicVar[st]) * 0.58;
        const nomDraw = Math.max(1.2, baseNom + epiSd * sampleRng.normal());
        const prepDraw = sampleRng.logNormal(nomDraw / sDraw, aleatoricCv);

        const finish = wDraw + prepDraw;
        if (finish > maxFinish) maxFinish = finish;
      }

      const passDraw = sampleRng.logNormal(passBase / Math.sqrt(sDraw), 0.22);
      samples[m] = Math.max(2.5, maxFinish + passDraw);
    }

    samples.sort((a, b) => a - b);
    let mean = 0;
    for (let i = 0; i < numSamples; i++) mean += samples[i];
    mean /= numSamples;
    let sq = 0;
    for (let i = 0; i < numSamples; i++) sq += (samples[i] - mean) ** 2;
    const sd = Math.sqrt(sq / (numSamples - 1));

    const p50 = quantileSorted(samples, 0.5);
    const p70 = quantileSorted(samples, 0.7);
    const p80 = quantileSorted(samples, 0.8);
    const p90 = quantileSorted(samples, 0.9);
    const p95 = quantileSorted(samples, 0.95);

    const inferredQueueWaitMin = virtualWait[governingStation] ?? 0;
    const inferredPrepBottleneckMin = (stationWork[governingStation] ?? 6) / effSpeed;
    const epistemicSdMin = Math.sqrt(
      stationEpistemicVar[governingStation] * 0.28 + (logSSd * inferredPrepBottleneckMin) ** 2,
    );
    const aleatoricSdMin = Math.max(
      0.8,
      Math.sqrt(Math.max(0.4, sd * sd - epistemicSdMin * epistemicSdMin)),
    );

    if (registerArrival) {
      this.openOrders.set(arrival.orderId, {
        arrival,
        nominalStationWork: stationWork,
        stationMaxItem,
        stationExtraSum,
        predictedP80AtArrival: p80,
        inferredQueueWaitAtArrival: inferredQueueWaitMin,
        inferredPassAtArrival: passExpected,
        governingStationAtArrival: governingStation,
        speedAtArrival: effSpeed,
      });
    }

    return {
      modelId: 'bayesian_queue',
      pointMin: p50,
      p50,
      p70,
      p80,
      p90,
      p95,
      meanMin: mean,
      sdMin: sd,
      diagnostics: {
        inferredQueueWaitMin,
        inferredPrepBottleneckMin,
        inferredPassMin: passExpected,
        inferredSpeed: effSpeed,
        inferredSpeedLow: Math.exp(effLogS - 1.645 * logSSd),
        inferredSpeedHigh: Math.exp(effLogS + 1.645 * logSSd),
        governingStation,
        epistemicSdMin,
        aleatoricSdMin,
      },
    };
  }

  predictTypicalOnlineQuote(
    nowMin: number,
    probeIndex: number,
  ): { p50: number; p80: number; p90: number } {
    const burgerMeta = this.catalog.staticMap.get('smash_burger');
    const friesMeta = this.catalog.staticMap.get('truffle_fries');
    const probeOrder: PosOrderArrival = {
      orderId: `probe_${probeIndex}`,
      orderNumber: 90000 + probeIndex,
      arrivedAtMin: nowMin,
      channel: 'delivery_3p',
      platform: 'DoorDash',
      items: [
        {
          itemId: 'smash_burger',
          categoryId: burgerMeta?.categoryId ?? 'grill_mains',
          station: burgerMeta?.station ?? 'grill',
          quantity: 1,
          modifiers: [],
        },
        {
          itemId: 'truffle_fries',
          categoryId: friesMeta?.categoryId ?? 'fryer_oven',
          station: friesMeta?.station ?? 'fryer',
          quantity: 1,
          modifiers: [],
        },
      ],
    };
    const fc = this.predict(probeOrder, false);
    return { p50: fc.p50, p80: fc.p80, p90: fc.p90 };
  }

  /**
   * Robust online Bayesian update on POS bump:
   *  - Detects KDS batch-bump bursts (<0.25m between bumps)
   *  - Applies Student-t (nu=4) robust weighting to resist forgotten KDS bumps & refire spikes
   *  - Updates latent speed log(s_t), adaptive aleatoric CV, hierarchical item/category/modifier posteriors,
   *    and per-station batching overhead beta_s!
   */
  observeBump(bump: PosOrderBump): void {
    const open = this.openOrders.get(bump.orderId);
    if (!open) return;
    this.openOrders.delete(bump.orderId);
    this.completedCount += 1;

    const nowMin = bump.completedAtMin;
    const isSuspectedBatchBump =
      this.completedCount > 2 && Math.abs(nowMin - this.lastBumpTimeMin) < 0.25;
    this.lastBumpTimeMin = nowMin;

    this.recentBumped.push({
      arrivedAtMin: open.arrival.arrivedAtMin,
      completedAtMin: bump.completedAtMin,
      nominalStationWork: open.nominalStationWork,
      governingStation: open.governingStationAtArrival,
    });
    if (this.recentBumped.length > 35) {
      this.recentBumped.shift();
    }

    const dt = Math.max(0.05, nowMin - this.lastFilterTimeMin);
    this.lastFilterTimeMin = nowMin;

    // 1. Time update of latent log-speed Kalman filter
    const qProcess = 0.0028;
    this.pLogS = Math.min(0.22, this.pLogS + qProcess * dt);

    const govSt = open.governingStationAtArrival;
    const nomPrep = Math.max(2.0, open.nominalStationWork[govSt]);
    const nomWaitAtS1 = open.inferredQueueWaitAtArrival * open.speedAtArrival;
    const expectedAtS1 = nomWaitAtS1 + nomPrep + open.inferredPassAtArrival;

    const zLogS = clamp(Math.log(expectedAtS1 / Math.max(2.5, bump.actualDurationMin)), -1.1, 0.55);
    const coldStartNoise = this.isWarmStarted ? 0.0 : this.completedCount < 25 ? 0.12 : 0.0;
    const baseRObs = 0.085 + coldStartNoise + Math.max(0, this.inferredCv - 0.2) * 0.25;

    // Two-sided Student-t (nu=4) robust influence weight:
    // Down-weights BOTH right-tail forgotten KDS bumps/refires (innov < 0) AND left-tail premature KDS gaming (innov > 0)!
    const innov = zLogS - this.logS;
    const physLogSd = Math.max(0.22, Math.sqrt(this.pLogS + this.inferredCv * this.inferredCv));
    const stdSurprise = Math.abs(innov) / physLogSd;
    const nu = 4.0;
    const surpriseKnee = innov < 0 ? 1.25 : 1.35;
    let robustWeight =
      stdSurprise > surpriseKnee ? (nu + 1) / (nu + stdSurprise * stdSurprise) : 1.0;

    // Extra damping for suspected KDS batch-bump bursts
    if (isSuspectedBatchBump) {
      robustWeight *= 0.32;
    }
    if (robustWeight < 0.78) {
      this.robustDownweightedCount += 1;
    }

    // Measurement update of log(s_t) with robustified observation variance
    if (this.isWarmStarted || this.completedCount >= 4) {
      const rEff = baseRObs / Math.max(0.08, robustWeight);
      const kalmanGain = this.pLogS / (this.pLogS + rEff);
      const clippedInnov = clamp(innov, -0.55, 0.45);
      this.logS = clamp(this.logS + kalmanGain * clippedInnov, -0.95, 0.45);
      this.pLogS = Math.max(0.004, (1 - kalmanGain) * this.pLogS);
    }

    // Adaptive aleatoric CV update (tracks scratch-kitchen variance vs QSR variance)
    if (this.completedCount >= 12 && !isSuspectedBatchBump && stdSurprise < 2.6) {
      const expectedNow = expectedAtS1 / Math.exp(this.logS);
      const relErr = Math.abs(bump.actualDurationMin - expectedNow) / Math.max(4, expectedNow);
      // For LogNormal(cv), E[|X - med| / med] ≈ 0.8 * cv
      const impliedCv = clamp(relErr / 0.82, 0.14, 0.42);
      this.inferredCv = clamp(this.inferredCv * 0.94 + impliedCv * 0.06, 0.16, 0.38);
    }

    // 2. Hierarchical item, category, modifier, and per-station batching (beta_s) updates
    const currentSpeed = Math.exp(this.logS);
    const estActivePrep = Math.max(
      1.8,
      (bump.actualDurationMin - open.inferredQueueWaitAtArrival - open.inferredPassAtArrival) *
        currentSpeed,
    );

    const govLines = open.arrival.items.filter((it) => it.station === govSt);
    if (govLines.length === 0) return;

    // Recompute current posterior item durations on the governing station (avoid stale arrival guesses)
    const curUnitDurs: number[] = [];
    let dominantLine = govLines[0];
    let dominantScore = -1;
    for (const line of govLines) {
      const itemMean = this.getItemPosterior(line.itemId).mean;
      let modAdd = 0;
      for (const mId of line.modifiers) {
        modAdd += this.modMean.get(mId) ?? 0;
      }
      const unitDur = Math.max(1.5, itemMean + modAdd);
      if (unitDur > dominantScore) {
        dominantScore = unitDur;
        dominantLine = line;
      }
      for (let q = 0; q < line.quantity; q++) {
        curUnitDurs.push(unitDur);
      }
    }
    curUnitDurs.sort((a, b) => b - a);
    const curMaxItem = curUnitDurs[0] ?? 6.0;
    const curSecondItem = curUnitDurs[1] ?? 0;
    let curExtraSum = 0;
    for (let j = 1; j < curUnitDurs.length; j++) curExtraSum += curUnitDurs[j];

    const hasMods = dominantLine.modifiers.length > 0;
    const itemMeta = this.catalog.staticMap.get(dominantLine.itemId);
    const catId = itemMeta?.categoryId ?? dominantLine.categoryId;
    const cat = this.categoryPost.get(catId);

    const betaPost = this.getBatchBetaPosterior(govSt);
    const isMultiItemOnStation = curUnitDurs.length > 1 && curExtraSum > 1.2;

    // Check whether governing station clearly dominates other stations on this ticket
    const otherStationsWork = STATION_ORDER.filter((st) => st !== govSt).reduce(
      (maxW, st) => Math.max(maxW, open.nominalStationWork[st]),
      0,
    );
    const clearlyDominates =
      otherStationsWork === 0 || open.nominalStationWork[govSt] >= otherStationsWork + 1.5;

    // Queue-clean weighting: heavy virtual queue wait adds subtraction noise, so down-weight recipe updates
    const queueCleanWeight = 1 / (1 + 0.25 * open.inferredQueueWaitAtArrival);
    const expectedGovCur = curMaxItem + betaPost.mean * curExtraSum;
    const residual = clamp(estActivePrep - expectedGovCur, -6.5, 8.5) * robustWeight * queueCleanWeight;

    // 2a. Online Bayesian inference of per-station batching overhead beta_s
    // Only learn beta_s from clean, low-queue, single-bottleneck multi-item tickets after item warmup
    const catObs = cat?.obsCount ?? 0;
    const domObs = this.itemObsCount.get(dominantLine.itemId) ?? 0;
    const speedStable = Math.abs(currentSpeed - open.speedAtArrival) < 0.14;
    if (
      isMultiItemOnStation &&
      clearlyDominates &&
      robustWeight > 0.85 &&
      !isSuspectedBatchBump &&
      open.inferredQueueWaitAtArrival < 4.0 &&
      speedStable &&
      (catObs >= 3.5 || domObs >= 2.5)
    ) {
      // First-order correction for E[max(X_1, X_2)] > max(E[X_1], E[X_2]) when items have comparable cook times
      const closeness = curSecondItem / Math.max(1.5, curMaxItem);
      const orderStatShift =
        closeness > 0.5
          ? 0.45 * this.inferredCv * (1 - betaPost.mean) * curSecondItem * Math.min(1, (closeness - 0.45) / 0.55)
          : 0;
      const yBeta = clamp(
        (estActivePrep - curMaxItem - orderStatShift) / Math.max(1.2, curExtraSum),
        0.05,
        0.98,
      );
      const signalScale = clamp(curExtraSum / 4.5, 0.5, 2.2);
      const rBeta = (0.14 / signalScale) * (1 + 0.35 * open.inferredQueueWaitAtArrival);
      const gBeta = betaPost.variance / (betaPost.variance + rBeta);
      betaPost.mean = clamp(betaPost.mean + gBeta * (yBeta - betaPost.mean), 0.12, 0.92);
      betaPost.variance = Math.max(0.0025, (1 - gBeta) * betaPost.variance);
      betaPost.obsCount += 1;
    }

    // 2b. Update item & category posteriors (prioritizing clean, low-queue solo-item tickets)
    const batchDivisor = 1 + betaPost.mean * (curExtraSum / Math.max(2.0, curMaxItem));
    const modSumExpected = dominantLine.modifiers.reduce(
      (acc, mId) => acc + (this.modMean.get(mId) ?? 0),
      0,
    );

    const itemShareFrac = hasMods ? 0.58 : isMultiItemOnStation ? 0.55 : 1.0;
    const impliedItemDur = clamp(
      (expectedGovCur + residual * itemShareFrac) / Math.max(1.0, batchDivisor) - modSumExpected,
      1.8,
      19.0,
    );

    const prevN = this.itemObsCount.get(dominantLine.itemId) ?? 0;
    const prevSum = this.itemObsSum.get(dominantLine.itemId) ?? 0;
    const obsWeight = (isMultiItemOnStation ? 0.45 : 1.0) * robustWeight * queueCleanWeight;
    if (obsWeight > 0.12) {
      this.itemObsCount.set(dominantLine.itemId, prevN + obsWeight);
      this.itemObsSum.set(dominantLine.itemId, prevSum + impliedItemDur * obsWeight);
    }

    if (cat && obsWeight > 0.18) {
      const nextCatN = cat.obsCount + obsWeight;
      const lr = obsWeight / Math.min(24, nextCatN + 1.4);
      cat.mean = clamp(cat.mean + lr * (impliedItemDur - cat.mean), 2.0, 16.0);
      cat.variance = Math.max(0.8, cat.variance * 0.96 + 0.04 * (impliedItemDur - cat.mean) ** 2);
      cat.obsCount = nextCatN;
    }

    // 2c. Update modifier posteriors via Bayesian shrinkage step
    if (hasMods && robustWeight > 0.35 && queueCleanWeight > 0.35) {
      const modResidualPerMod = (residual * 0.72) / dominantLine.modifiers.length;
      for (const mId of dominantLine.modifiers) {
        const curMean = this.modMean.get(mId) ?? 0;
        const curVar = this.modVar.get(mId) ?? 2.8;
        const curN = this.modCount.get(mId) ?? 0;
        const obsVar = 2.1 / Math.max(0.25, robustWeight * queueCleanWeight);
        const gain = curVar / (curVar + obsVar);
        const nextMean = clamp(curMean + gain * modResidualPerMod, -0.4, 7.5);
        this.modMean.set(mId, nextMean);
        this.modVar.set(mId, Math.max(0.14, (1 - gain) * curVar));
        this.modCount.set(mId, curN + 1);
      }
    }
  }

  getLatentSpeedState(nowMin: number): { speed: number; low: number; high: number } {
    const { speed, logS, logSSd } = this.getEffectiveSpeedEstimate(nowMin);
    return {
      speed,
      low: Math.exp(logS - 1.645 * logSSd),
      high: Math.exp(logS + 1.645 * logSSd),
    };
  }

  getPosteriorSnapshot(): PosteriorRecoveryRow[] {
    const rows: PosteriorRecoveryRow[] = [];

    for (const item of this.catalog.staticItems) {
      const gt = this.catalog.gtMap.get(item.id)!;
      const post = this.getItemPosterior(item.id);
      const ciHalf = 1.645 * post.sd * 0.65;
      rows.push({
        kind: 'item',
        id: item.id,
        name: item.name,
        categoryOrStation:
          this.catalog.id === 'longtail_54'
            ? `${STATIONS[item.station].shortName} · ${item.categoryName}`
            : STATIONS[item.station].shortName,
        observations: Math.round(post.obs),
        trueMeanMin: gt.trueMeanMin,
        inferredMeanMin: post.mean,
        ciLowMin: Math.max(1.0, post.mean - ciHalf),
        ciHighMin: post.mean + ciHalf,
        absErrorMin: Math.abs(post.mean - gt.trueMeanMin),
        priorMeanMin: this.itemPriorMean.get(item.id) ?? 6.8,
        unit: 'min',
      });
    }

    for (const mod of MODIFIERS_STATIC) {
      const gt = MOD_GT_MAP.get(mod.id)!;
      const post = this.getModifierPosterior(mod.id);
      const ciHalf = 1.645 * post.sd;
      rows.push({
        kind: 'modifier',
        id: mod.id,
        name: mod.name,
        categoryOrStation: 'Modifier',
        observations: post.obs,
        trueMeanMin: gt.trueAddMin,
        inferredMeanMin: post.mean,
        ciLowMin: Math.max(-0.5, post.mean - ciHalf),
        ciHighMin: post.mean + ciHalf,
        absErrorMin: Math.abs(post.mean - gt.trueAddMin),
        priorMeanMin: 0.0,
        unit: 'min',
      });
    }

    for (const st of STATION_ORDER) {
      const meta = STATIONS[st];
      const post = this.getBatchBetaPosterior(st);
      const ciHalf = 1.645 * Math.sqrt(post.variance);
      rows.push({
        kind: 'batching',
        id: `beta_${st}`,
        name: `${meta.name} (β_${st})`,
        categoryOrStation: meta.shortName,
        observations: post.obsCount,
        trueMeanMin: meta.trueBatchBeta,
        inferredMeanMin: post.mean,
        ciLowMin: Math.max(0.0, post.mean - ciHalf),
        ciHighMin: Math.min(1.1, post.mean + ciHalf),
        absErrorMin: Math.abs(post.mean - meta.trueBatchBeta),
        priorMeanMin: 0.45,
        unit: 'ratio',
      });
    }

    return rows;
  }
}

/**
 * TIER C (FULL-INFORMATION 1): Live Staffing + Physical Station Queue Parametric Model.
 */
export class FullInfoStaffingQueueEstimator {
  private readonly rng: SeededRng;

  constructor(seed: number) {
    this.rng = new SeededRng(seed ^ 0x9e3779);
  }

  predict(arrival: PosOrderArrival, telemetry: FullInfoTelemetrySnapshot): OrderForecast {
    const stationItems: Record<StationId, number[]> = { grill: [], fryer: [], cold: [] };
    for (const line of arrival.items) {
      const gt = MENU_GT_MAP.get(line.itemId)!;
      let modAdd = 0;
      for (const mId of line.modifiers) {
        modAdd += MOD_GT_MAP.get(mId)?.nominalAddMin ?? 0;
      }
      const nomItem = gt.nominalRecipeMin + modAdd;
      for (let q = 0; q < line.quantity; q++) {
        stationItems[gt.station].push(nomItem);
      }
    }

    const activeStations: StationId[] = [];
    const nomStationWork: Record<StationId, number> = { grill: 0, fryer: 0, cold: 0 };
    for (const st of STATION_ORDER) {
      const arr = stationItems[st];
      if (arr.length === 0) continue;
      activeStations.push(st);
      arr.sort((a, b) => b - a);
      let work = arr[0];
      const nomBeta = STATIONS[st].nominalBatchBeta;
      for (let i = 1; i < arr.length; i++) work += nomBeta * arr[i];
      nomStationWork[st] = work;
    }

    const s = telemetry.trueSpeedMultiplier;
    const stSpeed = (st: StationId) => telemetry.stationSpeedMultiplier?.[st] ?? s;
    const totalQty = arrival.items.reduce((acc, it) => acc + it.quantity, 0);
    const passBase = 1.8 + 0.25 * totalQty + (arrival.channel === 'delivery_3p' ? 0.35 : 0);

    const sampleRng = this.rng.fork(arrival.orderNumber * 6151 + 71);
    const numSamples = 40;
    const samples: number[] = new Array(numSamples);

    let govSt: StationId = activeStations[0] ?? 'grill';
    let bestFinish = -1;
    for (const st of activeStations) {
      const f = telemetry.stationQueueWaitMin[st] + nomStationWork[st] / stSpeed(st);
      if (f > bestFinish) {
        bestFinish = f;
        govSt = st;
      }
    }

    for (let m = 0; m < numSamples; m++) {
      let maxFinish = 0;
      for (const st of activeStations) {
        const qWait = telemetry.stationQueueWaitMin[st];
        const prepDraw = sampleRng.logNormal(nomStationWork[st] / stSpeed(st), 0.24);
        const f = qWait + prepDraw;
        if (f > maxFinish) maxFinish = f;
      }
      const passDraw = sampleRng.logNormal(passBase / Math.sqrt(s), 0.24);
      samples[m] = Math.max(2.0, maxFinish + passDraw);
    }

    samples.sort((a, b) => a - b);
    let mean = 0;
    for (let i = 0; i < numSamples; i++) mean += samples[i];
    mean /= numSamples;
    let sq = 0;
    for (let i = 0; i < numSamples; i++) sq += (samples[i] - mean) ** 2;
    const sd = Math.sqrt(sq / (numSamples - 1));

    const p50 = quantileSorted(samples, 0.5);
    return {
      modelId: 'full_info_staffing',
      pointMin: p50,
      p50,
      p70: quantileSorted(samples, 0.7),
      p80: quantileSorted(samples, 0.8),
      p90: quantileSorted(samples, 0.9),
      p95: quantileSorted(samples, 0.95),
      meanMin: mean,
      sdMin: sd,
      diagnostics: {
        inferredQueueWaitMin: telemetry.stationQueueWaitMin[govSt],
        inferredPrepBottleneckMin: nomStationWork[govSt] / s,
        inferredPassMin: passBase / Math.sqrt(s),
        inferredSpeed: s,
        inferredSpeedLow: s,
        inferredSpeedHigh: s,
        governingStation: govSt,
        epistemicSdMin: 0.4,
        aleatoricSdMin: sd,
      },
    };
  }

  predictTypicalOnlineQuote(
    telemetry: FullInfoTelemetrySnapshot,
    probeIndex: number,
  ): { p50: number; p80: number } {
    const probeOrder: PosOrderArrival = {
      orderId: `fi_probe_${probeIndex}`,
      orderNumber: 95000 + probeIndex,
      arrivedAtMin: telemetry.timestampMin,
      channel: 'delivery_3p',
      platform: 'DoorDash',
      items: [
        { itemId: 'smash_burger', categoryId: 'grill_mains', station: 'grill', quantity: 1, modifiers: [] },
        { itemId: 'truffle_fries', categoryId: 'fryer_oven', station: 'fryer', quantity: 1, modifiers: [] },
      ],
    };
    const fc = this.predict(probeOrder, telemetry);
    return { p50: fc.p50, p80: fc.p80 };
  }
}

/**
 * TIER C (FULL-INFORMATION 2): Theoretical Oracle (Irreducible Aleatoric Floor).
 * Knows exact true item/modifier LogNormal params, true station batching beta_s,
 * true cookNoiseMultiplier, refire rate, physical station queues, and live s_t.
 */
export class TheoreticalOracleEstimator {
  private readonly rng: SeededRng;
  private readonly cookNoiseMultiplier: number;
  private readonly refireRate: number;
  private readonly adversarialRealism: boolean;

  constructor(
    seed: number,
    cookNoiseMultiplier = 1.0,
    refireRate = 0.0,
    adversarialRealism = false,
  ) {
    this.rng = new SeededRng(seed ^ 0x3c6ef3);
    this.cookNoiseMultiplier = cookNoiseMultiplier;
    this.refireRate = refireRate;
    this.adversarialRealism = adversarialRealism;
  }

  predict(arrival: PosOrderArrival, telemetry: FullInfoTelemetrySnapshot): OrderForecast {
    const stationItems: Record<StationId, { mean: number; cv: number }[]> = {
      grill: [],
      fryer: [],
      cold: [],
    };

    for (const line of arrival.items) {
      const gt = MENU_GT_MAP.get(line.itemId)!;
      let modAdd = 0;
      for (const mId of line.modifiers) {
        modAdd += computePhysicalModifierAdd(mId, gt.trueMeanMin, this.adversarialRealism);
      }
      const trueMean = gt.trueMeanMin + modAdd;
      const trueCv = gt.trueCv * this.cookNoiseMultiplier;
      for (let q = 0; q < line.quantity; q++) {
        stationItems[gt.station].push({ mean: trueMean, cv: trueCv });
      }
    }

    const activeStations: StationId[] = [];
    for (const st of STATION_ORDER) {
      if (stationItems[st].length > 0) activeStations.push(st);
    }

    const s = telemetry.trueSpeedMultiplier;
    const stSpeed = (st: StationId) => telemetry.stationSpeedMultiplier?.[st] ?? s;
    const totalQty = arrival.items.reduce((acc, it) => acc + it.quantity, 0);
    const passBase =
      (this.adversarialRealism ? 2.1 : 1.8) +
      0.25 * totalQty +
      (arrival.channel === 'delivery_3p' ? (this.adversarialRealism ? 0.65 : 0.35) : 0);

    const sampleRng = this.rng.fork(arrival.orderNumber * 8191 + 29);
    const numSamples = 48;
    const samples: number[] = new Array(numSamples);

    for (let m = 0; m < numSamples; m++) {
      let maxFinish = 0;
      for (const st of activeStations) {
        const list = stationItems[st];
        const draws = list.map((x) => sampleRng.logNormal(x.mean, x.cv));
        draws.sort((a, b) => b - a);
        let work = draws[0];
        const trueBeta = STATIONS[st].trueBatchBeta;
        for (let i = 1; i < draws.length; i++) work += trueBeta * draws[i];
        const finish = telemetry.stationQueueWaitMin[st] + work / stSpeed(st);
        if (finish > maxFinish) maxFinish = finish;
      }
      const refireDraw =
        this.refireRate > 0 && sampleRng.next() < this.refireRate
          ? sampleRng.logNormal(6.5, 0.34)
          : 0;
      let noteHold = 0;
      if (this.adversarialRealism) {
        if (sampleRng.next() < 0.085) noteHold += 2.5 + sampleRng.next() * 4.5;
        if (arrival.channel === 'dine_in' && arrival.items.length >= 2 && sampleRng.next() < 0.1) {
          noteHold += 4.0 + sampleRng.next() * 5.0;
        }
      }
      const passDraw = sampleRng.logNormal(
        passBase / Math.sqrt(s),
        this.adversarialRealism ? 0.35 : 0.24,
      );
      samples[m] = Math.max(2.0, maxFinish + refireDraw + noteHold + passDraw);
    }

    samples.sort((a, b) => a - b);
    let mean = 0;
    for (let i = 0; i < numSamples; i++) mean += samples[i];
    mean /= numSamples;
    let sq = 0;
    for (let i = 0; i < numSamples; i++) sq += (samples[i] - mean) ** 2;
    const sd = Math.sqrt(sq / (numSamples - 1));

    const p50 = quantileSorted(samples, 0.5);
    return {
      modelId: 'oracle',
      pointMin: p50,
      p50,
      p70: quantileSorted(samples, 0.7),
      p80: quantileSorted(samples, 0.8),
      p90: quantileSorted(samples, 0.9),
      p95: quantileSorted(samples, 0.95),
      meanMin: mean,
      sdMin: sd,
    };
  }
}
