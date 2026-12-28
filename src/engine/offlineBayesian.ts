import {
  getMenuCatalog,
  getPhysicalStationServers,
  MOD_GT_MAP,
  MODIFIERS_GROUND_TRUTH,
  MODIFIERS_STATIC,
  STATIONS,
  STATION_ORDER,
  type MenuCatalog,
} from './menu';
import { SeededRng } from './rng';
import type {
  MenuProfileId,
  OfflineHistoryDays,
  OfflineModelReport,
  OfflineParameterPosterior,
  OfflinePriorBundle,
  OfflineResidualPoint,
  OrderChannel,
  OrderLineItem,
  StationId,
} from './types';

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

interface HistoricalObservation {
  orderId: string;
  dayIndex: number;
  isHoldout: boolean;
  /** Strictly observable POS arrival timestamp within the shift (min). */
  arrivedAtMin: number;
  /** Strictly observable POS bump timestamp within the shift (min). */
  observedPosBumpAtMin: number;
  /** Strictly observable raw POS total duration (observedPosBumpAtMin - arrivedAtMin). */
  observedPosTotalMin: number;
  channel: OrderChannel;
  /** Items stamped with OBSERVABLE static POS categoryId & station (may be messy/misrouted!). */
  items: OrderLineItem[];
  isBatchBumpBurst: boolean;
  // --- Hidden ground-truth fields (STRICTLY for post-hoc evaluation/scatter, NEVER read by solver) ---
  trueGoverningStation: StationId;
  trueActiveMin: number;
  anomalyKind: 'clean' | 'refire' | 'kds_late' | 'kds_premature';
}

/**
 * Invert an N×N symmetric positive-definite matrix via Gauss-Jordan elimination
 * with partial pivoting. Returns the exact inverse (Laplace posterior covariance).
 */
function invertMatrix(A: number[][]): number[][] {
  const n = A.length;
  const M: number[][] = Array.from({ length: n }, (_, i) => [
    ...A[i],
    ...Array.from({ length: n }, (_, j) => (i === j ? 1 : 0)),
  ]);

  for (let col = 0; col < n; col++) {
    let pivotRow = col;
    let maxAbs = Math.abs(M[col][col]);
    for (let r = col + 1; r < n; r++) {
      const v = Math.abs(M[r][col]);
      if (v > maxAbs) {
        maxAbs = v;
        pivotRow = r;
      }
    }
    if (pivotRow !== col) {
      const tmp = M[col];
      M[col] = M[pivotRow];
      M[pivotRow] = tmp;
    }
    const pivot = Math.abs(M[col][col]) < 1e-10 ? 1e-10 : M[col][col];
    for (let j = col; j < 2 * n; j++) {
      M[col][j] /= pivot;
    }
    for (let r = 0; r < n; r++) {
      if (r === col) continue;
      const factor = M[r][col];
      if (Math.abs(factor) < 1e-14) continue;
      for (let j = col; j < 2 * n; j++) {
        M[r][j] -= factor * M[col][j];
      }
    }
  }

  return M.map((row) => row.slice(n));
}

/**
 * Computes physical modifier prep addition.
 * Under Adversarial Realism, modifiers like "Well Done" interact non-linearly with dish cook time
 * (e.g., +1.9m on a thin smash burger vs. +6.0m on a thick dry-aged ribeye).
 */
export function computePhysicalModifierAdd(
  modId: string,
  itemTrueMeanMin: number,
  adversarialRealism: boolean,
): number {
  const base = MOD_GT_MAP.get(modId)?.trueAddMin ?? 0;
  if (!adversarialRealism || base <= 0.2) return base;
  if (modId === 'well_done') {
    return base * clamp(0.42 + 0.088 * itemTrueMeanMin, 0.55, 1.85);
  }
  if (modId === 'gf_crust' || modId === 'extra_crispy') {
    return base * clamp(0.72 + 0.038 * itemTrueMeanMin, 0.78, 1.42);
  }
  return base;
}

/**
 * Generate a multi-day historical POS corpus with STRICT leak-free observable timestamps:
 * - Realistic dinner waves (up to ~38 ord/hr) so real queues form during historical shifts
 * - Realistic day-to-day crew speed variation (±10% standard, ±20% station-specific under Adversarial)
 * - Two-sided KDS corruption: late forgotten/batch bumps AND premature screen-gaming bumps
 * - Under Adversarial Realism: mismatched physical server counts, messy diner POS categories,
 *   ~15% misrouted stations, item×modifier interactions, unobserved free-text/coursing holds,
 *   and cross-ticket fryer/grill batching
 * - Strict FORWARD TEMPORAL holdout split (final 20% of historical days)
 */
