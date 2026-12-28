/**
 * Seeded deterministic PRNG (Mulberry32) and probability samplers.
 * Guarantees bit-for-bit reproducible simulation runs, Monte Carlo quantiles,
 * and closed-loop counterfactual replays across the exact same demand seed.
 */

export class SeededRng {
  private state: number;

  constructor(seed: number) {
    this.state = (seed >>> 0) || 1;
  }

  /** Uniform [0, 1) */
  next(): number {
    let t = (this.state += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  /** Standard normal N(0, 1) via Box-Muller */
  normal(): number {
    const u1 = Math.max(1e-12, this.next());
    const u2 = this.next();
    return Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
  }

  /** Positive right-skewed LogNormal with exact target mean and coefficient of variation */
  logNormal(mean: number, cv: number): number {
    const safeMean = Math.max(0.1, mean);
    const safeCv = Math.max(0.02, cv);
    const sigma2 = Math.log(1 + safeCv * safeCv);
    const sigma = Math.sqrt(sigma2);
    const mu = Math.log(safeMean) - 0.5 * sigma2;
    return Math.exp(mu + sigma * this.normal());
  }

  /** Exponential inter-arrival draw with rate lambda (events per minute) */
  exponential(ratePerMin: number): number {
    const u = Math.max(1e-12, 1 - this.next());
    return -Math.log(u) / Math.max(1e-6, ratePerMin);
  }

  /** Weighted categorical pick */
  weightedPick<T>(items: T[], weights: number[]): T {
    let total = 0;
    for (let i = 0; i < weights.length; i++) total += weights[i];
    let r = this.next() * total;
    for (let i = 0; i < items.length; i++) {
      r -= weights[i];
      if (r <= 0) return items[i];
    }
    return items[items.length - 1];
  }

  /** Integer in [min, max] inclusive */
  intRange(min: number, max: number): number {
    return min + Math.floor(this.next() * (max - min + 1));
  }

  /** Deterministic hash derivation for independent sub-streams */
  fork(salt: number): SeededRng {
    const mixed = Math.imul(this.state ^ salt, 2654435761) >>> 0;
    return new SeededRng(mixed || 17);
  }
}

export function quantileSorted(sorted: number[], q: number): number {
  if (sorted.length === 0) return 0;
  if (sorted.length === 1) return sorted[0];
  const idx = Math.max(0, Math.min(sorted.length - 1, q * (sorted.length - 1)));
  const lo = Math.floor(idx);
  const hi = Math.ceil(idx);
  if (lo === hi) return sorted[lo];
  const frac = idx - lo;
  return sorted[lo] * (1 - frac) + sorted[hi] * frac;
}
