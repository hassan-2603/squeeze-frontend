import { useState } from 'react';
import { api, formatInr, pnlColorClass } from '../api';
import { DashboardData, ManagedStrategyId, StrategyDashboardItem } from '../types';
import { CandlestickChart } from '../components/CandlestickChart';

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
      <div className="sky-card p-8 text-sm text-slate-600">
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
      {/* Top Strategy Switcher Strip */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex flex-wrap items-center gap-1.5 rounded-xl border border-sky-200/80 bg-sky-50/50 p-1">
          <button
            type="button"
            onClick={() => setView('OVERVIEW')}
            className={`rounded-lg px-4 py-1.5 text-xs font-semibold transition ${
              view === 'OVERVIEW'
                ? 'border border-sky-200 bg-white text-slate-900 shadow-xs'
                : 'border border-transparent text-slate-600 hover:text-slate-900'
            }`}
          >
            Overview
          </button>
          {strategies.map((st) => (
            <button
              key={st.id}
              type="button"
              onClick={() => setView(st.id)}
              className={`flex items-center gap-2 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
                view === st.id
                  ? 'border border-sky-200 bg-white text-slate-900 shadow-xs'
                  : 'border border-transparent text-slate-600 hover:text-slate-900'
              }`}
            >
              <span>{st.shortName}</span>
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  st.enabled ? 'bg-emerald-600' : 'bg-slate-300'
                }`}
              />
            </button>
          ))}
        </div>

        {/* Compact Action Controls */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={busyAction !== null || data.entriesEnabled}
            onClick={() => runAction('Enable Entries', () => api.post('/controls/enable-entries'))}
            className="rounded-lg border border-emerald-600/80 bg-white px-3.5 py-1.5 text-xs font-semibold text-emerald-700 transition hover:bg-emerald-50 disabled:opacity-45"
          >
            Enable Entries
          </button>
          <button
            type="button"
            disabled={busyAction !== null || !data.entriesEnabled}
            onClick={() =>
              runAction('Disable New Entries', () => api.post('/controls/disable-entries'))
            }
            className="rounded-lg border border-sky-200 bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-800 transition hover:bg-sky-50 disabled:opacity-45"
          >
            Disable Entries
          </button>
          <button
            type="button"
            disabled={busyAction !== null}
            onClick={() => runAction('Reconcile Broker', () => api.post('/controls/reconcile'))}
            className="rounded-lg border border-sky-200 bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-800 transition hover:bg-sky-50 disabled:opacity-45"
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
            className="rounded-lg border border-red-600 bg-red-600 px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-red-700 disabled:opacity-45"
          >
            Emergency Stop
          </button>
        </div>
      </div>

      {actionMessage && (
        <div
          className={`rounded-xl border px-4 py-2.5 text-xs font-medium ${
            actionMessage.type === 'ok'
              ? 'border-emerald-200 bg-emerald-50/60 text-emerald-800'
              : 'border-red-200 bg-red-50/60 text-red-700'
          }`}
        >
          {actionMessage.text}
        </div>
      )}

      {/* ================================================================= */}
      {/* OVERVIEW MODE — Clean, Uncongested Executive Desk                 */}
      {/* ================================================================= */}
      {view === 'OVERVIEW' || !selectedStrategy ? (
        <div className="space-y-7">
          {/* Row 1: Overall Portfolio P&L + Account Margin (2 Spacious Hero Cards) */}
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
            <div className="sky-card p-6 lg:col-span-7">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <div className="text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
                    Overall Today’s P&L
                  </div>
                  <div
                    className={`tabular-nums mt-2 text-3xl font-bold tracking-tight ${pnlColorClass(overallTotalPnl)}`}
                  >
                    {formatInr(overallTotalPnl)}
                  </div>
                </div>
                <span
                  className={`rounded-full border px-3 py-1 text-[11px] font-semibold ${
                    data.entriesEnabled
                      ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                      : 'border-slate-200 bg-white text-slate-600'
                  }`}
                >
                  {data.entriesEnabled ? 'Entries Active' : 'Entries Paused'}
                </span>
              </div>

              <div className="mt-5 grid grid-cols-3 gap-3">
                <div className="sky-card-white-inner px-3.5 py-2.5">
                  <div className="text-[11px] text-slate-500">Unrealized</div>
                  <div
                    className={`tabular-nums mt-0.5 text-sm font-bold ${pnlColorClass(overallUnrealized)}`}
                  >
                    {formatInr(overallUnrealized)}
                  </div>
                </div>
                <div className="sky-card-white-inner px-3.5 py-2.5">
                  <div className="text-[11px] text-slate-500">Realized (Net)</div>
                  <div
                    className={`tabular-nums mt-0.5 text-sm font-bold ${pnlColorClass(overallRealized)}`}
                  >
                    {formatInr(overallRealized)}
                  </div>
                </div>
                <div className="sky-card-white-inner px-3.5 py-2.5">
                  <div className="text-[11px] text-slate-500">Open Positions</div>
                  <div className="tabular-nums mt-0.5 text-sm font-bold text-slate-900">
                    {data.positions.length} leg{data.positions.length === 1 ? '' : 's'}
                  </div>
                </div>
              </div>
            </div>

            <div className="sky-card flex flex-col justify-between p-6 lg:col-span-5">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
                    Zebu Live Available Margin
                  </div>
                  <div className="tabular-nums mt-2 text-3xl font-bold tracking-tight text-slate-900">
                    {formatInr(data.availableMargin)}
                  </div>
                </div>
                <span
                  className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                    data.marketFeed === 'LIVE'
                      ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                      : 'border-red-200 bg-red-50 text-red-600'
                  }`}
                >
                  Feed: {data.marketFeed}
                </span>
              </div>

              <div className="mt-5 grid grid-cols-2 gap-3">
                <div className="sky-card-white-inner px-3.5 py-2.5">
                  <div className="text-[11px] text-slate-500">Broker Status</div>
                  <div
                    className={`mt-0.5 text-xs font-bold ${
                      data.zebuStatus === 'CONNECTED' ? 'text-emerald-700' : 'text-red-600'
                    }`}
                  >
                    {data.zebuStatus}
                  </div>
                </div>
                <div className="sky-card-white-inner px-3.5 py-2.5">
                  <div className="text-[11px] text-slate-500">Execution Mode</div>
                  <div className="mt-0.5 text-xs font-bold text-slate-900">
                    {data.tradingMode === 'LIVE_AUTO' ? 'LIVE AUTO' : 'LIVE MANUAL'}
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Row 2: Live Index Markets — SENSEX & NIFTY 50 */}
          <div className="space-y-3">
            <h2 className="text-xs font-semibold tracking-wider text-slate-500 uppercase">
              Live Index Markets
            </h2>
            <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
              {/* SENSEX */}
              <div className="sky-card p-5">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-base font-bold text-slate-900">SENSEX</span>
                      <span className="rounded-md border border-sky-200 bg-white px-2 py-0.5 text-[10px] font-semibold text-slate-600">
                        BSE
                      </span>
                    </div>
                    <div className="mt-1 text-xs text-slate-500">
                      {data.markets?.sensex.isExpiryDay ? (
                        <span className="font-semibold text-emerald-700">
                          Expiry Day ({data.markets.sensex.nearestExpiryDate})
                        </span>
                      ) : (
                        <span>Next Expiry: {data.markets?.sensex.nearestExpiryDate ?? '—'}</span>
                      )}
                    </div>
                  </div>
                  <div className="tabular-nums text-2xl font-bold tracking-tight text-slate-900">
                    {formatIndexPrice(data.markets?.sensex.ltp ?? data.kpis.indexLtp)}
                  </div>
                </div>

                <div className="mt-4 grid grid-cols-3 gap-2.5">
                  <div className="sky-card-white-inner px-3 py-2">
                    <div className="text-[10px] font-medium text-slate-500">09:15 Open</div>
                    <div className="tabular-nums mt-0.5 text-xs font-semibold text-slate-900">
                      {formatIndexPrice(data.markets?.sensex.open ?? data.kpis.openingReference)}
                    </div>
                  </div>
                  <div className="sky-card-white-inner px-3 py-2">
                    <div className="text-[10px] font-medium text-slate-500">Prev High</div>
                    <div className="tabular-nums mt-0.5 text-xs font-semibold text-emerald-700">
                      {formatIndexPrice(data.markets?.sensex.prevDayHigh)}
                    </div>
                  </div>
                  <div className="sky-card-white-inner px-3 py-2">
                    <div className="text-[10px] font-medium text-slate-500">Prev Low</div>
                    <div className="tabular-nums mt-0.5 text-xs font-semibold text-red-600">
                      {formatIndexPrice(data.markets?.sensex.prevDayLow)}
                    </div>
                  </div>
                </div>
              </div>

              {/* NIFTY 50 */}
              <div className="sky-card p-5">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-base font-bold text-slate-900">NIFTY 50</span>
                      <span className="rounded-md border border-sky-200 bg-white px-2 py-0.5 text-[10px] font-semibold text-slate-600">
                        NSE
                      </span>
                    </div>
                    <div className="mt-1 text-xs text-slate-500">11:30 IST ±0.2% Breakout</div>
                  </div>
                  <div className="tabular-nums text-2xl font-bold tracking-tight text-slate-900">
                    {formatIndexPrice(data.markets?.nifty.ltp)}
                  </div>
                </div>

                <div className="mt-4 grid grid-cols-3 gap-2.5">
                  <div className="sky-card-white-inner px-3 py-2">
                    <div className="text-[10px] font-medium text-slate-500">09:15 Open</div>
                    <div className="tabular-nums mt-0.5 text-xs font-semibold text-slate-900">
                      {formatIndexPrice(data.markets?.nifty.open)}
                    </div>
                  </div>
                  <div className="sky-card-white-inner px-3 py-2">
                    <div className="text-[10px] font-medium text-slate-500">CE (+0.2%)</div>
                    <div className="tabular-nums mt-0.5 text-xs font-semibold text-emerald-700">
                      {formatIndexPrice(data.markets?.nifty.ceTrigger)}
                    </div>
                  </div>
                  <div className="sky-card-white-inner px-3 py-2">
                    <div className="text-[10px] font-medium text-slate-500">PE (−0.2%)</div>
                    <div className="tabular-nums mt-0.5 text-xs font-semibold text-red-600">
                      {formatIndexPrice(data.markets?.nifty.peTrigger)}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Row 3: 3 Clickable Strategy Cards */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-xs font-semibold tracking-wider text-slate-500 uppercase">
                Strategies — Select to Open Live Chart & Positions
              </h2>
            </div>

            <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
              {strategies.map((st) => {
                const stTotal = (
                  Number(st.kpis.combinedUnrealizedPnl) + Number(st.kpis.realizedDailyPnl)
                ).toFixed(2);
                return (
                  <button
                    key={st.id}
                    type="button"
                    onClick={() => setView(st.id)}
                    className="sky-card-interactive flex flex-col justify-between p-5 text-left"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="text-base font-bold text-slate-900">{st.shortName}</div>
                          <div className="mt-0.5 text-xs text-slate-500">{st.name}</div>
                        </div>
                        <span
                          className={`rounded-full border px-2.5 py-0.5 text-[10px] font-semibold ${
                            st.enabled
                              ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                              : 'border-slate-200 bg-white text-slate-500'
                          }`}
                        >
                          {st.enabled ? 'ON' : 'OFF'}
                        </span>
                      </div>

                      <div className="mt-4 grid grid-cols-2 gap-2.5">
                        <div className="sky-card-white-inner px-3 py-2">
                          <div className="text-[10px] text-slate-500">State</div>
                          <div className="mt-0.5 truncate text-xs font-semibold text-slate-900">
                            {st.kpis.strategyStatus}
                          </div>
                        </div>
                        <div className="sky-card-white-inner px-3 py-2">
                          <div className="text-[10px] text-slate-500">Margin / Strikes</div>
                          <div className="tabular-nums mt-0.5 text-xs font-semibold text-slate-900">
                            {st.config.capitalPercent}% • {st.config.strikeCount}S
                          </div>
                        </div>
                      </div>

                      <div className="mt-3 rounded-lg border border-sky-100 bg-white/90 px-3 py-2 text-[11px] leading-relaxed text-slate-600">
                        {st.kpis.strategyTriggers}
                      </div>
                    </div>

                    <div className="mt-4 flex items-center justify-between border-t border-sky-200/70 pt-3 text-xs">
                      <div>
                        <span className="text-slate-500">P&L: </span>
                        <span className={`tabular-nums text-sm font-bold ${pnlColorClass(stTotal)}`}>
                          {formatInr(stTotal)}
                        </span>
                        {st.positions.length > 0 && (
                          <span className="ml-2 rounded-full border border-sky-200 bg-white px-2 py-0.5 text-[10px] font-semibold text-slate-700">
                            {st.positions.length} open
                          </span>
                        )}
                      </div>
                      <span className="text-xs font-semibold text-sky-900">Open →</span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      ) : (
        /* ================================================================= */
        /* DEDICATED STRATEGY DETAIL VIEW — Uncongested 4-Card Summary + Chart */
        /* ================================================================= */
        <div className="space-y-6">
          {/* Strategy Header */}
          <div className="sky-card flex flex-wrap items-center justify-between gap-4 p-5">
            <div>
              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => setView('OVERVIEW')}
                  className="rounded-lg border border-sky-200 bg-white px-3 py-1 text-xs font-semibold text-slate-800 transition hover:bg-sky-50"
                >
                  ← Overview
                </button>
                <h2 className="text-lg font-bold tracking-tight text-slate-900">
                  {selectedStrategy.name}
                </h2>
                <span
                  className={`rounded-full border px-2.5 py-0.5 text-[10px] font-semibold ${
                    selectedStrategy.enabled
                      ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                      : 'border-slate-200 bg-white text-slate-500'
                  }`}
                >
                  {selectedStrategy.enabled ? 'ENABLED' : 'DISABLED'}
                </span>
              </div>
              <p className="mt-1.5 text-xs text-slate-600">{selectedStrategy.subtitle}</p>
            </div>

            <div className="sky-card-white-inner px-4 py-2.5 text-right">
              <div className="text-[10px] font-semibold tracking-wider text-slate-500 uppercase">
                Allocation Config
              </div>
              <div className="tabular-nums mt-0.5 text-xs font-bold text-slate-900">
                {selectedStrategy.config.allocationMode === 'FIXED_LOTS'
                  ? `${selectedStrategy.config.fixedLots} Lots (Cap ${selectedStrategy.config.capitalPercent}%)`
                  : `${selectedStrategy.config.capitalPercent}% Fixed Premium`}{' '}
                • {selectedStrategy.config.strikeCount} Strike
                {selectedStrategy.config.strikeCount > 1 ? 's' : ''}
              </div>
            </div>
          </div>

          {/* Clean 4-Card Strategy Telemetry Row (replaces cramped 12-box grid) */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="sky-card p-4">
              <div className="text-[11px] font-medium text-slate-500">
                {selectedStrategy.underlyingSymbol} Live Market
              </div>
              <div className="tabular-nums mt-1 text-2xl font-bold text-slate-900">
                {formatIndexPrice(selectedStrategy.kpis.indexLtp)}
              </div>
              <div className="tabular-nums mt-1 text-xs text-slate-500">
                Open Ref: {formatIndexPrice(selectedStrategy.kpis.openingReference)}
              </div>
            </div>

            <div className="sky-card p-4">
              <div className="text-[11px] font-medium text-slate-500">Strategy State</div>
              <div className="mt-1 text-lg font-bold text-slate-900">
                {selectedStrategy.kpis.strategyStatus}
              </div>
              <div className="mt-1 line-clamp-2 text-[11px] leading-snug text-slate-600">
                {selectedStrategy.kpis.strategyTriggers}
              </div>
            </div>

            <div className="sky-card p-4">
              <div className="text-[11px] font-medium text-slate-500">
                Active Option / SL / Target
              </div>
              <div className="tabular-nums mt-1 text-base font-bold text-slate-900">
                {selectedStrategy.kpis.optionEntry
                  ? `${formatInr(selectedStrategy.kpis.optionEntry)} → ${formatInr(selectedStrategy.kpis.optionLtp)}`
                  : 'No Active Position'}
              </div>
              <div className="tabular-nums mt-1 text-xs text-slate-600">
                SL: <span className="font-semibold text-red-600">{formatInr(selectedStrategy.kpis.activeSl)}</span>
                {' · '}
                {selectedStrategy.kpis.targetPrice ? (
                  <>
                    Tgt:{' '}
                    <span className="font-semibold text-emerald-700">
                      {formatInr(selectedStrategy.kpis.targetPrice)}
                    </span>
                  </>
                ) : selectedStrategy.kpis.breakevenTrigger ? (
                  <>
                    BE @{' '}
                    <span className="font-semibold text-slate-800">
                      {formatInr(selectedStrategy.kpis.breakevenTrigger)}
                    </span>
                  </>
                ) : (
                  'Target: None'
                )}
              </div>
            </div>

            <div className="sky-card p-4">
              <div className="text-[11px] font-medium text-slate-500">Strategy P&L</div>
              <div
                className={`tabular-nums mt-1 text-2xl font-bold ${pnlColorClass(selectedStrategy.kpis.combinedUnrealizedPnl)}`}
              >
                {formatInr(selectedStrategy.kpis.combinedUnrealizedPnl)}
              </div>
              <div className="tabular-nums mt-1 text-xs text-slate-500">
                Realized Today:{' '}
                <span className={`font-semibold ${pnlColorClass(selectedStrategy.kpis.realizedDailyPnl)}`}>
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
                <h2 className="text-sm font-bold text-slate-900">
                  Live Option Positions — {selectedStrategy.shortName}
                </h2>
                <p className="text-xs text-slate-500">
                  Exchange-side MYNT SL-LMT protection with independent per-leg close controls
                </p>
              </div>
              <div className="sky-card-white-inner px-3.5 py-1.5 text-xs font-semibold">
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
              <div className="overflow-x-auto rounded-xl border border-sky-200/80 bg-white">
                <table className="min-w-full divide-y divide-sky-100 text-left text-xs">
                  <thead className="bg-sky-50/70 text-[11px] font-semibold text-slate-600">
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
                  <tbody className="divide-y divide-sky-100/80">
                    {selectedStrategy.positions.map((pos) => (
                      <tr key={pos.id} className="transition hover:bg-sky-50/40">
                        <td className="px-4 py-3">
                          <div className="font-semibold text-slate-900">{pos.tradingSymbol}</div>
                          <div className="text-[11px] text-slate-500">
                            {pos.exchange} • {pos.strikeRole}
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <div className="font-medium text-slate-800">
                            {pos.strikePrice} {pos.optionType}
                          </div>
                          <div className="text-[11px] text-slate-500">
                            {pos.expiryDate || '—'}
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <div className="font-semibold text-slate-900">{pos.quantity} qty</div>
                          <div className="text-[11px] text-slate-500">
                            {pos.filledLots}/{pos.requestedLots} lots (LS {pos.lotSize})
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <div className="text-slate-600">Entry: {formatInr(pos.avgEntryPrice)}</div>
                          <div className="font-bold text-slate-900">
                            LTP: {formatInr(pos.liveLtp)}
                          </div>
                        </td>
                        <td className="px-4 py-3 text-slate-700">{formatInr(pos.initialSlPrice)}</td>
                        <td className="px-4 py-3 font-semibold text-slate-900">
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
                        <td className="px-4 py-3 font-semibold text-emerald-700">
                          {pos.targetPrice ? formatInr(pos.targetPrice) : 'None'}
                        </td>
                        <td
                          className={`px-4 py-3 font-bold ${pnlColorClass(pos.unrealizedPnl)}`}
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
                            className="rounded-lg border border-red-600 bg-white px-3 py-1.5 text-xs font-semibold text-red-600 transition hover:bg-red-50 disabled:opacity-50"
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
            <h2 className="mb-3 text-sm font-bold text-slate-900">Live Execution Logs</h2>
            <div className="max-h-60 overflow-y-auto rounded-xl border border-sky-200/80 bg-white p-3.5 font-mono text-[11px]">
              {data.logs.length === 0 ? (
                <div className="text-slate-400">No execution logs recorded yet.</div>
              ) : (
                <div className="space-y-1.5">
                  {data.logs.map((log) => (
                    <div
                      key={log.id}
                      className="flex items-start gap-2.5 border-b border-sky-50 pb-1.5"
                    >
                      <span className="shrink-0 text-slate-400">
                        {new Date(log.createdAt).toLocaleTimeString('en-IN', {
                          timeZone: 'Asia/Kolkata',
                          hour12: false,
                        })}
                      </span>
                      <span
                        className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                          log.level === 'ERROR'
                            ? 'bg-red-50 text-red-600'
                            : log.level === 'RISK'
                              ? 'bg-amber-50 text-amber-800'
                              : log.level === 'ORDER'
                                ? 'bg-emerald-50 text-emerald-700'
                                : 'bg-sky-50 text-slate-600'
                        }`}
                      >
                        {log.level}
                      </span>
                      <span className="shrink-0 font-semibold text-slate-600">
                        [{log.category}]
                      </span>
                      <span className="text-slate-900">{log.message}</span>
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