function generateHistoricalPosCorpus(
  seed: number,
  catalog: MenuCatalog,
  historyDays: OfflineHistoryDays,
  cookNoiseMultiplier: number,
  refireRate: number,
  kdsBumpNoiseRate: number,
  prematureBumpRate: number,
  adversarialRealism: boolean,
): { obs: HistoricalObservation[]; holdoutDays: number } {
  const rng = new SeededRng(
    (seed * 2654435761) ^
      (historyDays * 97531) ^
      (catalog.id === 'longtail_54' ? 0x54a9 : 0x14a9) ^
      (adversarialRealism ? 0xadd1 : 0x0),
  );
  const ticketsPerDay =
    historyDays === 3 ? 115 : historyDays === 7 ? 115 : historyDays === 14 ? 112 : 106;
  const itemWeights = catalog.groundTruth.map((m) => m.popularityWeight);
  const obs: HistoricalObservation[] = [];

  // Strict forward temporal holdout: last ~20% of days (min 1 day)
  const holdoutDays = Math.max(1, Math.round(historyDays * 0.2));
  const holdoutStartDay = historyDays - holdoutDays;

  let globalIdx = 0;
  for (let day = 0; day < historyDays; day++) {
    // Realistic day-to-day crew skill / staffing drift (station-specific under Adversarial Realism!)
    const dayGlobalSpeed = clamp(
      1.0 + rng.normal() * (adversarialRealism ? 0.14 : 0.085),
      adversarialRealism ? 0.72 : 0.82,
      adversarialRealism ? 1.28 : 1.18,
    );
    const dayStationSpeed: Record<StationId, number> = adversarialRealism
      ? {
          grill: clamp(dayGlobalSpeed * (1.0 + rng.normal() * 0.13), 0.62, 1.32),
          fryer: clamp(dayGlobalSpeed * (1.0 + rng.normal() * 0.13), 0.65, 1.32),
          cold: clamp(dayGlobalSpeed * (1.0 + rng.normal() * 0.11), 0.7, 1.32),
        }
      : { grill: dayGlobalSpeed, fryer: dayGlobalSpeed, cold: dayGlobalSpeed };

    const physServers = getPhysicalStationServers(adversarialRealism, day + seed);
    const serverFree: Record<StationId, number[]> = {
      grill: Array(physServers.grill).fill(0),
      fryer: Array(physServers.fryer).fill(0),
      cold: Array(physServers.cold).fill(0),
    };

    // Track recent SKU drops per station for physical cross-ticket batching
    const lastSkuDropAt: Record<string, number> = {};

    let t = 1.0;
    let lastPosBumpMin = -10;

    for (let k = 0; k < ticketsPerDay; k++) {
      globalIdx += 1;
      // Realistic dinner rush curve (quiet open -> ~38-42 ord/hr peak -> tail) so queues actually form!
      const frac = k / ticketsPerDay;
      const wave = 0.78 + 0.88 * Math.sin(Math.PI * frac) ** 1.3;
      const ratePerMin = (29 / 60) * wave;
      t += rng.exponential(ratePerMin);

      const channel: OrderChannel =
        rng.next() < 0.55 ? 'delivery_3p' : rng.next() < 0.78 ? 'pickup_online' : 'dine_in';

      const uSize = rng.next();
      const numLines = uSize < 0.28 ? 1 : uSize < 0.68 ? 2 : uSize < 0.9 ? 3 : 4;
      const obsItems: OrderLineItem[] = [];
      const used = new Set<string>();

      // Physical cook draws happen on TRUE physical station (`gt.station`),
      // while POS tickets carry OBSERVABLE static metadata (`staticMeta.station`, `staticMeta.categoryId`)!
      const stationDraws: Record<StationId, number[]> = { grill: [], fryer: [], cold: [] };
      const stationSkuIds: Record<StationId, string[]> = { grill: [], fryer: [], cold: [] };

      for (let li = 0; li < numLines; li++) {
        let picked = rng.weightedPick(catalog.groundTruth, itemWeights);
        if (used.has(picked.id) && li < 3) {
          picked = rng.weightedPick(catalog.groundTruth, itemWeights);
        }
        used.add(picked.id);
        const qty = rng.next() < 0.18 ? 2 : 1;
        const modifiers: string[] = [];
        for (const mod of MODIFIERS_GROUND_TRUTH) {
          if (!mod.appliesToStations.includes(picked.station)) continue;
          if (rng.next() < mod.frequency * 1.05 && modifiers.length < 2) {
            modifiers.push(mod.id);
          }
        }

        const staticMeta = catalog.staticMap.get(picked.id)!;
        obsItems.push({
          itemId: picked.id,
          categoryId: staticMeta.categoryId,
          station: staticMeta.station,
          quantity: qty,
          modifiers,
        });

        let modAdd = 0;
        for (const mId of modifiers) {
          modAdd += computePhysicalModifierAdd(mId, picked.trueMeanMin, adversarialRealism);
        }
        for (let q = 0; q < qty; q++) {
          let draw = rng.logNormal(picked.trueMeanMin + modAdd, picked.trueCv * cookNoiseMultiplier);
          // Cross-ticket batching under Adversarial Realism (fryer/grill re-use on identical SKU within 1.8m)
          if (
            adversarialRealism &&
            picked.station !== 'cold' &&
            lastSkuDropAt[picked.id] !== undefined &&
            t - lastSkuDropAt[picked.id] <= 1.8
          ) {
            draw *= 0.68;
          }
          stationDraws[picked.station].push(draw);
          stationSkuIds[picked.station].push(picked.id);
        }
        lastSkuDropAt[picked.id] = t;
      }

      const stationBaseWork: Record<StationId, number> = { grill: 0, fryer: 0, cold: 0 };
      for (const st of STATION_ORDER) {
        const arr = stationDraws[st];
        if (arr.length === 0) continue;
        arr.sort((a, b) => b - a);
        let work = arr[0];
        const beta = STATIONS[st].trueBatchBeta;
        for (let j = 1; j < arr.length; j++) work += beta * arr[j];
        stationBaseWork[st] = work;
      }

      let trueGoverningStation: StationId = 'grill';
      let maxRelFinish = -1;
      let govPrep = 0;

      for (const st of STATION_ORDER) {
        const baseWork = stationBaseWork[st];
        if (baseWork <= 0) continue;
        const servers = serverFree[st];
        let minIdx = 0;
        for (let s = 1; s < servers.length; s++) {
          if (servers[s] < servers[minIdx]) minIdx = s;
        }
        const startAt = Math.max(t, servers[minIdx]);
        const prep = baseWork / dayStationSpeed[st];
        const finishAbs = startAt + prep;
        servers[minIdx] = finishAbs;

        if (finishAbs - t > maxRelFinish) {
          maxRelFinish = finishAbs - t;
          trueGoverningStation = st;
          govPrep = prep;
        }
      }

      const totalQty = obsItems.reduce((a, it) => a + it.quantity, 0);
      const passMean =
        (adversarialRealism ? 2.1 : 1.8) +
        0.25 * totalQty +
        (channel === 'delivery_3p' ? (adversarialRealism ? 0.65 : 0.35) : 0);
      const passDur = rng.logNormal(passMean, adversarialRealism ? 0.35 : 0.24);

      // Unobserved free-text notes (allergies / special instructions) & dine-in coursing holds
      let unobservedNoteHold = 0;
      if (adversarialRealism) {
        if (rng.next() < 0.085) {
          unobservedNoteHold += 2.5 + rng.next() * 4.5;
        }
        if (channel === 'dine_in' && numLines >= 2 && rng.next() < 0.1) {
          unobservedNoteHold += 4.0 + rng.next() * 5.0;
        }
      }

      // Refire anomaly
      const refireAdded =
        refireRate > 0 && rng.next() < refireRate ? rng.logNormal(6.5, 0.34) : 0;

      const trueCompletedAt = t + maxRelFinish + refireAdded + unobservedNoteHold + passDur;
      const trueActiveMin = govPrep + refireAdded + unobservedNoteHold;

      // Two-Sided Human KDS Bump Corruption (POS-only noise):
      // 1) Premature KDS bump ("gaming the screen" — cook clears early before food finishes)
      // 2) Forgotten late bump or batch-cleared burst
      let posBumpAt = trueCompletedAt;
      let anomalyKind: HistoricalObservation['anomalyKind'] =
        refireAdded > 0.5 ? 'refire' : 'clean';

      const uKds = rng.next();
      if (prematureBumpRate > 0 && uKds < prematureBumpRate) {
        const trueDur = trueCompletedAt - t;
        const earlyFactor = 0.36 + rng.next() * 0.28; // Bumped at 36%–64% of true time!
        posBumpAt = t + Math.max(2.0, trueDur * earlyFactor);
        anomalyKind = 'kds_premature';
      } else if (kdsBumpNoiseRate > 0 && uKds < prematureBumpRate + kdsBumpNoiseRate) {
        let kdsDelay = 0;
        let isBatchBump = false;
        if (rng.next() < 0.62) {
          kdsDelay = 3.5 + rng.next() * 6.5;
        } else {
          isBatchBump = true;
          kdsDelay = 1.6 + rng.next() * 3.4;
        }
        posBumpAt = trueCompletedAt + kdsDelay;
        if (
          isBatchBump &&
          lastPosBumpMin >= trueCompletedAt &&
          lastPosBumpMin - trueCompletedAt <= 5.5
        ) {
          posBumpAt = lastPosBumpMin + 0.08;
        }
        anomalyKind = 'kds_late';
      }

      const isBatchBumpBurst = Math.abs(posBumpAt - lastPosBumpMin) < 0.25;
      lastPosBumpMin = posBumpAt;

      obs.push({
        orderId: `HIST-${String(globalIdx).padStart(4, '0')}`,
        dayIndex: day,
        isHoldout: day >= holdoutStartDay, // STRICT forward temporal holdout!
        arrivedAtMin: t,
        observedPosBumpAtMin: posBumpAt,
        observedPosTotalMin: Math.max(1.5, posBumpAt - t),
        channel,
        items: obsItems,
        isBatchBumpBurst,
        trueGoverningStation,
        trueActiveMin,
        anomalyKind,
      });
    }
  }

  return { obs, holdoutDays };
}

