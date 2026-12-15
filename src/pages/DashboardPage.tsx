import { useState } from 'react';
import { api, formatInr, pnlColorClass } from '../api';
import { DashboardData } from '../types';
import { CandlestickChart } from '../components/CandlestickChart';

interface Props {
  data: DashboardData | null;
  onRefresh: () => void;
}

export function DashboardPage({ data, onRefresh }: Props) {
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

  const { kpis } = data;

  return (
    <div className="space-y-5">
      {/* Top KPI Grid */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        <KpiCard
          label={`${data.underlying.symbol} Live LTP`}
          value={kpis.indexLtp ? `₹${Number(kpis.indexLtp).toLocaleString('en-IN', { minimumFractionDigits: 2 })}` : '—'}
        />
        <KpiCard
          label="Opening Reference"
          value={kpis.openingReference ? `₹${Number(kpis.openingReference).toLocaleString('en-IN', { minimumFractionDigits: 2 })}` : '—'}
        />
        <KpiCard label="Strategy Status" value={kpis.strategyStatus} />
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
        <KpiCard label="Open Positions" value={String(kpis.positionCount)} />

        <KpiCard label="Strategy Triggers" value={kpis.strategyTriggers} compact />
        <KpiCard label="Option Entry" value={formatInr(kpis.optionEntry)} />
        <KpiCard label="Option LTP" value={formatInr(kpis.optionLtp)} />
        <KpiCard label="Initial SL (50%)" value={formatInr(kpis.initialSl)} />
        <KpiCard label="Target (+100%) / Active SL" value={kpis.targetPrice ? `${formatInr(kpis.targetPrice)} / ${formatInr(kpis.activeSl)}` : formatInr(kpis.activeSl)} />
        <KpiCard
          label="Combined Unrealized P&L"
          value={formatInr(kpis.combinedUnrealizedPnl)}
          valueClass={pnlColorClass(kpis.combinedUnrealizedPnl)}
          sub={`Realized Daily: ${formatInr(kpis.realizedDailyPnl)}`}
        />
      </div>

      {/* Strategy Control & Safety Panel */}
      <div className="sky-card p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold text-black">Strategy Control & Safety</h2>
            <p className="text-xs text-neutral-600">
              Entries:{' '}
              <span className={data.entriesEnabled ? 'font-semibold text-emerald-700' : 'font-semibold text-neutral-800'}>
                {data.entriesEnabled ? 'ENABLED (Session Config Locked)' : 'DISABLED (Config Unlocked)'}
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
                    'EMERGENCY STOP will disable new entries, cancel resting SL orders, and immediately exit all open broker positions. Proceed?'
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

      {/* Real-time 1-Minute Candlestick Chart */}
      <CandlestickChart
        candles={data.candles}
        markers={data.markers}
        symbol={`${data.underlying.exchange}:${data.underlying.symbol}`}
        squeezeRange={data.squeezeRange}
      />

      {/* Live Option Positions Panel (Every Open Strike Leg Independently) */}
      <div className="sky-card p-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-black">Live Option Positions</h2>
            <p className="text-xs text-neutral-600">
              Independent leg tracking with exchange-side SL-LMT protection and individual exit controls
            </p>
          </div>
          <div className="rounded-md border border-sky-200/80 bg-white px-3 py-1.5 text-xs font-semibold">
            Combined Unrealized P&L:{' '}
            <span className={pnlColorClass(kpis.combinedUnrealizedPnl)}>
              {formatInr(kpis.combinedUnrealizedPnl)}
            </span>
          </div>
        </div>

        {data.positions.length === 0 ? (
          <div className="sky-card-white-inner p-4 text-xs text-neutral-600">
            No open option positions currently active.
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
                  <th className="px-3 py-2.5 font-semibold">Initial SL (50%)</th>
                  <th className="px-3 py-2.5 font-semibold">Active SL</th>
                  <th className="px-3 py-2.5 font-semibold">Target (+100%)</th>
                  <th className="px-3 py-2.5 font-semibold">Unrealized P&L</th>
                  <th className="px-3 py-2.5 text-right font-semibold">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-sky-100">
                {data.positions.map((pos) => (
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
                      <div className="text-[11px] text-neutral-600">{pos.expiryDate || '—'}</div>
                    </td>
                    <td className="px-3 py-2.5">
                      <div className="font-medium text-black">{pos.quantity} qty</div>
                      <div className="text-[11px] text-neutral-600">
                        {pos.filledLots}/{pos.requestedLots} lots (LS {pos.lotSize})
                      </div>
                    </td>
                    <td className="px-3 py-2.5">
                      <div>Entry: {formatInr(pos.avgEntryPrice)}</div>
                      <div className="font-semibold text-black">LTP: {formatInr(pos.liveLtp)}</div>
                    </td>
                    <td className="px-3 py-2.5">{formatInr(pos.initialSlPrice)}</td>
                    <td className="px-3 py-2.5 font-semibold text-black">
                      {formatInr(pos.activeSlPrice)}
                      {pos.breakevenActivated && (
                        <span className="ml-1 rounded border border-emerald-200 bg-emerald-50 px-1.5 py-0.5 text-[10px] text-emerald-700">
                          BE
                        </span>
                      )}
                    </td>
                    <td className="px-3 py-2.5 font-semibold text-emerald-700">
                      {formatInr(pos.targetPrice)}
                    </td>
                    <td className={`px-3 py-2.5 font-semibold ${pnlColorClass(pos.unrealizedPnl)}`}>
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
                <div key={log.id} className="flex items-start gap-2 border-b border-sky-50 pb-1">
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
                  <span className="shrink-0 font-semibold text-neutral-700">[{log.category}]</span>
                  <span className="text-black">{log.message}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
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
