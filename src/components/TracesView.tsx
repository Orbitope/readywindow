import { Check, Copy, Download } from 'lucide-react';
import { useMemo, useState } from 'react';
import type { SimulationBundle } from '../engine/types';
import {
  buildBenchmarkCsv,
  buildTraceJson,
  formatMin,
  formatPct,
  formatServiceClock,
  triggerFileDownload,
} from '../utils/format';

interface TracesViewProps {
  bundle: SimulationBundle;
}

type PreviewTab = 'pos_events' | 'order_ledger' | 'pause_windows' | 'config_json';

export function TracesView({ bundle }: TracesViewProps) {
  const [previewTab, setPreviewTab] = useState<PreviewTab>('pos_events');
  const [copied, setCopied] = useState(false);
  const [lastExportMsg, setLastExportMsg] = useState<string | null>(null);

  const configJson = useMemo(() => JSON.stringify(bundle.config, null, 2), [bundle.config]);

  const handleDownloadJson = () => {
    const json = buildTraceJson(bundle);
    const filename = `readywindow_${bundle.config.presetId}_seed${bundle.config.seed}.json`;
    triggerFileDownload(filename, json, 'application/json');
    setLastExportMsg(`Exported ${filename}`);
  };

  const handleDownloadCsv = () => {
    const csv = buildBenchmarkCsv(bundle);
    const filename = `readywindow_benchmarks_${bundle.config.presetId}_seed${bundle.config.seed}.csv`;
    triggerFileDownload(filename, csv, 'text/csv;charset=utf-8;');
    setLastExportMsg(`Exported ${filename}`);
  };

  const handleCopyConfig = async () => {
    try {
      await navigator.clipboard.writeText(configJson);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Deterministic Trace Export Header */}
      <div className="bg-[#111620] border border-[#1F2735] rounded-md p-4 flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1">
          <h2 className="text-sm font-semibold text-slate-100">
            Deterministic Simulation Trace &amp; Essay Data Exporter
          </h2>
          <p className="text-xs text-slate-400 max-w-2xl">
            Every run is bit-for-bit reproducible from its seed and configuration. Export the full JSON trace (for interactive essay figures or notebooks) or the flat 6-model CSV evaluation ledger.
          </p>
          <div className="flex flex-wrap items-center gap-2 pt-1 text-xs font-mono tabular-nums text-slate-400">
            <span>Schema readywindow.trace.v1</span>
            <span aria-hidden="true">·</span>
            <span>Seed {bundle.config.seed}</span>
            <span aria-hidden="true">·</span>
            <span>{bundle.orders.length} accepted orders</span>
            <span aria-hidden="true">·</span>
            <span>{bundle.throttledOrders.length} diverted online</span>
            <span aria-hidden="true">·</span>
            <span>{bundle.posEventLog.length} POS events</span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleDownloadJson}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-md bg-amber-500 text-[#090C12] hover:bg-amber-400 transition-colors whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5" />
            Download JSON Trace
          </button>
          <button
            type="button"
            onClick={handleDownloadCsv}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-md bg-[#171F2E] border border-slate-600 text-slate-100 hover:border-slate-500 transition-colors whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5" />
            Download CSV Ledger
          </button>
          <button
            type="button"
            onClick={handleCopyConfig}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-md bg-[#0D1119] border border-[#1F2735] text-slate-300 hover:text-slate-100 hover:border-slate-600 transition-colors whitespace-nowrap shrink-0"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
            {copied ? 'Copied Config' : 'Copy Config'}
          </button>
        </div>
      </div>

      {lastExportMsg && (
        <div className="bg-[#111620] border border-emerald-500/40 rounded-md px-4 py-2 text-xs font-mono text-emerald-300">
          {lastExportMsg}
        </div>
      )}

      {/* Trace Preview Panel */}
      <div className="bg-[#111620] border border-[#1F2735] rounded-md overflow-hidden">
        <div className="px-4 py-3 border-b border-[#1F2735] flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1 bg-[#0D1119] p-1 rounded border border-[#1F2735]">
            {(
              [
                { id: 'pos_events', label: `POS Event Stream (${bundle.posEventLog.length})` },
                { id: 'order_ledger', label: `6-Model Ledger (${bundle.orders.length})` },
                { id: 'pause_windows', label: `Pause Gate Log (${bundle.pauseWindows.length})` },
                { id: 'config_json', label: 'Deterministic Config' },
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setPreviewTab(t.id)}
                className={`px-3 py-1 text-xs rounded transition-colors whitespace-nowrap shrink-0 ${
                  previewTab === t.id
                    ? 'bg-[#1D2636] text-amber-300 font-medium'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          <span className="text-[11px] font-mono text-slate-500">
            Showing preview of deterministic trace bundle
          </span>
        </div>

        <div className="max-h-[480px] overflow-auto">
          {previewTab === 'pos_events' && (
            <table className="w-full text-left border-collapse text-xs">
              <thead className="sticky top-0 bg-[#0D1119] text-slate-400 border-b border-[#1F2735]">
                <tr>
                  <th className="py-2 px-4 font-medium">Clock</th>
                  <th className="py-2 px-3 font-medium">Event Type</th>
                  <th className="py-2 px-3 font-medium">Order ID</th>
                  <th className="py-2 px-3 font-medium">Channel</th>
                  <th className="py-2 px-4 font-medium">Observable Payload</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1A2130] font-mono tabular-nums">
                {bundle.posEventLog.slice(0, 150).map((ev, i) => (
                  <tr key={i} className="hover:bg-[#161C28]">
                    <td className="py-1.5 px-4 text-slate-400">
                      {formatServiceClock(ev.timestampMin)}
                    </td>
                    <td
                      className={`py-1.5 px-3 ${
                        ev.eventType === 'online_paused' || ev.eventType === 'online_throttled'
                          ? 'text-rose-400'
                          : ev.eventType === 'online_resumed'
                            ? 'text-emerald-400'
                            : ev.eventType === 'order_bumped'
                              ? 'text-amber-300'
                              : 'text-slate-200'
                      }`}
                    >
                      {ev.eventType}
                    </td>
                    <td className="py-1.5 px-3 text-slate-300">{ev.orderId ?? '—'}</td>
                    <td className="py-1.5 px-3 font-sans text-slate-400">{ev.platform ?? 'Gate'}</td>
                    <td className="py-1.5 px-4 font-sans text-slate-300">{ev.detail}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {previewTab === 'order_ledger' && (
            <table className="w-full text-left border-collapse text-xs">
              <thead className="sticky top-0 bg-[#0D1119] text-slate-400 border-b border-[#1F2735]">
                <tr>
                  <th className="py-2 px-4 font-medium">Order</th>
                  <th className="py-2 px-2 font-medium">Platform</th>
                  <th className="py-2 px-2 font-medium text-right">Actual</th>
                  <th className="py-2 px-2 font-medium text-right">Rolling</th>
                  <th className="py-2 px-2 font-medium text-right">RW P50</th>
                  <th className="py-2 px-2 font-medium text-right">RW P80</th>
                  <th className="py-2 px-2 font-medium text-right">Full-Info</th>
                  <th className="py-2 px-2 font-medium text-right">Oracle</th>
                  <th className="py-2 px-4 font-medium">Root Cause</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1A2130] font-mono tabular-nums">
                {bundle.orders.slice(0, 120).map((o) => (
                  <tr key={o.orderId} className="hover:bg-[#161C28]">
                    <td className="py-1.5 px-4 text-slate-200">{o.orderId}</td>
                    <td className="py-1.5 px-2 font-sans text-slate-400">{o.platform}</td>
                    <td className="py-1.5 px-2 text-right text-slate-100">
                      {formatMin(o.actualDurationMin)}
                    </td>
                    <td className="py-1.5 px-2 text-right text-slate-400">
                      {formatMin(o.forecasts.rolling_mean.p50)}
                    </td>
                    <td className="py-1.5 px-2 text-right text-amber-300">
                      {formatMin(o.forecasts.bayesian_queue.p50)}
                    </td>
                    <td className="py-1.5 px-2 text-right text-amber-400/80">
                      {formatMin(o.forecasts.bayesian_queue.p80)}
                    </td>
                    <td className="py-1.5 px-2 text-right text-cyan-300">
                      {formatMin(o.forecasts.full_info_staffing.p50)}
                    </td>
                    <td className="py-1.5 px-2 text-right text-violet-300">
                      {formatMin(o.forecasts.oracle.p50)}
                    </td>
                    <td className="py-1.5 px-4 font-sans text-slate-400">
                      {o.attribution.primaryCause}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {previewTab === 'pause_windows' && (
            bundle.pauseWindows.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-500">
                No online intake pause windows triggered in this run. Enable Auto-Pause or lower the pause threshold to observe closed-loop intake throttling.
              </div>
            ) : (
              <table className="w-full text-left border-collapse text-xs">
                <thead className="sticky top-0 bg-[#0D1119] text-slate-400 border-b border-[#1F2735]">
                  <tr>
                    <th className="py-2 px-4 font-medium">Window</th>
                    <th className="py-2 px-3 font-medium">Pause Start</th>
                    <th className="py-2 px-3 font-medium">Resume Time</th>
                    <th className="py-2 px-3 font-medium text-right">Duration</th>
                    <th className="py-2 px-3 font-medium text-right">Trigger Quote</th>
                    <th className="py-2 px-4 font-medium text-right">Online Orders Diverted</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#1A2130] font-mono tabular-nums">
                  {bundle.pauseWindows.map((pw, idx) => (
                    <tr key={idx} className="hover:bg-[#161C28]">
                      <td className="py-2 px-4 text-slate-300">Pause #{idx + 1}</td>
                      <td className="py-2 px-3 text-rose-400">
                        {formatServiceClock(pw.startMin)}
                      </td>
                      <td className="py-2 px-3 text-emerald-400">
                        {formatServiceClock(pw.endMin)}
                      </td>
                      <td className="py-2 px-3 text-right text-slate-200">
                        {(pw.endMin - pw.startMin).toFixed(1)}m
                      </td>
                      <td className="py-2 px-3 text-right text-amber-300">
                        {formatMin(pw.triggerQuoteAtStartMin)}
                      </td>
                      <td className="py-2 px-4 text-right text-rose-300">
                        {pw.ordersDiverted}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )
          )}

          {previewTab === 'config_json' && (
            <div className="p-4 space-y-4">
              <pre className="bg-[#0D1119] border border-[#1F2735] rounded p-4 text-xs font-mono text-slate-200 overflow-x-auto">
                {configJson}
              </pre>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs font-mono tabular-nums">
                <div className="bg-[#0D1119] border border-[#1F2735] rounded p-3">
                  <div className="text-slate-400 font-sans">ReadyWindow MAE</div>
                  <div className="text-amber-400 text-base font-semibold mt-0.5">
                    {formatMin(bundle.benchmarks.bayesian_queue.maeMin, 2)}
                  </div>
                </div>
                <div className="bg-[#0D1119] border border-[#1F2735] rounded p-3">
                  <div className="text-slate-400 font-sans">Full-Info Staff+Q MAE</div>
                  <div className="text-cyan-400 text-base font-semibold mt-0.5">
                    {formatMin(bundle.benchmarks.full_info_staffing.maeMin, 2)}
                  </div>
                </div>
                <div className="bg-[#0D1119] border border-[#1F2735] rounded p-3">
                  <div className="text-slate-400 font-sans">Oracle Gap Recovered</div>
                  <div className="text-emerald-400 text-base font-semibold mt-0.5">
                    {formatPct(bundle.benchmarks.bayesian_queue.oracleGapRecoveredPct, 1)}
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