/**
 * Offline Joint Hierarchical Bayesian Model (Student-t ν=4 IRLS + Laplace Posterior).
 *
 * Strictly observable-only:
 * - Estimates historical queue waits PURELY by replaying observable POS arrival/bump
 *   timestamps across generic nominal server slots (ZERO access to hidden `govWait` or `passMean`)
 * - Evaluates out-of-sample on a strict FORWARD TEMPORAL holdout (final 20% of days)
 * - Handles two-sided KDS corruption (both forgotten late bumps & premature screen gaming)
 */
export function fitOfflineJointBayesianModel(params: {
  seed: number;
  menuProfile?: MenuProfileId;
  historyDays: OfflineHistoryDays;
  cookNoiseMultiplier: number;
  refireRate: number;
  kdsBumpNoiseRate: number;
  prematureBumpRate?: number;
  adversarialRealism?: boolean;
}): OfflineModelReport {
  const tStart = typeof performance !== 'undefined' ? performance.now() : Date.now();
  const {
    seed,
    menuProfile = 'compact_14',
    historyDays,
    cookNoiseMultiplier,
    refireRate,
    kdsBumpNoiseRate,
    prematureBumpRate = 0.04,
    adversarialRealism = false,
  } = params;

  const catalog = getMenuCatalog(menuProfile, adversarialRealism);

  const { obs: corpus, holdoutDays } = generateHistoricalPosCorpus(
    seed,
    catalog,
    historyDays,
    cookNoiseMultiplier,
    refireRate,
    kdsBumpNoiseRate,
    prematureBumpRate,
    adversarialRealism,
  );

  const trainObs = corpus.filter((o) => !o.isHoldout);
  const holdoutObs = corpus.filter((o) => o.isHoldout);

  // Parameter index layout: [0..nItems-1] items, [nItems..nItems+nMods-1] modifiers, [..P-1] station batching beta_s
  const nItems = catalog.staticItems.length;
  const nMods = MODIFIERS_STATIC.length;
  const nStations = STATION_ORDER.length;
  const P = nItems + nMods + nStations;

  const itemIdx = new Map<string, number>();
  catalog.staticItems.forEach((m, i) => itemIdx.set(m.id, i));
  const modIdx = new Map<string, number>();
  MODIFIERS_STATIC.forEach((m, i) => modIdx.set(m.id, nItems + i));
  const stIdx = new Map<StationId, number>();
  STATION_ORDER.forEach((st, i) => stIdx.set(st, nItems + nMods + i));

  // Initial parameter vector θ (neutral Day-1 priors)
  const theta = new Array<number>(P).fill(0);
  for (let i = 0; i < nItems; i++) theta[i] = 6.8;
  for (let m = 0; m < nMods; m++) theta[nItems + m] = 0.0;
  for (let s = 0; s < nStations; s++) theta[nItems + nMods + s] = 0.45;

  // Empirical-Bayes hierarchical category means μ_c
  const uniqueCats = Array.from(new Set(catalog.staticItems.map((m) => m.categoryId)));
  const catMeans: Record<string, number> = {};
  const catVars: Record<string, number> = {};
  for (const c of uniqueCats) {
    catMeans[c] = 6.8;
    catVars[c] = 4.5;
  }

  // Helper: evaluate governing-station forward prediction and Jacobian row strictly from observable POS items & curTheta
  const evalObs = (
    o: HistoricalObservation,
    curTheta: number[],
    curCv: number,
  ): {
    pred: number;
    govSt: StationId;
    stationWork: Record<StationId, number>;
    grad: number[];
    isMulti: boolean;
    dominantItemIndex: number;
    singleStationClean: boolean;
  } => {
    let bestSt: StationId = 'grill';
    let bestWork = -1;
    let secondWork = 0;

    type UnitTerm = { itemI: number; modIndices: number[]; dur: number };
    const stUnits: Record<StationId, UnitTerm[]> = { grill: [], fryer: [], cold: [] };
    const stationWork: Record<StationId, number> = { grill: 0, fryer: 0, cold: 0 };

    for (const line of o.items) {
      const iI = itemIdx.get(line.itemId)!;
      const mIndices = line.modifiers.map((mId) => modIdx.get(mId)!).filter((x) => x !== undefined);
      let d = curTheta[iI];
      for (const mi of mIndices) d += curTheta[mi];
      d = Math.max(1.4, d);
      for (let q = 0; q < line.quantity; q++) {
        stUnits[line.station].push({ itemI: iI, modIndices: mIndices, dur: d });
      }
    }

    for (const st of STATION_ORDER) {
      const arr = stUnits[st];
      if (arr.length === 0) continue;
      arr.sort((a, b) => b.dur - a.dur);
      const beta = curTheta[stIdx.get(st)!];
      let w = arr[0].dur;
      for (let j = 1; j < arr.length; j++) w += beta * arr[j].dur;
      stationWork[st] = w;
      if (w > bestWork) {
        secondWork = bestWork > 0 ? bestWork : secondWork;
        bestWork = w;
        bestSt = st;
      } else if (w > secondWork) {
        secondWork = w;
      }
    }

    const units = stUnits[bestSt];
    const bIdx = stIdx.get(bestSt)!;
    const beta = curTheta[bIdx];
    const grad = new Array<number>(P).fill(0);

    if (units.length === 0) {
      return {
        pred: 6.0,
        govSt: bestSt,
        stationWork,
        grad,
        isMulti: false,
        dominantItemIndex: 0,
        singleStationClean: false,
      };
    }

    const d1 = units[0].dur;
    const d2 = units.length > 1 ? units[1].dur : 0;
    const closeness = d2 / Math.max(1.5, d1);
    const orderStatShift =
      units.length > 1 && closeness > 0.5
        ? 0.44 * curCv * (1 - beta) * d2 * Math.min(1, (closeness - 0.45) / 0.55)
        : 0;

    let extraSum = 0;
    grad[units[0].itemI] += 1.0;
    for (const mi of units[0].modIndices) grad[mi] += 1.0;

    for (let j = 1; j < units.length; j++) {
      extraSum += units[j].dur;
      grad[units[j].itemI] += beta;
      for (const mi of units[j].modIndices) grad[mi] += beta;
    }

    if (units.length > 1) {
      const dOrderStatDBeta =
        closeness > 0.5
          ? -0.44 * curCv * d2 * Math.min(1, (closeness - 0.45) / 0.55)
          : 0;
      grad[bIdx] = extraSum + dOrderStatDBeta;
    }

    const pred = d1 + beta * extraSum + orderStatShift;
    const singleStationClean = secondWork === 0 || bestWork >= secondWork + 1.2;

    return {
      pred,
      govSt: bestSt,
      stationWork,
      grad,
      isMulti: units.length > 1,
      dominantItemIndex: units[0].itemI,
      singleStationClean,
    };
  };

  /**
   * LEAK-FREE Observable-Only Virtual Queue Replay:
   * Reconstructs estimated queue wait & implied active cook time strictly from
   * raw POS timestamps (`arrivedAtMin`, `observedPosBumpAtMin`), generic assumed
   * server counts (`5 / 5 / 3`), and a generic uncalibrated pass estimate (`2.1 + 0.2*qty`).
   */
  const estimateObservableActiveTimes = (
    subset: HistoricalObservation[],
    curTheta: number[],
    curCv: number,
  ): { estQueueWait: number[]; impliedActivePos: number[] } => {
    const estQueueWait = new Array<number>(subset.length).fill(0);
    const impliedActivePos = new Array<number>(subset.length).fill(0);

    // Group indices by day so each historical shift replays cleanly from t=0
    const byDay = new Map<number, number[]>();
    for (let idx = 0; idx < subset.length; idx++) {
      const d = subset[idx].dayIndex;
      const list = byDay.get(d);
      if (list) list.push(idx);
      else byDay.set(d, [idx]);
    }

    for (const dayIndices of byDay.values()) {
      // Estimator ONLY knows generic nominal server counts (may be wrong under Adversarial Realism!)
      const serverFree: Record<StationId, number[]> = {
        grill: Array(STATIONS.grill.nominalServers).fill(0),
        fryer: Array(STATIONS.fryer.nominalServers).fill(0),
        cold: Array(STATIONS.cold.nominalServers).fill(0),
      };

      for (const idx of dayIndices) {
        const o = subset[idx];
        const ev = evalObs(o, curTheta, curCv);
        const totalQty = o.items.reduce((a, it) => a + it.quantity, 0);
        // Generic uncalibrated pass/expedite estimate (estimator does NOT know exact true pass formula!)
        const genericPassEst = 2.0 + 0.18 * totalQty;

        let govWaitEst = 0;
        for (const st of STATION_ORDER) {
          const w = ev.stationWork[st];
          if (w <= 0) continue;
          const servers = serverFree[st];
          let minIdx = 0;
          for (let s = 1; s < servers.length; s++) {
            if (servers[s] < servers[minIdx]) minIdx = s;
          }
          const startAt = Math.max(o.arrivedAtMin, servers[minIdx]);
          const wait = startAt - o.arrivedAtMin;
          // Anchor server release to observed POS bump (clamped against premature/late KDS bumps!)
          const nominalFinish = startAt + w;
          const bumpMinusPass = o.observedPosBumpAtMin - genericPassEst;
          const clampedFinish = clamp(
            bumpMinusPass,
            startAt + w * 0.55,
            startAt + w * 1.85 + 3.0,
          );
          servers[minIdx] =
            st === ev.govSt ? clampedFinish : Math.min(nominalFinish, clampedFinish);
          if (st === ev.govSt) {
            govWaitEst = wait;
          }
        }

        estQueueWait[idx] = govWaitEst;
        impliedActivePos[idx] = Math.max(
          1.2,
          o.observedPosTotalMin - genericPassEst - govWaitEst,
        );
      }
    }

    return { estQueueWait, impliedActivePos };
  };

  // Iterative Reweighted Joint Gauss-Newton + Empirical-Bayes Hierarchical Pooling
  const numIters = 10;
  let inferredCv = 0.25;
  let lastWeights = new Array<number>(trainObs.length).fill(1.0);
  let lastHessianInv: number[][] = Array.from({ length: P }, (_, i) =>
    Array.from({ length: P }, (_, j) => (i === j ? 1 : 0)),
  );
  const obsCountByParam = new Array<number>(P).fill(0);

  let trainDeconv = estimateObservableActiveTimes(trainObs, theta, inferredCv);

  for (let iter = 0; iter < numIters; iter++) {
    // Re-run observable-only virtual queue replay once rough item means are learned
    if (iter === 3 || iter === 6) {
      trainDeconv = estimateObservableActiveTimes(trainObs, theta, inferredCv);
    }

    // 1. Precision-weighted Empirical-Bayes update of hierarchical category means μ_c & τ²_c
    if (iter >= 2) {
      for (const c of uniqueCats) {
        const members = catalog.staticItems.filter((m) => m.categoryId === c);
        let wSum = 0;
        let meanNum = 0;
        for (const m of members) {
          const i = itemIdx.get(m.id)!;
          const prec = 1.0 / Math.max(0.15, lastHessianInv[i][i]);
          wSum += prec;
          meanNum += prec * theta[i];
        }
        const mean = wSum > 0 ? meanNum / wSum : 6.8;
        let vNum = 0;
        for (const m of members) {
          const i = itemIdx.get(m.id)!;
          const prec = 1.0 / Math.max(0.15, lastHessianInv[i][i]);
          vNum += prec * (theta[i] - mean) ** 2;
        }
        const vBetween = wSum > 0 ? vNum / wSum : 2.5;
        catMeans[c] = clamp(mean, 1.4, 15.0);
        // Under noisy diner-facing POS categories, within-category variance naturally widens!
        const minVar = menuProfile === 'longtail_54' && !adversarialRealism ? 0.9 : 1.6;
        const maxVar = adversarialRealism ? 11.0 : menuProfile === 'longtail_54' ? 3.5 : 8.0;
        catVars[c] = clamp(vBetween + 0.65, minVar, maxVar);
      }
    }

    // 2. Build penalized normal equations: (J^T W J + Λ_0) Δθ = J^T W r - Λ_0 (θ - θ_0)
    const H: number[][] = Array.from({ length: P }, () => new Array<number>(P).fill(0));
    const g = new Array<number>(P).fill(0);

    const priorCenter = new Array<number>(P).fill(0);
    const priorPrec = new Array<number>(P).fill(0);
    for (let i = 0; i < nItems; i++) {
      const catId = catalog.staticItems[i].categoryId;
      priorCenter[i] = catMeans[catId];
      priorPrec[i] = 1.0 / Math.max(0.8, catVars[catId]);
    }
    for (let m = 0; m < nMods; m++) {
      priorCenter[nItems + m] = 0.0;
      priorPrec[nItems + m] = 1.0 / (2.5 * 2.5);
    }
    for (let s = 0; s < nStations; s++) {
      priorCenter[nItems + nMods + s] = 0.45;
      priorPrec[nItems + nMods + s] = 1.0 / (0.22 * 0.22);
    }

    for (let p = 0; p < P; p++) {
      H[p][p] += priorPrec[p];
      g[p] -= priorPrec[p] * (theta[p] - priorCenter[p]);
    }

    const absRelErrs: number[] = [];
    const curWeights = new Array<number>(trainObs.length).fill(1.0);
    if (iter === numIters - 1) obsCountByParam.fill(0);

    for (let idx = 0; idx < trainObs.length; idx++) {
      const o = trainObs[idx];
      const obsActive = trainDeconv.impliedActivePos[idx];
      const qEst = trainDeconv.estQueueWait[idx];
      const ev = evalObs(o, theta, inferredCv);
      const resid = obsActive - ev.pred;

      const sigmaK = Math.max(
        1.15,
        Math.sqrt((inferredCv * Math.max(3.5, ev.pred)) ** 2 + (0.38 * qEst) ** 2 + 0.5),
      );
      const stdResid = resid / sigmaK;

      // Two-sided heavy-tailed Student-t (ν=4) IRLS weight:
      // Guards against BOTH right-tail forgotten bumps/refires AND left-tail premature KDS gaming!
      const nu = 4.0;
      const knee = stdResid > 0 ? 1.2 : 1.3;
      let wStudent =
        Math.abs(stdResid) > knee ? (nu + 1) / (nu + stdResid * stdResid) : 1.0;
      if (o.isBatchBumpBurst) wStudent *= 0.25;

      const domWeight = ev.singleStationClean ? 1.0 : 0.45;
      const qWeight = 1.0 / (1.0 + 0.22 * qEst);
      const totalPrecision = (wStudent * domWeight * qWeight) / (sigmaK * sigmaK);

      curWeights[idx] = wStudent;

      if (wStudent > 0.72 && !o.isBatchBumpBurst && qEst < 1.5 && ev.singleStationClean) {
        absRelErrs.push(Math.abs(resid) / Math.max(4.0, ev.pred));
      }

      if (iter === numIters - 1 && wStudent > 0.45) {
        for (let p = 0; p < P; p++) {
          if (Math.abs(ev.grad[p]) > 0.05) obsCountByParam[p] += 1;
        }
      }

      const nonZeroIdx: number[] = [];
      for (let p = 0; p < P; p++) {
        if (Math.abs(ev.grad[p]) > 1e-6) nonZeroIdx.push(p);
      }
      for (const a of nonZeroIdx) {
        const ga = ev.grad[a];
        g[a] += totalPrecision * ga * resid;
        for (const b of nonZeroIdx) {
          H[a][b] += totalPrecision * ga * ev.grad[b];
        }
      }
    }

    lastWeights = curWeights;

    if (absRelErrs.length >= 25) {
      absRelErrs.sort((a, b) => a - b);
      const medAbsRel = absRelErrs[Math.floor(absRelErrs.length * 0.5)];
      inferredCv = clamp(medAbsRel / 0.675, 0.14, 0.48);
    }

    const Hinv = invertMatrix(H);
    lastHessianInv = Hinv;
    const stepScale = iter < 3 ? 0.75 : 0.9;

    for (let p = 0; p < P; p++) {
      let step = 0;
      for (let q = 0; q < P; q++) step += Hinv[p][q] * g[q];
      theta[p] += stepScale * step;

      if (p < nItems) {
        theta[p] = clamp(theta[p], 1.2, 18.0);
      } else if (p < nItems + nMods) {
        theta[p] = clamp(theta[p], -0.6, 7.5);
      } else {
        theta[p] = clamp(theta[p], 0.08, 0.96);
      }
    }
  }

  // Raw unpooled solo-item sample means strictly from leak-free observable active times
  const rawItemSum = new Array<number>(nItems).fill(0);
  const rawItemCnt = new Array<number>(nItems).fill(0);
  for (let idx = 0; idx < trainObs.length; idx++) {
    const o = trainObs[idx];
    if (
      o.items.length === 1 &&
      o.items[0].quantity === 1 &&
      o.items[0].modifiers.length === 0 &&
      trainDeconv.estQueueWait[idx] < 2.0
    ) {
      const iI = itemIdx.get(o.items[0].itemId)!;
      rawItemSum[iI] += trainDeconv.impliedActivePos[idx];
      rawItemCnt[iI] += 1;
    }
  }

  // Build Posterior Table & OfflinePriorBundle
  const parameters: OfflineParameterPosterior[] = [];
  const priorItems: OfflinePriorBundle['items'] = {};
  const priorMods: OfflinePriorBundle['modifiers'] = {};
  const priorBetas: OfflinePriorBundle['batchBeta'] = {
    grill: { mean: 0.45, variance: 0.04, observations: 0 },
    fryer: { mean: 0.45, variance: 0.04, observations: 0 },
    cold: { mean: 0.45, variance: 0.04, observations: 0 },
  };

  let itemAbsErrSum = 0;
  let itemSqErrSum = 0;
  let longTailCount = 0;
  let longTailBayesErrSum = 0;
  let longTailRawErrSum = 0;
  let missingRawItemsCount = 0;
  let modAbsErrSum = 0;
  let betaAbsErrSum = 0;
  let insideCiCount = 0;

  // Student-t (nu=4) Laplace covariance correction + day-to-day crew speed dispersion
  const studentTCovScale = adversarialRealism ? 1.85 : 1.55;
  const itemDispFloor = adversarialRealism ? 0.14 : 0.06;

  for (let i = 0; i < nItems; i++) {
    const meta = catalog.staticItems[i];
    const gt = catalog.gtMap.get(meta.id)!;
    const mean = theta[i];
    const variance = Math.max(0.08, lastHessianInv[i][i] * studentTCovScale + itemDispFloor);
    const sd = Math.sqrt(variance);
    const ciLow = Math.max(1.0, mean - 1.645 * sd);
    const ciHigh = mean + 1.645 * sd;
    const absErr = Math.abs(mean - gt.trueMeanMin);
    const inside = gt.trueMeanMin >= ciLow && gt.trueMeanMin <= ciHigh;
    if (inside) insideCiCount += 1;
    itemAbsErrSum += absErr;
    itemSqErrSum += absErr * absErr;

    const rawEmp = rawItemCnt[i] > 0 ? rawItemSum[i] / rawItemCnt[i] : null;
    if (rawEmp === null) missingRawItemsCount += 1;

    const isLongTail = obsCountByParam[i] <= 12 || rawEmp === null;
    if (isLongTail) {
      longTailCount += 1;
      longTailBayesErrSum += absErr;
      const rawEst = rawEmp ?? 6.8;
      longTailRawErrSum += Math.abs(rawEst - gt.trueMeanMin);
    }

    priorItems[meta.id] = { mean, variance, observations: obsCountByParam[i] };
    parameters.push({
      kind: 'item',
      id: meta.id,
      name: meta.name,
      categoryOrStation:
        menuProfile === 'longtail_54' || adversarialRealism
          ? `${STATIONS[meta.station].shortName} · ${meta.categoryName}`
          : STATIONS[meta.station].shortName,
      unit: 'min',
      observations: obsCountByParam[i],
      priorMean: 6.8,
      priorSd: 3.0,
      rawEmpiricalMean: rawEmp,
      posteriorMean: mean,
      posteriorSd: sd,
      ciLow,
      ciHigh,
      trueValue: gt.trueMeanMin,
      absError: absErr,
      insideCi90: inside,
    });
  }

  for (let m = 0; m < nMods; m++) {
    const p = nItems + m;
    const meta = MODIFIERS_STATIC[m];
    const gt = MOD_GT_MAP.get(meta.id)!;
    const mean = theta[p];
    const variance = Math.max(0.05, lastHessianInv[p][p] * studentTCovScale + 0.04);
    const sd = Math.sqrt(variance);
    const ciLow = mean - 1.645 * sd;
    const ciHigh = mean + 1.645 * sd;
    const absErr = Math.abs(mean - gt.trueAddMin);
    const inside = gt.trueAddMin >= ciLow && gt.trueAddMin <= ciHigh;
    if (inside) insideCiCount += 1;
    modAbsErrSum += absErr;

    priorMods[meta.id] = { mean, variance, observations: obsCountByParam[p] };
    parameters.push({
      kind: 'modifier',
      id: meta.id,
      name: meta.name,
      categoryOrStation: meta.appliesToStations.map((s) => STATIONS[s].shortName).join(' / '),
      unit: 'min',
      observations: obsCountByParam[p],
      priorMean: 0.0,
      priorSd: 2.5,
      rawEmpiricalMean: null,
      posteriorMean: mean,
      posteriorSd: sd,
      ciLow,
      ciHigh,
      trueValue: gt.trueAddMin,
      absError: absErr,
      insideCi90: inside,
    });
  }

  for (let s = 0; s < nStations; s++) {
    const st = STATION_ORDER[s];
    const p = nItems + nMods + s;
    const trueBeta = STATIONS[st].trueBatchBeta;
    const mean = theta[p];
    const variance = Math.max(0.0018, lastHessianInv[p][p] * studentTCovScale + 0.001);
    const sd = Math.sqrt(variance);
    const ciLow = clamp(mean - 1.645 * sd, 0.05, 0.98);
    const ciHigh = clamp(mean + 1.645 * sd, 0.05, 0.98);
    const absErr = Math.abs(mean - trueBeta);
    const inside = trueBeta >= ciLow && trueBeta <= ciHigh;
    if (inside) insideCiCount += 1;
    betaAbsErrSum += absErr;

    priorBetas[st] = { mean, variance, observations: obsCountByParam[p] };
    parameters.push({
      kind: 'batching',
      id: `beta_${st}`,
      name: `${STATIONS[st].shortName} Batching (β_${st[0]})`,
      categoryOrStation: STATIONS[st].name,
      unit: 'ratio',
      observations: obsCountByParam[p],
      priorMean: 0.45,
      priorSd: 0.22,
      rawEmpiricalMean: null,
      posteriorMean: mean,
      posteriorSd: sd,
      ciLow,
      ciHigh,
      trueValue: trueBeta,
      absError: absErr,
      insideCi90: inside,
    });
  }

  // Outlier detection audit on training corpus (including premature KDS gaming!)
  let trueAnomalies = 0;
  let prematureBumpsInTrain = 0;
  let flaggedAnomalies = 0;
  let truePositives = 0;
  for (let idx = 0; idx < trainObs.length; idx++) {
    const isAnom = trainObs[idx].anomalyKind !== 'clean';
    if (trainObs[idx].anomalyKind === 'kds_premature') prematureBumpsInTrain += 1;
    const isFlagged = lastWeights[idx] < 0.65;
    if (isAnom) trueAnomalies += 1;
    if (isFlagged) flaggedAnomalies += 1;
    if (isAnom && isFlagged) truePositives += 1;
  }

  // Out-of-sample FORWARD TEMPORAL holdout validation (final 20% of days)
  const holdoutDeconv = estimateObservableActiveTimes(holdoutObs, theta, inferredCv);
  const rawTheta = [...theta];
  for (let i = 0; i < nItems; i++) {
    rawTheta[i] = rawItemCnt[i] > 0 ? rawItemSum[i] / rawItemCnt[i] : 6.8;
  }
  for (let m = 0; m < nMods; m++) rawTheta[nItems + m] = 0;
  for (let s = 0; s < nStations; s++) rawTheta[nItems + nMods + s] = 0.45;

  let holdoutCleanErrSum = 0;
  let holdoutRawErrSum = 0;
  let holdoutCleanCount = 0;
  const residuals: OfflineResidualPoint[] = [];

  for (let idx = 0; idx < holdoutObs.length; idx++) {
    const o = holdoutObs[idx];
    const obsActive = holdoutDeconv.impliedActivePos[idx];
    const qEst = holdoutDeconv.estQueueWait[idx];
    const ev = evalObs(o, theta, inferredCv);
    const evRaw = evalObs(o, rawTheta, inferredCv);
    const resid = obsActive - ev.pred;
    const sigmaK = Math.max(
      1.15,
      Math.sqrt((inferredCv * Math.max(3.5, ev.pred)) ** 2 + (0.38 * qEst) ** 2 + 0.5),
    );
    const stdR = resid / sigmaK;
    const nu = 4.0;
    const knee = stdR > 0 ? 1.2 : 1.3;
    let wS = Math.abs(stdR) > knee ? (nu + 1) / (nu + stdR * stdR) : 1.0;
    if (o.isBatchBumpBurst) wS *= 0.25;

    if (o.anomalyKind === 'clean') {
      holdoutCleanErrSum += Math.abs(o.trueActiveMin - ev.pred);
      holdoutRawErrSum += Math.abs(o.trueActiveMin - evRaw.pred);
      holdoutCleanCount += 1;
    }

    if (residuals.length < 180) {
      residuals.push({
        orderId: o.orderId,
        governingStation: o.trueGoverningStation,
        predictedActiveMin: ev.pred,
        observedPosActiveMin: obsActive,
        trueActiveMin: o.trueActiveMin,
        studentTWeight: wS,
        anomalyKind: o.anomalyKind,
      });
    }
  }

  // Top cross-parameter posterior correlations from Laplace Hessian inverse
  const paramLabels: string[] = [
    ...catalog.staticItems.map((m) => m.name),
    ...MODIFIERS_STATIC.map((m) => m.name),
    ...STATION_ORDER.map((st) => `β_${st}`),
  ];
  const corrs: { paramA: string; paramB: string; corr: number }[] = [];
  for (let i = 0; i < P; i++) {
    for (let j = i + 1; j < P; j++) {
      const denom = Math.sqrt(Math.max(1e-9, lastHessianInv[i][i] * lastHessianInv[j][j]));
      const c = lastHessianInv[i][j] / denom;
      if (Math.abs(c) > 0.08) {
        corrs.push({ paramA: paramLabels[i], paramB: paramLabels[j], corr: c });
      }
    }
  }
  corrs.sort((a, b) => Math.abs(b.corr) - Math.abs(a.corr));

  const trueAvgCv =
    (catalog.groundTruth.reduce((a, m) => a + m.trueCv, 0) / catalog.groundTruth.length) *
    cookNoiseMultiplier;
  const fitTimeMs = Math.max(
    1,
    (typeof performance !== 'undefined' ? performance.now() : Date.now()) - tStart,
  );

  return {
    seed,
    menuProfile,
    historyDays,
    cookNoiseMultiplier,
    refireRate,
    kdsBumpNoiseRate,
    prematureBumpRate,
    adversarialRealism,
    priorBundle: {
      historyDays,
      trainingTickets: trainObs.length,
      inferredCv,
      categoryMeans: catMeans,
      categoryVars: catVars,
      items: priorItems,
      modifiers: priorMods,
      batchBeta: priorBetas,
    },
    parameters,
    residuals,
    metrics: {
      totalHistoricalTickets: corpus.length,
      trainTickets: trainObs.length,
      holdoutTickets: holdoutObs.length,
      temporalHoldoutDays: holdoutDays,
      solverIterations: numIters,
      fitTimeMs,
      itemMaeMin: itemAbsErrSum / nItems,
      itemRmseMin: Math.sqrt(itemSqErrSum / nItems),
      longTailItemCount: longTailCount,
      longTailBayesMaeMin:
        longTailCount > 0 ? longTailBayesErrSum / longTailCount : itemAbsErrSum / nItems,
      longTailRawMaeMin:
        longTailCount > 0 ? longTailRawErrSum / longTailCount : itemAbsErrSum / nItems,
      missingRawItemsCount,
      modifierMaeMin: modAbsErrSum / nMods,
      batchBetaMaePp: (betaAbsErrSum / nStations) * 100,
      ci90CoveragePct: (insideCiCount / P) * 100,
      holdoutCleanMaeMin: holdoutCleanErrSum / Math.max(1, holdoutCleanCount),
      holdoutRawUnpooledMaeMin: holdoutRawErrSum / Math.max(1, holdoutCleanCount),
      inferredCv,
      trueAvgCv,
      trueAnomaliesInTrain: trueAnomalies,
      prematureBumpsInTrain,
      flaggedDownweightedInTrain: flaggedAnomalies,
      outlierRecallPct: trueAnomalies > 0 ? (truePositives / trueAnomalies) * 100 : 100,
      outlierPrecisionPct: flaggedAnomalies > 0 ? (truePositives / flaggedAnomalies) * 100 : 100,
    },
    topCorrelations: corrs.slice(0, 6),
  };
}
