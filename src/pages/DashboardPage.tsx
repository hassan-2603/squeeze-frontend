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
      <div className="sky-card p-6 text-sm text-neutral-700">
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

  const controlsPanel = (
    <div className="sky-card p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold text-black">Strategy Control & Safety</h2>
          <p className="text-xs text-neutral-600">
            Master Entries:{' '}
            <span
              className={
                data.entriesEnabled
                  ? 'font-semibold text-emerald-700'
                  : 'font-semibold text-neutral-800'
              }
            >
              {data.entriesEnabled
                ? 'ENABLED (Session Config Locked)'
                : 'DISABLED (Config Unlocked)'}
            </span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={busyAction !== null || data.entriesEnabled}
            onClick={() => runAction('Enable Entries', () => api.post('/controls/enable-entries'))}
            className="rounded-md border border-emerald-700 bg-white px-3.5 py-2 text-xs font-semibold text-emerald-700 hover:bg-emerald-50 disabled:opacity-50"
          >
            Enable Entries
          </button>

          <button
            type="button"
            disabled={busyAction !== null || !data.entriesEnabled}
            onClick={() =>
              runAction('Disable New Entries', () => api.post('/controls/disable-entries'))
            }
            className="rounded-md border border-sky-300 bg-white px-3.5 py-2 text-xs font-semibold text-black hover:bg-sky-50 disabled:opacity-50"
          >
            Disable New Entries
          </button>

          <button
            type="button"
            disabled={busyAction !== null}
            onClick={() => runAction('Reconcile Broker', () => api.post('/controls/reconcile'))}
            className="rounded-md border border-sky-300 bg-white px-3.5 py-2 text-xs font-semibold text-black hover:bg-sky-50 disabled:opacity-50"
          >
            Reconcile Broker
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
            className="rounded-md border border-red-600 bg-red-600 px-4 py-2 text-xs font-semibold text-white hover:bg-red-700 disabled:opacity-50"
          >
            EMERGENCY STOP
          </button>
        </div>
      </div>

      {actionMessage && (
        <div
          className={`mt-3 rounded-md border px-3 py-2 text-xs ${
            actionMessage.type === 'ok'
              ? 'border-emerald-200 bg-white text-emerald-700'
              : 'border-red-200 bg-white text-red-600'
          }`}
        >
          {actionMessage.text}
        </div>
      )}
    </div>
  );

  return (
    <div className="space-y-5">
      {/* Top Strategy View Switcher */}
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => setView('OVERVIEW')}
          className={`rounded-md border px-3.5 py-1.5 text-xs font-semibold transition ${
            view === 'OVERVIEW'
              ? 'border-sky-600 bg-sky-50 text-black'
              : 'border-sky-200/80 bg-white text-neutral-700 hover:bg-sky-50/50'
          }`}
        >
          Dashboard Overview
        </button>
        {strategies.map((st) => (
          <button
            key={st.id}
            type="button"
            onClick={() => setView(st.id)}
            className={`flex items-center gap-2 rounded-md border px-3.5 py-1.5 text-xs font-semibold transition ${
              view === st.id
                ? 'border-sky-600 bg-sky-50 text-black'
                : 'border-sky-200/80 bg-white text-neutral-700 hover:bg-sky-50/50'
            }`}
          >
            <span>{st.shortName}</span>
            <span
              className={`rounded px-1.5 py-0.5 text-[10px] ${
                st.enabled
                  ? 'border border-emerald-200 bg-emerald-50 text-emerald-700'
                  : 'border border-neutral-200 bg-neutral-50 text-neutral-600'
              }`}
            >
              {st.enabled ? 'ON' : 'OFF'}
            </span>
          </button>
        ))}
      </div>

      {/* ================================================================= */}
      {/* OVERVIEW MODE: Overall P&L + SENSEX & NIFTY Markets + 3 Strategies */}
      {/* ================================================================= */}
      {view === 'OVERVIEW' || !selectedStrategy ? (
        <div className="space-y-5">
          {/* Overall P&L & Account Status */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            <KpiCard
              label="Overall Net P&L (Today)"
              value={formatInr(overallTotalPnl)}
              valueClass={pnlColorClass(overallTotalPnl)}
              sub="Unrealized + Realized"
            />
            <KpiCard
              label="Combined Unrealized P&L"
              value={formatInr(overallUnrealized)}
              valueClass={pnlColorClass(overallUnrealized)}
              sub={`${data.positions.length} open leg(s)`}
            />
            <KpiCard
              label="Combined Realized P&L"
              value={formatInr(overallRealized)}
              valueClass={pnlColorClass(overallRealized)}
              sub="After statutory charges"
            />
            <KpiCard
              label="Zebu Live Margin"
              value={formatInr(data.availableMargin)}
              sub={data.zebuStatus}
            />
            <KpiCard
              label="Market Feed"
              value={data.marketFeed}
              valueClass={data.marketFeed === 'LIVE' ? 'text-emerald-700' : 'text-red-600'}
              sub="NorenWSTP Stream"
            />
            <KpiCard
              label="Trading Mode"
              value={data.tradingMode === 'LIVE_AUTO' ? 'LIVE AUTO' : 'LIVE MANUAL'}
              sub={data.entriesEnabled ? 'Entries ENABLED' : 'Entries DISABLED'}
            />
          </div>

          {/* Live Markets: SENSEX & NIFTY */}
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {/* SENSEX Market Card */}
            <div className="sky-card p-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="text-xs font-semibold text-neutral-600">BSE INDEX MARKET</div>
                  <h2 className="text-base font-bold text-black">SENSEX</h2>
                </div>
                <div className="text-right">
                  <div className="text-xl font-bold text-black">
                    {formatIndexPrice(data.markets?.sensex.ltp ?? data.kpis.indexLtp)}
                  </div>
                  <div className="text-[11px] text-neutral-600">
                    {data.markets?.sensex.isExpiryDay ? (
                      <span className="font-semibold text-emerald-700">
                        TODAY IS EXPIRY ({data.markets.sensex.nearestExpiryDate})
                      </span>
                    ) : (
                      <span>Next Expiry: {data.markets?.sensex.nearestExpiryDate ?? '—'}</span>
                    )}
                  </div>
                </div>
              </div>
              <div className="mt-3 grid grid-cols-3 gap-2 text-xs">
                <div className="sky-card-white-inner p-2.5">
                  <div className="text-[10px] text-neutral-600">09:15 Open</div>
                  <div className="mt-0.5 font-semibold text-black">
                    {formatIndexPrice(data.markets?.sensex.open ?? data.kpis.openingReference)}
                  </div>
                </div>
                <div className="sky-card-white-inner p-2.5">
                  <div className="text-[10px] text-neutral-600">Prev Day High</div>
                  <div className="mt-0.5 font-semibold text-emerald-700">
                    {formatIndexPrice(data.markets?.sensex.prevDayHigh)}
                  </div>
                </div>
                <div className="sky-card-white-inner p-2.5">
                  <div className="text-[10px] text-neutral-600">Prev Day Low</div>
                  <div className="mt-0.5 font-semibold text-red-600">
                    {formatIndexPrice(data.markets?.sensex.prevDayLow)}
                  </div>
                </div>
              </div>
            </div>

            {/* NIFTY 50 Market Card */}
            <div className="sky-card p-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="text-xs font-semibold text-neutral-600">NSE INDEX MARKET</div>
                  <h2 className="text-base font-bold text-black">NIFTY 50</h2>
                </div>
                <div className="text-right">
                  <div className="text-xl font-bold text-black">
                    {formatIndexPrice(data.markets?.nifty.ltp)}
                  </div>
                  <div className="text-[11px] text-neutral-600">11:30 IST ±0.2% Breakout</div>
                </div>
              </div>
              <div className="mt-3 grid grid-cols-3 gap-2 text-xs">
                <div className="sky-card-white-inner p-2.5">
                  <div className="text-[10px] text-neutral-600">09:15 Open</div>
                  <div className="mt-0.5 font-semibold text-black">
                    {formatIndexPrice(data.markets?.nifty.open)}
                  </div>
                </div>
                <div className="sky-card-white-inner p-2.5">
                  <div className="text-[10px] text-neutral-600">CE Trigger (+0.2%)</div>
                  <div className="mt-0.5 font-semibold text-emerald-700">
                    {formatIndexPrice(data.markets?.nifty.ceTrigger)}
                  </div>
                </div>
                <div className="sky-card-white-inner p-2.5">
                  <div className="text-[10px] text-neutral-600">PE Trigger (−0.2%)</div>
                  <div className="mt-0.5 font-semibold text-red-600">
                    {formatIndexPrice(data.markets?.nifty.peTrigger)}
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* 3 Clickable Strategy Cards */}
          <div>
            <div className="mb-2 flex items-center justify-between">
              <h2 className="text-sm font-semibold text-black">
                Active Strategies — Click any strategy to open full chart, live positions & P&L
              </h2>
            </div>
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
              {strategies.map((st) => {
                const stTotal = (
                  Number(st.kpis.combinedUnrealizedPnl) + Number(st.kpis.realizedDailyPnl)
                ).toFixed(2);
                return (
                  <button
                    key={st.id}
                    type="button"
                    onClick={() => setView(st.id)}
                    className="sky-card flex flex-col justify-between p-4 text-left transition hover:border-sky-400 hover:shadow-sm"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="text-sm font-bold text-black">{st.shortName}</div>
                          <div className="mt-0.5 text-[11px] text-neutral-600">{st.name}</div>
                        </div>
                        <span
                          className={`rounded-md border px-2 py-0.5 text-[10px] font-semibold ${
                            st.enabled
                              ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                              : 'border-neutral-200 bg-white text-neutral-600'
                          }`}
                        >
                          {st.enabled ? 'ENABLED' : 'DISABLED'}
                        </span>
                      </div>

                      <p className="mt-2 text-[11px] leading-relaxed text-neutral-600">
                        {st.subtitle}
                      </p>

                      <div className="mt-3 grid grid-cols-2 gap-2 text-xs">
                        <div className="sky-card-white-inner p-2">
                          <div className="text-[10px] text-neutral-600">Status</div>
                          <div className="mt-0.5 font-semibold text-black">
                            {st.kpis.strategyStatus}
                          </div>
                        </div>
                        <div className="sky-card-white-inner p-2">
                          <div className="text-[10px] text-neutral-600">Allocation</div>
                          <div className="mt-0.5 font-semibold text-black">
                            {st.config.capitalPercent}% • {st.config.strikeCount} Strike
                            {st.config.strikeCount > 1 ? 's' : ''}
                          </div>
                        </div>
                      </div>

                      <div className="mt-2 rounded-md border border-sky-200/80 bg-white px-2.5 py-1.5 text-[11px] text-neutral-700">
                        {st.kpis.strategyTriggers}
                      </div>
                    </div>

                    <div className="mt-3 flex items-center justify-between border-t border-sky-200/70 pt-2.5 text-xs">
                      <div>
                        <span className="text-neutral-600">Strategy P&L: </span>
                        <span className={`font-bold ${pnlColorClass(stTotal)}`}>
                          {formatInr(stTotal)}
                        </span>
                        <span className="ml-2 text-[11px] text-neutral-600">
                          ({st.positions.length} open)
                        </span>
                      </div>
                      <span className="font-semibold text-sky-800">Open Details →</span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {controlsPanel}
        </div>
      ) : (
        /* ================================================================= */
        /* DEDICATED STRATEGY DETAIL VIEW (Full KPIs, Chart, Positions, Logs) */
        /* ================================================================= */
        <div className="space-y-5">
          {/* Strategy Banner */}
          <div className="sky-card flex flex-wrap items-center justify-between gap-3 p-4">
            <div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setView('OVERVIEW')}
                  className="rounded-md border border-sky-300 bg-white px-2.5 py-1 text-xs font-semibold text-black hover:bg-sky-50"
                >
                  ← Overview
                </button>
                <h2 className="text-base font-bold text-black">{selectedStrategy.name}</h2>
                <span
                  className={`rounded-md border px-2 py-0.5 text-[10px] font-semibold ${
                    selectedStrategy.enabled
                      ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                      : 'border-neutral-200 bg-white text-neutral-600'
                  }`}
                >
                  {selectedStrategy.enabled ? 'ENABLED' : 'DISABLED IN SETTINGS'}
                </span>
              </div>
              <p className="mt-1 text-xs text-neutral-600">{selectedStrategy.subtitle}</p>
            </div>
            <div className="text-right text-xs">
              <div className="text-neutral-600">Configured Capital / Strikes</div>
              <div className="font-semibold text-black">
                {selectedStrategy.config.allocationMode === 'FIXED_LOTS'
                  ? `${selectedStrategy.config.fixedLots} Fixed Lots (Cap ${selectedStrategy.config.capitalPercent}%)`
                  : `${selectedStrategy.config.capitalPercent}% Fixed Premium`}{' '}
                • {selectedStrategy.config.strikeCount} Strike
                {selectedStrategy.config.strikeCount > 1 ? 's' : ''}
              </div>
            </div>
          </div>

          {/* Strategy 12-Card KPI Grid */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            <KpiCard
              label={`${selectedStrategy.underlyingSymbol} Live LTP`}
              value={formatIndexPrice(selectedStrategy.kpis.indexLtp)}
            />
            <KpiCard
              label="Opening Reference"
              value={formatIndexPrice(selectedStrategy.kpis.openingReference)}
            />
            <KpiCard label="Strategy Status" value={selectedStrategy.kpis.strategyStatus} />
            <KpiCard
              label="Zebu Live Margin"
              value={formatInr(data.availableMargin)}
              sub={data.zebuStatus}
            />
            <KpiCard
              label="Market Feed"
              value={data.marketFeed}
              valueClass={data.marketFeed === 'LIVE' ? 'text-emerald-700' : 'text-red-600'}
            />
            <KpiCard label="Open Positions" value={String(selectedStrategy.kpis.positionCount)} />

            <KpiCard
              label="Strategy Triggers"
              value={selectedStrategy.kpis.strategyTriggers}
              compact
            />
            <KpiCard label="Option Entry" value={formatInr(selectedStrategy.kpis.optionEntry)} />
            <KpiCard label="Option LTP" value={formatInr(selectedStrategy.kpis.optionLtp)} />
            <KpiCard
              label={
                selectedStrategy.id === 'SENSEX_SQUEEZE'
                  ? 'Initial SL (50%)'
                  : 'Initial SL (20%)'
              }
              value={formatInr(selectedStrategy.kpis.initialSl)}
            />
            <KpiCard
              label={
                selectedStrategy.id === 'SENSEX_SQUEEZE'
                  ? 'Target (+100%) / Active SL'
                  : selectedStrategy.id === 'NIFTY_INTRADAY'
                    ? 'Target (+200%) / Active SL'
                    : 'Breakeven (+50%) / Active SL'
              }
              value={
                selectedStrategy.kpis.targetPrice
                  ? `${formatInr(selectedStrategy.kpis.targetPrice)} / ${formatInr(selectedStrategy.kpis.activeSl)}`
                  : selectedStrategy.kpis.breakevenTrigger
                    ? `${formatInr(selectedStrategy.kpis.breakevenTrigger)} / ${formatInr(selectedStrategy.kpis.activeSl)}`
                    : formatInr(selectedStrategy.kpis.activeSl)
              }
            />
            <KpiCard
              label="Strategy Unrealized P&L"
              value={formatInr(selectedStrategy.kpis.combinedUnrealizedPnl)}
              valueClass={pnlColorClass(selectedStrategy.kpis.combinedUnrealizedPnl)}
              sub={`Realized Daily: ${formatInr(selectedStrategy.kpis.realizedDailyPnl)}`}
            />
          </div>

          {controlsPanel}

          {/* Real-time 1-Minute Candlestick Chart for this strategy's underlying */}
          <CandlestickChart
            candles={selectedStrategy.candles}
            markers={selectedStrategy.markers}
            symbol={`${selectedStrategy.underlyingExchange}:${selectedStrategy.underlyingSymbol}`}
            squeezeRange={selectedStrategy.squeezeRange}
          />

          {/* Live Option Positions Panel for this strategy */}
          <div className="sky-card p-4">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-semibold text-black">
                  Live Option Positions — {selectedStrategy.shortName}
                </h2>
                <p className="text-xs text-neutral-600">
                  Independent leg tracking with exchange-side MYNT SL-LMT protection and individual
                  exit controls
                </p>
              </div>
              <div className="rounded-md border border-sky-200/80 bg-white px-3 py-1.5 text-xs font-semibold">
                Strategy Unrealized P&L:{' '}
                <span className={pnlColorClass(selectedStrategy.kpis.combinedUnrealizedPnl)}>
                  {formatInr(selectedStrategy.kpis.combinedUnrealizedPnl)}
                </span>
              </div>
            </div>

            {selectedStrategy.positions.length === 0 ? (
              <div className="sky-card-white-inner p-4 text-xs text-neutral-600">
                No open option positions currently active for {selectedStrategy.shortName}.
              </div>
            ) : (
              <div className="overflow-x-auto rounded-lg border border-sky-200/80 bg-white">
                <table className="min-w-full divide-y divide-sky-100 text-left text-xs">
                  <thead className="bg-sky-50/80 text-neutral-700">
                    <tr>
                      <th className="px-3 py-2.5 font-semibold">Symbol / Role</th>
                      <th className="px-3 py-2.5 font-semibold">Strike / Expiry</th>
                      <th className="px-3 py-2.5 font-semibold">Qty & Lots</th>
                      <th className="px-3 py-2.5 font-semibold">Avg Entry / LTP</th>
                      <th className="px-3 py-2.5 font-semibold">Initial SL</th>
                      <th className="px-3 py-2.5 font-semibold">Active SL / BE</th>
                      <th className="px-3 py-2.5 font-semibold">Target</th>
                      <th className="px-3 py-2.5 font-semibold">Unrealized P&L</th>
                      <th className="px-3 py-2.5 text-right font-semibold">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-sky-100">
                    {selectedStrategy.positions.map((pos) => (
                      <tr key={pos.id} className="hover:bg-sky-50/40">
                        <td className="px-3 py-2.5">
                          <div className="font-semibold text-black">{pos.tradingSymbol}</div>
                          <div className="text-[11px] text-neutral-600">
                            {pos.exchange} • {pos.strikeRole}
                          </div>
                        </td>
                        <td className="px-3 py-2.5">
                          <div>
                            {pos.strikePrice} {pos.optionType}
                          </div>
                          <div className="text-[11px] text-neutral-600">
                            {pos.expiryDate || '—'}
                          </div>
                        </td>
                        <td className="px-3 py-2.5">
                          <div className="font-medium text-black">{pos.quantity} qty</div>
                          <div className="text-[11px] text-neutral-600">
                            {pos.filledLots}/{pos.requestedLots} lots (LS {pos.lotSize})
                          </div>
                        </td>
                        <td className="px-3 py-2.5">
                          <div>Entry: {formatInr(pos.avgEntryPrice)}</div>
                          <div className="font-semibold text-black">
                            LTP: {formatInr(pos.liveLtp)}
                          </div>
                        </td>
                        <td className="px-3 py-2.5">{formatInr(pos.initialSlPrice)}</td>
                        <td className="px-3 py-2.5 font-semibold text-black">
                          {formatInr(pos.activeSlPrice)}
                          {pos.breakevenActivated && (
                            <span className="ml-1 rounded border border-emerald-200 bg-emerald-50 px-1.5 py-0.5 text-[10px] text-emerald-700">
                              BE
                            </span>
                          )}
                          {!pos.breakevenActivated && pos.breakevenTriggerPrice && (
                            <div className="text-[10px] font-normal text-neutral-600">
                              BE @ {formatInr(pos.breakevenTriggerPrice)}
                            </div>
                          )}
                        </td>
                        <td className="px-3 py-2.5 font-semibold text-emerald-700">
                          {pos.targetPrice ? formatInr(pos.targetPrice) : 'None'}
                        </td>
                        <td
                          className={`px-3 py-2.5 font-semibold ${pnlColorClass(pos.unrealizedPnl)}`}
                        >
                          {formatInr(pos.unrealizedPnl)}
                        </td>
                        <td className="px-3 py-2.5 text-right">
                          <button
                            type="button"
                            disabled={busyAction !== null}
                            onClick={() =>
                              runAction(`Close ${pos.tradingSymbol}`, () =>
                                api.post(`/positions/${pos.id}/close`)
                              )
                            }
                            className="rounded-md border border-red-600 bg-white px-2.5 py-1 text-xs font-semibold text-red-600 hover:bg-red-50 disabled:opacity-50"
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
          <div className="sky-card p-4">
            <h2 className="mb-3 text-sm font-semibold text-black">Live Execution Logs</h2>
            <div className="max-h-64 overflow-y-auto rounded-lg border border-sky-200/80 bg-white p-3 font-mono text-xs">
              {data.logs.length === 0 ? (
                <div className="text-neutral-500">No execution logs recorded yet.</div>
              ) : (
                <div className="space-y-1.5">
                  {data.logs.map((log) => (
                    <div
                      key={log.id}
                      className="flex items-start gap-2 border-b border-sky-50 pb-1"
                    >
                      <span className="shrink-0 text-neutral-500">
                        {new Date(log.createdAt).toLocaleTimeString('en-IN', {
                          timeZone: 'Asia/Kolkata',
                          hour12: false,
                        })}
                      </span>
                      <span
                        className={`shrink-0 rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                          log.level === 'ERROR'
                            ? 'bg-red-50 text-red-600'
                            : log.level === 'RISK'
                              ? 'bg-amber-50 text-amber-800'
                              : log.level === 'ORDER'
                                ? 'bg-emerald-50 text-emerald-700'
                                : 'bg-sky-50 text-neutral-700'
                        }`}
                      >
                        {log.level}
                      </span>
                      <span className="shrink-0 font-semibold text-neutral-700">
                        [{log.category}]
                      </span>
                      <span className="text-black">{log.message}</span>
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

function KpiCard({
  label,
  value,
  sub,
  valueClass = 'text-black',
  compact = false,
}: {
  label: string;
  value: string;
  sub?: string;
  valueClass?: string;
  compact?: boolean;
}) {
  return (
    <div className="sky-card p-3">
      <div className="text-[11px] font-medium text-neutral-600">{label}</div>
      <div
        className={`mt-1 font-semibold ${compact ? 'text-xs leading-snug' : 'text-base'} ${valueClass}`}
      >
        {value}
      </div>
      {sub && <div className="mt-0.5 text-[11px] text-neutral-600">{sub}</div>}
    </div>
  );
}
