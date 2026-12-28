# ReadyWindow

Live interactive article: [orbitope.com/readywindow](https://orbitope.com/readywindow/)

ReadyWindow is a seeded discrete-event kitchen simulator paired with a zero-config Bayesian and queueing estimator. The estimator only reads POS arrival and bump logs (plus static menu category and station tags). It does not ask staff to enter per-item cook timers, modifier tables, or live shift headcount.

## What is in this repo

- `docs/` — the standalone interactive Orbitope article (`index.html` + bundled `engine.js`), served via GitHub Pages at `https://orbitope.com/readywindow/`. Open `docs/index.html` directly or serve `docs/` with any static server; no build step is needed to view it.
- `src/engine/` — the TypeScript simulation and inference engine:
  - `simulator.ts` — multi-station kitchen simulator (grill, fryer/oven, cold), refires, late/batch KDS bumps, premature KDS bumps, and closed-loop online pause counterfactuals.
  - `offlineBayesian.ts` — nightly-style joint hierarchical model (Student-t ν=4 IRLS with Laplace covariance) that estimates item means, modifier effects, and per-station batching factors.
  - `estimators.ts` — 6-tier benchmark ladder (`static`, `rolling_mean`, `item_sum`, `bayesian_queue`, `full_info_staffing`, `oracle`).
  - `menu.ts` & `scenarios.ts` — 14-SKU core and 54-SKU long-tail catalogs, diner-facing messy POS categories, and seven preset scenarios.
  - `scalingSweep.ts` — deterministic sweep across menu size and historical lookback windows (0d cold start through 30d).
  - `browserEntry.ts` — thin export wrapper bundled into `docs/engine.js` as `ReadyWindowEngine`.
- `src/components/` — an optional React workbench UI for inspecting traces and sweeps.
- `SPEC.md` — original architecture notes and information boundary design.

## Rebuilding `docs/engine.js`

```bash
npm run build:engine
```

Or without installing `node_modules`:

```bash
npx --yes esbuild src/engine/browserEntry.ts --bundle --format=iife --global-name=ReadyWindowEngine --target=es2020 --outfile=docs/engine.js
```

## License

MIT — see [LICENSE](LICENSE).
