# Restaurant Order Readiness Predictor — Architecture & Agent Handoff

## 1. Objective & Core Thesis

Build a deterministic **discrete-event kitchen simulator** paired with a **Bayesian + queueing readiness estimator** that predicts when an incoming restaurant order will be ready **without requiring manual per-item prep timers, modifier tables, or live headcount logs**.

Restaurants rarely have time to maintain granular item durations or shift logs. Instead, the estimator observes only **POS-style ticket events**—order arrival timestamp, item IDs and modifiers, and order completion/bump timestamp—and infers:

* **Item & modifier duration distributions** (via hierarchical pooling over menu categories and co-occurring items).
* **Latent kitchen throughput / staffing state** (via a state-space / Bayesian filter tracking how fast active tickets clear relative to arrival load).
* **Station bottleneck dynamics** (parallel stations/courses and `max` vs. `sum` aggregation rather than naive addition).
* **Calibrated readiness uncertainty** (predictive intervals / quantiles such as P50, P80, P90) so ordering systems can balance **late orders** against **early food sitting cold**.

### Core Questions to Surface

1. **How fast does zero-config inference converge?** Across simulated shifts and cold-start order counts, how quickly do inferred item prep times and latent kitchen capacity approach ground truth compared to naive rolling averages or static baselines?
2. **Where do naive estimates break?** How do bursty arrival waves, unobserved staffing drops/surges, modifier add-ons, and parallel station bottlenecks (`max` across stations) cause point estimates to miss?
3. **How should an ordering system use uncertainty?** How does quoting a calibrated quantile or asymmetric buffer change late-order rate versus food hold/cold time under different cost weights?

## 2. High-Level System Architecture

```
  [Hidden Ground Truth]                   [Observed POS / KDS Log]
  - True item & modifier times            - order_arrived(order_id, t, items)
  - Station topology & capacities         - order_bumped(order_id, t_ready)
  - True staff/throughput shifts
           │                                         │
           ▼                                         ▼
  [Discrete-Event Kitchen Sim] ──► (Emits Log) ──► [Bayesian + Queue Estimator]
  - Stations, queues, batching                      - Hierarchical item/modifier priors
  - Bursty arrivals & shift changes                 - Latent throughput / load state
  - Exact ground-truth readiness                    - Queue + bottleneck time forecast
           │                                         │
           └────────────────────┬────────────────────┘
                                ▼
                  [Evaluation & Visualizer Export]
                  - Convergence & cold-start error curves
                  - "Why was this order late?" breakdowns
                  - Asymmetric late vs. cold-food trade-offs
```

### Layer Responsibilities

1. **Discrete-Event Kitchen Simulator (Ground Truth):** Simulates stations (e.g., grill, fryer/oven, cold/prep, assembly/pass), queues, order batching/hold-for-completeness rules, modifier effects, variable cook counts across shifts, and bursty demand waves. Records both exact ground-truth timings and the sparse POS event log.
2. **Bayesian + Queueing Inference Engine:** Consumes only the observable POS event stream (plus optional menu category metadata) to maintain posterior distributions over item/modifier prep times and a time-varying latent throughput/capacity parameter. Combines queue backlog + station bottleneck logic to produce readiness distributions (e.g., P50, P80, P90) for new orders.
3. **Evaluator & Trace Exporter:** Compares the zero-config estimator against baselines (e.g., global/rolling mean, item-average without queue state, or oracle/known-param reference) across MAE, tail lateness, calibration, and asymmetric late-vs.-early cost.

## 3. Data & Event Model

### 3.1 POS / KDS Event Log (Estimator Input)

Keep the estimator's input minimal and realistic:

* `order_id`: Unique order identifier.
* `arrived_at`: Timestamp when the order enters the system.
* `items`: List of `{ item_id, category_id, quantity, modifiers[] }`.
* `completed_at` (or `bumped_at`): Timestamp when the full order is ready/bumped (unavailable at prediction time for active/incoming orders; observed once completed).

### 3.2 Latent & Inferable Quantities

* **Item & Modifier Parameters:** Per-item and per-modifier duration parameters (e.g., positive right-skewed distributions such as LogNormal or Gamma) hierarchically pooled under a menu category prior so rare or new items borrow strength from related items.
* **Latent Kitchen Speed / Capacity ($s_t$):** A smooth time-varying state representing effective line throughput/staffing at time $t$, updated when completed orders finish faster or slower than expected given active queue load.
* **Station / Bottleneck Coupling:** Mapping of items/categories to stations and a bottleneck aggregator (`max` across stations/courses plus handoff/pass time) so multi-item orders reflect the governing bottleneck rather than summing every item blindly.

### 3.3 Readiness Output per Order

For an incoming or in-flight order at time $t_{\text{now}}$:

* Point estimate (e.g., expected readiness time or median / P50).
* Uncertainty quantiles (e.g., P50, P80, P90) and/or probability of being ready by target time $T$.
* Diagnostic components (estimated queue wait ahead, estimated active prep/bottleneck time, current inferred load state).

## 4. Interactive Browser Visualizer Specs (For Companion Essay)

Export deterministic simulation & inference traces so an interactive browser view lets readers inspect how the system behaves:

1. **Live Kitchen Queue & Readiness Tape:** Real-time or scrubbed simulation of incoming orders, active tickets, and predicted vs. actual readiness windows, with controls for **order arrival rate / burstiness**, **staffing/throughput shifts**, and **cold-start order count**.
2. **"Why Was This Order Late?" Inspector:** Click any order to inspect its breakdown—queue backlog at arrival, parallel item/station times, inferred kitchen speed, and how much error came from demand spikes vs. item/capacity uncertainty.
3. **Earliness vs. Lateness Trade-Off Control:** A slider for **asymmetric cost weight** (penalizing late orders vs. early orders sitting cold) showing how choosing a higher quantile or buffer shifts on-time reliability, average wait, and hold time.

## 5. Phased Implementation Plan & Agent Instructions

### Phase 1: Deterministic Kitchen Sim & Baselines

* Build a seeded discrete-event kitchen simulator with configurable stations, item/modifier durations, arrival bursts, and shift/staffing changes.
* Implement simple baselines (e.g., rolling average duration, item-mean without queue state) and benchmark metrics (MAE, calibration, late rate, cold-hold time).

### Phase 2: Bayesian + Queueing Estimator

* Implement hierarchical item/modifier duration inference and a state-space / Bayesian filter for latent kitchen throughput/load.
* Pair posterior estimates with a queueing/bottleneck readiness predictor that outputs quantiles and per-order diagnostic breakdowns.
* Run cold-start convergence experiments across simulated shifts and failure modes.

### Phase 3: Interactive Essay & Figures (Optional)

* Build a browser-based interactive explorer backed by simulation/inference runs so readers can adjust kitchen load, shifts, and late/early cost weights and inspect order-level breakdowns.

### Guidelines for the Coding Agent

* **Strict information boundary:** Ensure the estimator never reads hidden simulator ground truth (true item times, true station queues, or true staff counts)—only the POS event stream (`arrived_at`, `items`, `completed_at`) and static menu structure.
* **Keep runs deterministic:** Seed all random generators so simulation runs, inference updates, and trace exports are reproducible.
* **Measure both accuracy and calibration:** Report point error alongside interval/quantile calibration and asymmetric late vs. early outcomes.