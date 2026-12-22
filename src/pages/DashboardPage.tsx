import { useState } from 'react';
import { api, formatInr, pnlColorClass } from '../api';
import { DashboardData, ManagedStrategyId, StrategyDashboardItem } from '../types';
import { CandlestickChart } from '../components/CandlestickChart';
import { MultiAccountBrokerPanel } from '../components/DedicatedBrokerBox';

interface Props {
  data: DashboardData | null;
  onRefresh: () => void;
}

type DashboardView = 'OVERVIEW' | ManagedStrategyId;

function formatIndexPrice(val: string | null | undefined): string {
  if (!val) return '—';
  const n = Number(val);
  if (Number.isNaN(n)) return '—';
  return `₹${n.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function darkPnlColor(val: string | number | null | undefined): string {
  const n = Number(val ?? 0);
  if (n > 0) return 'text-emerald-400';
  if (n < 0) return 'text-rose-400';
  return 'text-white';
}

const STRATEGY_BADGE: Record<ManagedStrategyId, string> = {
  SENSEX_SQUEEZE: 'SQ',
  SENSEX_EXPIRY: 'SX',
  NIFTY_INTRADAY: 'NF',
};

export function DashboardPage({ data, onRefresh }: Props) {
  const [view, setView] = useState<DashboardView>('OVERVIEW');
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [actionMessage, setActionMessage] = useState<{ type: 'ok' | 'err'; text: string } | null>(
    null
  );

  const runAction = async (label: string, fn: () => Promise<unknown>) => {
    setBusyAction(label);
    setActionMessage(null);
    try {
      await fn();
      setActionMessage({ type: 'ok', text: `${label} completed.` });
      onRefresh();
    } catch (err) {
      setActionMessage({
        type: 'err',
        text: err instanceof Error ? err.message : `${label} failed.`,
      });
    } finally {
      setBusyAction(null);
    }
  };

  if (!data) {
    return (
      <div className="ocean-card p-8 text-sm text-sky-100/80">
        Loading live dashboard telemetry...
      </div>
    );
  }

  const strategies: StrategyDashboardItem[] = data.strategies ?? [];
  const selectedStrategy =
    view !== 'OVERVIEW' ? strategies.find((s) => s.id === view) ?? null : null;

  const overallUnrealized = data.kpis.combinedUnrealizedPnl;
  const overallRealized = data.kpis.realizedDailyPnl;
  const overallTotalPnl = (Number(overallUnrealized) + Number(overallRealized)).toFixed(2);

  return (
    <div className="space-y-7">
      {/* Top Strategy Switcher & Compact Execution Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex flex-wrap items-center gap-1.5 rounded-2xl border border-slate-200 bg-white p-1 shadow-xs">
          <button
            type="button"
            onClick={() => setView('OVERVIEW')}
            className={`rounded-xl px-4 py-1.5 text-xs font-bold transition ${
              view === 'OVERVIEW'
                ? 'bg-[#091e2a] text-white shadow-xs'
                : 'text-slate-600 hover:bg-slate-100 hover:text-[#0a1622]'
            }`}
          >
            Overview
          </button>
          {strategies.map((st) => (
            <button
              key={st.id}
              type="button"
              onClick={() => setView(st.id)}
              className={`flex items-center gap-2 rounded-xl px-3.5 py-1.5 text-xs font-bold transition ${
                view === st.id
                  ? 'bg-[#091e2a] text-white shadow-xs'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-[#0a1622]'
              }`}
            >
              <span>{st.shortName}</span>
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  st.enabled ? 'bg-emerald-400' : 'bg-slate-300'
                }`}
              />
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={busyAction !== null || data.entriesEnabled}
            onClick={() => runAction('Enable Entries', () => api.post('/controls/enable-entries'))}
            className="rounded-xl border border-emerald-600 bg-white px-3.5 py-2 text-xs font-bold text-emerald-700 shadow-xs transition hover:bg-emerald-50 disabled:opacity-45"
          >
            Enable Entries
          </button>
          <button
            type="button"
            disabled={busyAction !== null || !data.entriesEnabled}
            onClick={() =>
              runAction('Disable New Entries', () => api.post('/controls/disable-entries'))
            }
            className="rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-bold text-slate-800 shadow-xs transition hover:bg-slate-50 disabled:opacity-45"
          >
            Disable Entries
          </button>
          <button
            type="button"
            disabled={busyAction !== null}
            onClick={() => runAction('Reconcile Broker', () => api.post('/controls/reconcile'))}
            className="rounded-xl bg-[#091e2a] px-3.5 py-2 text-xs font-bold text-white shadow-xs transition hover:bg-[#0e2d3f] disabled:opacity-45"
          >
            Reconcile
          </button>
          <button
            type="button"
            disabled={busyAction !== null}
            onClick={() => {
              if (
                window.confirm(
                  'EMERGENCY STOP will disable new entries, cancel resting SL orders, and immediately exit all open broker positions across all strategies. Proceed?'
                )
              ) {
                void runAction('EMERGENCY STOP', () => api.post('/controls/emergency-stop'));
              }
            }}
            className="rounded-xl bg-red-600 px-3.5 py-2 text-xs font-bold text-white shadow-xs transition hover:bg-red-700 disabled:opacity-45"
          >
            Emergency Stop
          </button>
        </div>
      </div>

      {actionMessage && (
        <div
          className={`rounded-xl border px-4 py-2.5 text-xs font-semibold ${
            actionMessage.type === 'ok'
              ? 'border-emerald-300 bg-emerald-50 text-emerald-800'
              : 'border-red-300 bg-red-50 text-red-700'
          }`}
        >
          {actionMessage.text}
        </div>
      )}

      {/* ================================================================= */}
      {/* OVERVIEW MODE — Institutional Ocean-Teal Cards on Crisp White      */}
      {/* ================================================================= */}
      {view === 'OVERVIEW' || !selectedStrategy ? (
        <div className="space-y-8">
          {/* Row 1: 3 Spacious Top Summary Cards */}
          <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
            {/* Live Zebu Margin */}
            <div className="ocean-card p-6">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold tracking-[0.09em] text-sky-200/75 uppercase">
                  LIVE ZEBU MARGIN
                </span>
                <span
                  className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                    data.zebuStatus === 'CONNECTED'
                      ? 'bg-emerald-400/15 text-emerald-300'
                      : 'bg-rose-400/15 text-rose-300'
                  }`}
                >
                  {data.zebuStatus}
                </span>
              </div>
              <div className="tabular-nums mt-3 text-3xl font-extrabold tracking-tight text-white">
                {formatInr(data.availableMargin)}
              </div>
              <div className="mt-2.5 text-xs text-sky-200/70">
                Mode: {data.tradingMode === 'LIVE_AUTO' ? 'LIVE AUTO' : 'LIVE MANUAL'} ·{' '}
                <span className={data.entriesEnabled ? 'font-semibold text-emerald-400' : 'text-sky-200/70'}>
                  {data.entriesEnabled ? 'Entries ENABLED' : 'Entries PAUSED'}
                </span>
              </div>
            </div>

            {/* Live Open MTM / Overall P&L */}
            <div className="ocean-card p-6">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold tracking-[0.09em] text-sky-200/75 uppercase">
                  OVERALL TODAY’S P&L ({data.positions.length} OPEN)
                </span>
              </div>
              <div
                className={`tabular-nums mt-3 text-3xl font-extrabold tracking-tight ${darkPnlColor(overallTotalPnl)}`}
              >
                {formatInr(overallTotalPnl)}
              </div>
              <div className="tabular-nums mt-2.5 text-xs text-sky-200/75">
                Unrealized:{' '}
                <span className={`font-semibold ${darkPnlColor(overallUnrealized)}`}>
                  {formatInr(overallUnrealized)}
                </span>{' '}
                · Realized:{' '}
                <span className={`font-semibold ${darkPnlColor(overallRealized)}`}>
                  {formatInr(overallRealized)}
                </span>
              </div>
            </div>

            {/* Market Feed & Execution Status */}
            <div className="ocean-card p-6">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold tracking-[0.09em] text-sky-200/75 uppercase">
                  MARKET STREAM & DESK
                </span>
                <span
                  className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                    data.marketFeed === 'LIVE'
                      ? 'bg-emerald-400/15 text-emerald-300'
                      : 'bg-rose-400/15 text-rose-300'
                  }`}
                >
                  {data.marketFeed}
                </span>
              </div>
              <div className="mt-3 text-3xl font-extrabold tracking-tight text-white">
                {strategies.filter((s) => s.enabled).length} / {strategies.length}{' '}
                <span className="text-lg font-semibold text-sky-200/70">Active</span>
              </div>
              <div className="mt-2.5 text-xs text-emerald-400">
                NorenWSTP real-time ticks · Exchange SL-LMT active
              </div>
            </div>
          </div>

          {/* Row 2: Live Index Markets — SENSEX & NIFTY 50 */}
          <div className="space-y-3">
            <div>
              <div className="text-[11px] font-bold tracking-[0.1em] text-slate-500 uppercase">
                LIVE INDEX MARKETS
              </div>
              <h2 className="mt-0.5 text-lg font-extrabold tracking-tight text-[#0a1622]">
                SENSEX & NIFTY 50 Real-Time Telemetry
              </h2>
            </div>

            <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
              {/* SENSEX */}
              <div className="ocean-card p-6">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="text-[11px] font-bold tracking-[0.09em] text-sky-200/75 uppercase">
                      BSE SPOT INDEX
                    </div>
                    <div className="mt-1 flex items-center gap-2.5">
                      <span className="text-xl font-extrabold text-white">SENSEX</span>
                      <span className="rounded-md bg-white/10 px-2 py-0.5 text-[10px] font-bold text-sky-200">
                        BSE|1
                      </span>
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="tabular-nums text-2xl font-extrabold tracking-tight text-white">
                      {formatIndexPrice(data.markets?.sensex.ltp ?? data.kpis.indexLtp)}
                    </div>
                    <div className="mt-1 text-xs">
                      {data.markets?.sensex.isExpiryDay ? (
                        <span className="font-semibold text-emerald-400">
                          Today is Expiry ({data.markets.sensex.nearestExpiryDate})
                        </span>
                      ) : (
                        <span className="text-sky-200/70">
                          Next Expiry: {data.markets?.sensex.nearestExpiryDate ?? '—'}
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="mt-5 grid grid-cols-3 gap-3">
                  <div className="ocean-inner px-3.5 py-2.5">
                    <div className="text-[10px] font-semibold tracking-wider text-sky-200/65 uppercase">
                      09:15 Open
                    </div>
                    <div className="tabular-nums mt-1 text-sm font-bold text-white">
                      {formatIndexPrice(data.markets?.sensex.open ?? data.kpis.openingReference)}
                    </div>
                  </div>
                  <div className="ocean-inner px-3.5 py-2.5">
                    <div className="text-[10px] font-semibold tracking-wider text-sky-200/65 uppercase">
                      Prev High
                    </div>
                    <div className="tabular-nums mt-1 text-sm font-bold text-emerald-400">
                      {formatIndexPrice(data.markets?.sensex.prevDayHigh)}
                    </div>
                  </div>
                  <div className="ocean-inner px-3.5 py-2.5">
                    <div className="text-[10px] font-semibold tracking-wider text-sky-200/65 uppercase">
                      Prev Low
                    </div>
                    <div className="tabular-nums mt-1 text-sm font-bold text-rose-400">
                      {formatIndexPrice(data.markets?.sensex.prevDayLow)}
                    </div>
                  </div>
                </div>
              </div>

              {/* NIFTY 50 */}
              <div className="ocean-card p-6">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="text-[11px] font-bold tracking-[0.09em] text-sky-200/75 uppercase">
                      NSE SPOT INDEX
                    </div>
                    <div className="mt-1 flex items-center gap-2.5">
                      <span className="text-xl font-extrabold text-white">NIFTY 50</span>
                      <span className="rounded-md bg-white/10 px-2 py-0.5 text-[10px] font-bold text-sky-200">
                        NSE|26000
                      </span>
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="tabular-nums text-2xl font-extrabold tracking-tight text-white">
                      {formatIndexPrice(data.markets?.nifty.ltp)}
                    </div>
                    <div className="mt-1 text-xs text-emerald-400">
                      11:30 IST ±0.2% Decision Window
                    </div>
                  </div>
                </div>

                <div className="mt-5 grid grid-cols-3 gap-3">
                  <div className="ocean-inner px-3.5 py-2.5">
                    <div className="text-[10px] font-semibold tracking-wider text-sky-200/65 uppercase">
                      09:15 Open
                    </div>
                    <div className="tabular-nums mt-1 text-sm font-bold text-white">
                      {formatIndexPrice(data.markets?.nifty.open)}
                    </div>
                  </div>
                  <div className="ocean-inner px-3.5 py-2.5">
                    <div className="text-[10px] font-semibold tracking-wider text-sky-200/65 uppercase">
                      CE (+0.2%)
                    </div>
                    <div className="tabular-nums mt-1 text-sm font-bold text-emerald-400">
                      {formatIndexPrice(data.markets?.nifty.ceTrigger)}
                    </div>
                  </div>
                  <div className="ocean-inner px-3.5 py-2.5">
                    <div className="text-[10px] font-semibold tracking-wider text-sky-200/65 uppercase">
                      PE (−0.2%)
                    </div>
                    <div className="tabular-nums mt-1 text-sm font-bold text-rose-400">
                      {formatIndexPrice(data.markets?.nifty.peTrigger)}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Row 3: Active Strategies (Matches Screenshot Card Style) */}
          <div className="space-y-3">
            <div>
              <div className="text-[11px] font-bold tracking-[0.1em] text-slate-500 uppercase">
                ACTIVE STRATEGIES
              </div>
              <h2 className="mt-0.5 text-lg font-extrabold tracking-tight text-[#0a1622]">
                Select a strategy to inspect live metrics & 1-minute chart
              </h2>
            </div>

            <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
              {strategies.map((st) => {
                const stTotal = (
                  Number(st.kpis.combinedUnrealizedPnl) + Number(st.kpis.realizedDailyPnl)
                ).toFixed(2);
                const statusLabel = !st.enabled
                  ? 'DISABLED'
                  : st.positions.length > 0
                    ? `${st.positions.length} OPEN`
                    : st.kpis.strategyStatus;

                return (
                  <button
                    key={st.id}
                    type="button"
                    onClick={() => setView(st.id)}
                    className="ocean-card-interactive flex flex-col justify-between p-5 text-left"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-start gap-3.5">
                        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-white/15 bg-white/10 text-sm font-extrabold text-white">
                          {STRATEGY_BADGE[st.id]}
                        </div>
                        <div>
                          <div className="text-base font-extrabold text-white">{st.shortName}</div>
                          <div className="mt-0.5 text-xs font-medium text-emerald-400">
                            {st.config.capitalPercent}% Margin · {st.config.strikeCount} Strike
                            {st.config.strikeCount > 1 ? 's' : ''} · 15:15 Exit
                          </div>
                          <div
                            className={`tabular-nums mt-2 text-sm font-extrabold ${darkPnlColor(stTotal)}`}
                          >
                            {Number(stTotal) === 0 && st.positions.length === 0 ? (
                              <span className="text-xs font-medium text-sky-200/70">
                                Click to view details & chart
                              </span>
                            ) : (
                              formatInr(stTotal)
                            )}
                          </div>
                        </div>
                      </div>

                      <span className="shrink-0 rounded-md bg-white px-2.5 py-1 text-[10px] font-extrabold tracking-wide text-[#091e2a] uppercase shadow-xs">
                        {statusLabel}
                      </span>
                    </div>

                    <div className="mt-4 flex items-center justify-between border-t border-white/10 pt-3 text-[11px] text-sky-200/75">
                      <span className="truncate pr-2">{st.kpis.strategyTriggers}</span>
                      <span className="shrink-0 font-bold text-white">→</span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      ) : (
        /* ================================================================= */
        /* DEDICATED STRATEGY DETAIL VIEW                                    */
        /* ================================================================= */
        <div className="space-y-6">
          {/* Strategy Banner */}
          <div className="ocean-card flex flex-wrap items-center justify-between gap-4 p-6">
            <div>
              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => setView('OVERVIEW')}
                  className="rounded-xl bg-white px-3 py-1.5 text-xs font-bold text-[#091e2a] transition hover:bg-sky-50"
                >
                  ← Overview
                </button>
                <h2 className="text-xl font-extrabold tracking-tight text-white">
                  {selectedStrategy.name}
                </h2>
                <span
                  className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                    selectedStrategy.enabled
                      ? 'bg-emerald-400/20 text-emerald-300'
                      : 'bg-white/10 text-sky-200/80'
                  }`}
                >
                  {selectedStrategy.enabled ? 'ENABLED' : 'DISABLED'}
                </span>
              </div>
              <p className="mt-2 text-xs text-sky-200/80">{selectedStrategy.subtitle}</p>
            </div>

            <div className="ocean-inner px-4 py-2.5 text-right">
              <div className="text-[10px] font-bold tracking-wider text-sky-200/65 uppercase">
                Allocation Config
              </div>
              <div className="tabular-nums mt-0.5 text-xs font-bold text-white">
                {selectedStrategy.config.allocationMode === 'FIXED_LOTS'
                  ? `${selectedStrategy.config.fixedLots} Lots (Cap ${selectedStrategy.config.capitalPercent}%)`
                  : `${selectedStrategy.config.capitalPercent}% Fixed Premium`}{' '}
                · {selectedStrategy.config.strikeCount} Strike
                {selectedStrategy.config.strikeCount > 1 ? 's' : ''}
              </div>
            </div>
          </div>

          {/* Dedicated Zebu MYNT QuickAuth Account Box (ONLY for SENSEX_EXPIRY & NIFTY_INTRADAY) */}
          <MultiAccountBrokerPanel
            strategyId={selectedStrategy.id}
            strategyName={selectedStrategy.shortName}
            accounts={selectedStrategy.accounts ?? []}
            onChanged={onRefresh}
          />

          {/* Clean 4-Card Ocean-Teal Strategy KPI Row */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="ocean-card p-5">
              <div className="text-[11px] font-bold tracking-[0.08em] text-sky-200/75 uppercase">
                {selectedStrategy.underlyingSymbol} LIVE MARKET
              </div>
              <div className="tabular-nums mt-2 text-2xl font-extrabold text-white">
                {formatIndexPrice(selectedStrategy.kpis.indexLtp)}
              </div>
              <div className="tabular-nums mt-1.5 text-xs text-sky-200/70">
                Open Ref: {formatIndexPrice(selectedStrategy.kpis.openingReference)}
              </div>
            </div>

            <div className="ocean-card p-5">
              <div className="text-[11px] font-bold tracking-[0.08em] text-sky-200/75 uppercase">
                STRATEGY STATE
              </div>
              <div className="mt-2 text-lg font-extrabold text-white">
                {selectedStrategy.kpis.strategyStatus}
              </div>
              <div className="mt-1.5 line-clamp-2 text-[11px] leading-snug text-emerald-400">
                {selectedStrategy.kpis.strategyTriggers}
              </div>
            </div>

            <div className="ocean-card p-5">
              <div className="text-[11px] font-bold tracking-[0.08em] text-sky-200/75 uppercase">
                OPTION / SL / TARGET
              </div>
              <div className="tabular-nums mt-2 text-base font-extrabold text-white">
                {selectedStrategy.kpis.optionEntry
                  ? `${formatInr(selectedStrategy.kpis.optionEntry)} → ${formatInr(selectedStrategy.kpis.optionLtp)}`
                  : 'No Active Position'}
              </div>
              <div className="tabular-nums mt-1.5 text-xs text-sky-200/75">
                SL:{' '}
                <span className="font-bold text-rose-400">
                  {formatInr(selectedStrategy.kpis.activeSl)}
                </span>{' '}
                ·{' '}
                {selectedStrategy.kpis.targetPrice ? (
                  <>
                    Tgt:{' '}
                    <span className="font-bold text-emerald-400">
                      {formatInr(selectedStrategy.kpis.targetPrice)}
                    </span>
                  </>
                ) : selectedStrategy.kpis.breakevenTrigger ? (
                  <>
                    BE @{' '}
                    <span className="font-bold text-emerald-400">
                      {formatInr(selectedStrategy.kpis.breakevenTrigger)}
                    </span>
                  </>
                ) : (
                  'Target: None'
                )}
              </div>
            </div>

            <div className="ocean-card p-5">
              <div className="text-[11px] font-bold tracking-[0.08em] text-sky-200/75 uppercase">
                STRATEGY P&L
              </div>
              <div
                className={`tabular-nums mt-2 text-2xl font-extrabold ${darkPnlColor(selectedStrategy.kpis.combinedUnrealizedPnl)}`}
              >
                {formatInr(selectedStrategy.kpis.combinedUnrealizedPnl)}
              </div>
              <div className="tabular-nums mt-1.5 text-xs text-sky-200/75">
                Realized:{' '}
                <span className={`font-bold ${darkPnlColor(selectedStrategy.kpis.realizedDailyPnl)}`}>
                  {formatInr(selectedStrategy.kpis.realizedDailyPnl)}
                </span>
              </div>
            </div>
          </div>

          {/* Live 1-Minute Candlestick Chart */}
          <CandlestickChart
            candles={selectedStrategy.candles}
            markers={selectedStrategy.markers}
            symbol={`${selectedStrategy.underlyingExchange}:${selectedStrategy.underlyingSymbol}`}
            squeezeRange={selectedStrategy.squeezeRange}
          />

          {/* Live Option Positions Panel */}
          <div className="sky-card p-5">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-extrabold text-[#0a1622]">
                  Live Option Positions — {selectedStrategy.shortName}
                </h2>
                <p className="text-xs text-slate-500">
                  Exchange-side MYNT SL-LMT protection with independent per-leg close controls
                </p>
              </div>
              <div className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-1.5 text-xs font-bold">
                Unrealized:{' '}
                <span
                  className={`tabular-nums ${pnlColorClass(selectedStrategy.kpis.combinedUnrealizedPnl)}`}
                >
                  {formatInr(selectedStrategy.kpis.combinedUnrealizedPnl)}
                </span>
              </div>
            </div>

            {selectedStrategy.positions.length === 0 ? (
              <div className="sky-card-white-inner p-5 text-center text-xs text-slate-500">
                No open option positions currently active for {selectedStrategy.shortName}.
              </div>
            ) : (
              <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
                <table className="min-w-full divide-y divide-slate-200 text-left text-xs">
                  <thead className="bg-slate-50 text-[11px] font-bold text-slate-600 uppercase">
                    <tr>
                      <th className="px-4 py-3">Contract</th>
                      <th className="px-4 py-3">Strike / Expiry</th>
                      <th className="px-4 py-3">Qty & Lots</th>
                      <th className="px-4 py-3">Entry / LTP</th>
                      <th className="px-4 py-3">Initial SL</th>
                      <th className="px-4 py-3">Active SL / BE</th>
                      <th className="px-4 py-3">Target</th>
                      <th className="px-4 py-3">Unrealized P&L</th>
                      <th className="px-4 py-3 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {selectedStrategy.positions.map((pos) => (
                      <tr key={pos.id} className="transition hover:bg-slate-50/80">
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-1.5 font-bold text-[#0a1622]">
                            <span>{pos.tradingSymbol}</span>
                            <span className="rounded border border-sky-200 bg-sky-50 px-1.5 py-0.5 text-[10px] font-bold text-sky-900">
                              Acct {pos.accountSlot ?? 1}
                              {pos.brokerClientIdMasked ? ` · ${pos.brokerClientIdMasked}` : ''}
                            </span>
                          </div>
                          <div className="text-[11px] text-slate-500">
                            {pos.exchange} · {pos.strikeRole}
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <div className="font-semibold text-slate-800">
                            {pos.strikePrice} {pos.optionType}
                          </div>
                          <div className="text-[11px] text-slate-500">
                            {pos.expiryDate || '—'}
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <div className="font-bold text-[#0a1622]">{pos.quantity} qty</div>
                          <div className="text-[11px] text-slate-500">
                            {pos.filledLots}/{pos.requestedLots} lots (LS {pos.lotSize})
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <div className="text-slate-600">Entry: {formatInr(pos.avgEntryPrice)}</div>
                          <div className="font-bold text-[#0a1622]">
                            LTP: {formatInr(pos.liveLtp)}
                          </div>
                        </td>
                        <td className="px-4 py-3 text-slate-700">{formatInr(pos.initialSlPrice)}</td>
                        <td className="px-4 py-3 font-bold text-[#0a1622]">
                          {formatInr(pos.activeSlPrice)}
                          {pos.breakevenActivated && (
                            <span className="ml-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-1.5 py-0.5 text-[10px] text-emerald-700">
                              BE
                            </span>
                          )}
                          {!pos.breakevenActivated && pos.breakevenTriggerPrice && (
                            <div className="text-[10px] font-normal text-slate-500">
                              BE @ {formatInr(pos.breakevenTriggerPrice)}
                            </div>
                          )}
                        </td>
                        <td className="px-4 py-3 font-bold text-emerald-700">
                          {pos.targetPrice ? formatInr(pos.targetPrice) : 'None'}
                        </td>
                        <td
                          className={`px-4 py-3 font-extrabold ${pnlColorClass(pos.unrealizedPnl)}`}
                        >
                          {formatInr(pos.unrealizedPnl)}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <button
                            type="button"
                            disabled={busyAction !== null}
                            onClick={() =>
                              runAction(`Close ${pos.tradingSymbol}`, () =>
                                api.post(`/positions/${pos.id}/close`)
                              )
                            }
                            className="rounded-lg border border-red-600 bg-white px-3 py-1.5 text-xs font-bold text-red-600 transition hover:bg-red-50 disabled:opacity-50"
                          >
                            Close Now
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Live Execution Logs */}
          <div className="sky-card p-5">
            <h2 className="mb-3 text-sm font-extrabold text-[#0a1622]">Live Execution Logs</h2>
            <div className="max-h-60 overflow-y-auto rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 font-mono text-[11px]">
              {data.logs.length === 0 ? (
                <div className="text-slate-400">No execution logs recorded yet.</div>
              ) : (
                <div className="space-y-1.5">
                  {data.logs.map((log) => (
                    <div
                      key={log.id}
                      className="flex items-start gap-2.5 border-b border-slate-200/70 pb-1.5"
                    >
                      <span className="shrink-0 text-slate-400">
                        {new Date(log.createdAt).toLocaleTimeString('en-IN', {
                          timeZone: 'Asia/Kolkata',
                          hour12: false,
                        })}
                      </span>
                      <span
                        className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                          log.level === 'ERROR'
                            ? 'bg-red-100 text-red-700'
                            : log.level === 'RISK'
                              ? 'bg-amber-100 text-amber-800'
                              : log.level === 'ORDER'
                                ? 'bg-emerald-100 text-emerald-800'
                                : 'bg-slate-200/80 text-slate-700'
                        }`}
                      >
                        {log.level}
                      </span>
                      <span className="shrink-0 font-bold text-slate-600">[{log.category}]</span>
                      <span className="text-[#0a1622]">{log.message}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
