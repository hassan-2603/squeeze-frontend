import { useEffect, useMemo, useState } from 'react';
import { api, formatInr, pnlColorClass } from '../api';
import { ManagedStrategyId, StrategySpecResponse } from '../types';

interface HistoricalTradeRow {
  index: string;
  expiry: string;
  date: string;
  t: 'CE' | 'PE';
  K: number;
  entryHm: string;
  spot: number;
  in: number;
  out: number;
  why: 'ISL' | 'TGT' | 'time' | 'SL' | 'BE';
  pnl: number;
  lot?: number;
  maxUp: number;
  maxUpHm: string;
  maxDn: number;
  maxDnHm: string;
  sigHm: string;
  exitHm: string;
  beHm?: string | null;
  slPx: number;
  prem: number;
  boxLo: number;
  boxHi: number;
  boxFrom: string;
}

interface HistoricalLedgerApi {
  available: boolean;
  strategyId?: ManagedStrategyId;
  summary: {
    totalTrades: number;
    winningTrades: number;
    losingTrades: number;
    winRatePercent: number;
    totalNetProfit: number;
    totalNetLoss: number;
    combinedNetPnl: number;
    avgWin: number;
    avgLoss: number;
    maxDrawdown: number;
    bestTrade: number;
    worstTrade: number;
    exitReasons: Record<string, number>;
    directionCounts: { CE: number; PE: number };
  } | null;
  trades: HistoricalTradeRow[];
}

type LedgerFilter = 'ALL' | 'WIN' | 'LOSS' | 'SL' | 'BE' | 'ISL' | 'TGT' | 'time' | 'CE' | 'PE';

const STRATEGY_TABS: Array<{
  id: ManagedStrategyId;
  badge: string;
  shortName: string;
  subtitle: string;
  sourceLabel: string;
}> = [
  {
    id: 'SENSEX_SQUEEZE',
    badge: 'SQ',
    shortName: 'SENSEX Squeeze',
    subtitle: 'Every day · 30-bar <0.15% squeeze breakout',
    sourceLabel: 'PnL_Dashboard_Nov2026.html',
  },
  {
    id: 'SENSEX_EXPIRY',
    badge: 'SX',
    shortName: 'SENSEX Expiry',
    subtitle: 'Expiry days only · Prev High/Low breakout',
    sourceLabel: 'Strategy_Report (1).html → Unique System (SX)',
  },
  {
    id: 'NIFTY_INTRADAY',
    badge: 'NF',
    shortName: 'NIFTY Intraday',
    subtitle: 'Every day · 11:30 IST ±0.2% vs 09:15 Open',
    sourceLabel: 'Strategy_Report (1).html → Unique System (NF)',
  },
];

function darkPnlColor(val: number): string {
  if (val > 0) return 'text-emerald-400';
  if (val < 0) return 'text-rose-400';
  return 'text-white';
}

export function StrategyPage() {
  const [selectedId, setSelectedId] = useState<ManagedStrategyId>('SENSEX_SQUEEZE');
  const [data, setData] = useState<StrategySpecResponse | null>(null);
  const [ledger, setLedger] = useState<HistoricalLedgerApi | null>(null);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<LedgerFilter>('ALL');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setFilter('ALL');
    setError(null);

    Promise.all([
      api.get<StrategySpecResponse>(`/strategy?strategyId=${selectedId}`),
      api
        .get<HistoricalLedgerApi>(`/strategy/historical-ledger?strategyId=${selectedId}`)
        .catch(() => null),
    ])
      .then(([specRes, ledgerRes]) => {
        if (!active) return;
        setData(specRes);
        setLedger(ledgerRes);
      })
      .catch((e) => {
        if (!active) return;
        setError(e instanceof Error ? e.message : 'Failed to load strategy');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [selectedId]);

  const filteredTrades = useMemo(() => {
    const list = ledger?.trades ?? [];
    if (filter === 'ALL') return list;
    if (filter === 'WIN') return list.filter((t) => t.pnl > 0);
    if (filter === 'LOSS') return list.filter((t) => t.pnl <= 0);
    if (filter === 'CE' || filter === 'PE') return list.filter((t) => t.t === filter);
    return list.filter((t) => t.why === filter);
  }, [ledger, filter]);

  const activeTabMeta = STRATEGY_TABS.find((t) => t.id === selectedId) ?? STRATEGY_TABS[0];

  return (
    <div className="space-y-6">
      {/* 3 Clickable Strategy Cards */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        {STRATEGY_TABS.map((tab) => {
          const isSelected = tab.id === selectedId;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSelectedId(tab.id)}
              className={`flex items-center justify-between gap-3 rounded-2xl p-4 text-left transition ${
                isSelected
                  ? 'ocean-card ring-2 ring-sky-400/70'
                  : 'border border-slate-200 bg-white text-[#0a1622] shadow-xs hover:border-slate-300 hover:bg-slate-50'
              }`}
            >
              <div className="flex items-center gap-3">
                <div
                  className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-xs font-extrabold ${
                    isSelected
                      ? 'border border-white/20 bg-white/10 text-white'
                      : 'bg-[#091e2a] text-white'
                  }`}
                >
                  {tab.badge}
                </div>
                <div>
                  <div
                    className={`text-sm font-extrabold ${
                      isSelected ? 'text-white' : 'text-[#0a1622]'
                    }`}
                  >
                    {tab.shortName}
                  </div>
                  <div
                    className={`mt-0.5 text-[11px] ${
                      isSelected ? 'text-emerald-400' : 'text-slate-500'
                    }`}
                  >
                    {tab.subtitle}
                  </div>
                </div>
              </div>
              <span
                className={`shrink-0 rounded-md px-2 py-0.5 text-[10px] font-extrabold uppercase ${
                  isSelected ? 'bg-white text-[#091e2a]' : 'bg-slate-100 text-slate-600'
                }`}
              >
                {isSelected ? 'VIEWING' : 'OPEN'}
              </span>
            </button>
          );
        })}
      </div>

      {error && <div className="sky-card p-4 text-sm font-semibold text-red-600">{error}</div>}

      {loading || !data ? (
        <div className="ocean-card p-6 text-sm text-sky-100/80">
          Loading {activeTabMeta.shortName} specification & historical ledger...
        </div>
      ) : (
        <>
          {/* Strategy Hero Specification Card */}
          <div className="ocean-card p-6">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <div className="text-[11px] font-bold tracking-[0.09em] text-sky-200/75 uppercase">
                  STRATEGY SPECIFICATION · VERSION {data.specification.version}
                </div>
                <h1 className="mt-1.5 text-xl font-extrabold tracking-tight text-white">
                  {data.specification.name}
                </h1>
                <p className="mt-1.5 max-w-3xl text-xs leading-relaxed text-sky-100/85">
                  {data.specification.summary}
                </p>
              </div>
              <div className="ocean-inner px-4 py-2.5 text-right">
                <div className="text-[10px] font-bold tracking-wider text-sky-200/65 uppercase">
                  Runtime Status
                </div>
                <div className="mt-0.5 text-xs font-extrabold text-emerald-400">
                  {data.runtimeState.status}
                </div>
              </div>
            </div>

            <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div className="ocean-inner p-3">
                <div className="text-[10px] font-semibold tracking-wider text-sky-200/65 uppercase">
                  Underlying
                </div>
                <div className="mt-1 text-xs font-bold text-white">
                  {data.specification.underlying}
                </div>
              </div>
              <div className="ocean-inner p-3">
                <div className="text-[10px] font-semibold tracking-wider text-sky-200/65 uppercase">
                  Timeframe
                </div>
                <div className="mt-1 text-xs font-bold text-white">
                  {data.specification.timeframe}
                </div>
              </div>
              <div className="ocean-inner p-3">
                <div className="text-[10px] font-semibold tracking-wider text-sky-200/65 uppercase">
                  Scan / Entry Window
                </div>
                <div className="mt-1 text-xs font-bold text-white">
                  {data.specification.timings.entryWindowStartIst} –{' '}
                  {data.specification.timings.entryWindowEndIst}
                </div>
              </div>
              <div className="ocean-inner p-3">
                <div className="text-[10px] font-semibold tracking-wider text-sky-200/65 uppercase">
                  Mandatory Square-Off
                </div>
                <div className="mt-1 text-xs font-bold text-emerald-400">
                  {data.specification.timings.mandatoryExitIst}
                </div>
              </div>
            </div>
          </div>

          {/* Exact Strategy Rules & Risk Parameters */}
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
            <div className="sky-card p-5 lg:col-span-7">
              <h2 className="mb-3 text-sm font-extrabold text-[#0a1622]">Exact Strategy Rules</h2>
              <div className="space-y-2.5">
                {data.specification.rules.map((rule) => (
                  <div key={rule.title} className="sky-card-white-inner p-3.5">
                    <div className="text-xs font-bold text-[#0a1622]">{rule.title}</div>
                    <div className="mt-1 text-xs leading-relaxed text-slate-600">
                      {rule.description}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="sky-card p-5 lg:col-span-5">
              <h2 className="mb-3 text-sm font-extrabold text-[#0a1622]">
                Risk & Execution Parameters
              </h2>
              <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
                <table className="min-w-full divide-y divide-slate-200 text-left text-xs">
                  <thead className="bg-slate-50 text-[11px] font-bold text-slate-600 uppercase">
                    <tr>
                      <th className="px-3.5 py-2.5">Parameter</th>
                      <th className="px-3.5 py-2.5">Rule</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {data.specification.riskParameters.map((rp) => (
                      <tr key={rp.label}>
                        <td className="px-3.5 py-2.5 font-bold text-[#0a1622]">{rp.label}</td>
                        <td className="px-3.5 py-2.5 text-slate-700">{rp.value}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          {/* Historical Reference Report & Complete Every-Trade Ledger */}
          {ledger?.available && ledger.summary && (
            <div className="space-y-5">
              {/* Ocean-Teal Historical KPI Summary */}
              <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
                <div className="ocean-card p-4">
                  <div className="text-[10px] font-bold tracking-wider text-sky-200/70 uppercase">
                    Total Trades
                  </div>
                  <div className="tabular-nums mt-1.5 text-2xl font-extrabold text-white">
                    {ledger.summary.totalTrades}
                  </div>
                  <div className="mt-1 text-[11px] text-sky-200/70">
                    {ledger.summary.directionCounts.CE} CE · {ledger.summary.directionCounts.PE} PE
                  </div>
                </div>

                <div className="ocean-card p-4">
                  <div className="text-[10px] font-bold tracking-wider text-sky-200/70 uppercase">
                    Win Rate
                  </div>
                  <div className="tabular-nums mt-1.5 text-2xl font-extrabold text-emerald-400">
                    {ledger.summary.winRatePercent}%
                  </div>
                  <div className="mt-1 text-[11px] text-sky-200/70">
                    {ledger.summary.winningTrades}W / {ledger.summary.losingTrades}L
                  </div>
                </div>

                <div className="ocean-card p-4">
                  <div className="text-[10px] font-bold tracking-wider text-sky-200/70 uppercase">
                    Net P&L (1 Lot)
                  </div>
                  <div
                    className={`tabular-nums mt-1.5 text-xl font-extrabold ${darkPnlColor(ledger.summary.combinedNetPnl)}`}
                  >
                    {formatInr(ledger.summary.combinedNetPnl)}
                  </div>
                  <div className="mt-1 text-[11px] text-sky-200/70">After slippage & costs</div>
                </div>

                <div className="ocean-card p-4">
                  <div className="text-[10px] font-bold tracking-wider text-sky-200/70 uppercase">
                    Avg Win / Loss
                  </div>
                  <div className="tabular-nums mt-1.5 text-sm font-extrabold text-emerald-400">
                    {formatInr(ledger.summary.avgWin)}
                  </div>
                  <div className="tabular-nums mt-0.5 text-xs font-bold text-rose-400">
                    {formatInr(ledger.summary.avgLoss)}
                  </div>
                </div>

                <div className="ocean-card p-4">
                  <div className="text-[10px] font-bold tracking-wider text-sky-200/70 uppercase">
                    Max Drawdown
                  </div>
                  <div className="tabular-nums mt-1.5 text-xl font-extrabold text-rose-400">
                    {formatInr(-ledger.summary.maxDrawdown)}
                  </div>
                  <div className="mt-1 text-[11px] text-sky-200/70">
                    Best: {formatInr(ledger.summary.bestTrade)}
                  </div>
                </div>

                <div className="ocean-card p-4">
                  <div className="text-[10px] font-bold tracking-wider text-sky-200/70 uppercase">
                    Exit Breakdown
                  </div>
                  <div className="mt-1.5 space-y-0.5 text-[11px] font-semibold text-white">
                    {Object.entries(ledger.summary.exitReasons)
                      .filter(([, cnt]) => cnt > 0)
                      .map(([k, cnt]) => (
                        <div key={k} className="flex justify-between">
                          <span className="text-sky-200/75">{k.toUpperCase()}</span>
                          <span className="tabular-nums">{cnt}</span>
                        </div>
                      ))}
                  </div>
                </div>
              </div>

              {/* Every-Trade Ledger Table */}
              <div className="sky-card p-5 space-y-4">
                <div>
                  <h2 className="text-sm font-extrabold text-[#0a1622]">
                    Every-Trade Historical Ledger — {activeTabMeta.shortName} ({ledger.trades.length}{' '}
                    Trades)
                  </h2>
                  <p className="text-xs text-slate-500">
                    Source: {activeTabMeta.sourceLabel} · Read-only historical backtest reference (1
                    lot). Live execution always uses live Zebu MYNT balance and fills.
                  </p>
                </div>

                {/* Filter Pills */}
                <div className="flex flex-wrap gap-1.5">
                  {(
                    [
                      ['ALL', 'All Trades'],
                      ['WIN', 'Profitable'],
                      ['LOSS', 'Losing'],
                      ['SL', 'Option SL'],
                      ...(selectedId !== 'SENSEX_SQUEEZE'
                        ? ([['BE', 'Breakeven (BE)']] as Array<[LedgerFilter, string]>)
                        : []),
                      ...(selectedId === 'SENSEX_SQUEEZE'
                        ? ([['ISL', 'Back Inside Range (ISL)']] as Array<[LedgerFilter, string]>)
                        : []),
                      ...(selectedId !== 'SENSEX_EXPIRY'
                        ? ([
                            [
                              'TGT',
                              selectedId === 'NIFTY_INTRADAY' ? 'Target (+200%)' : 'Target (+100%)',
                            ],
                          ] as Array<[LedgerFilter, string]>)
                        : []),
                      ['time', '3:15 PM Exit'],
                      ['CE', 'CE'],
                      ['PE', 'PE'],
                    ] as Array<[LedgerFilter, string]>
                  ).map(([key, label]) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setFilter(key)}
                      className={`rounded-lg border px-3 py-1 text-xs font-bold transition ${
                        filter === key
                          ? 'border-[#091e2a] bg-[#091e2a] text-white'
                          : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                  <span className="ml-auto self-center text-xs font-semibold text-slate-500">
                    Showing {filteredTrades.length} of {ledger.trades.length}
                  </span>
                </div>

                <div className="max-h-[480px] overflow-auto rounded-xl border border-slate-200 bg-white">
                  <table className="min-w-full divide-y divide-slate-200 text-left text-xs">
                    <thead className="sticky top-0 bg-slate-50 text-[11px] font-bold text-slate-600 uppercase">
                      <tr>
                        <th className="px-3 py-2.5">Date</th>
                        <th className="px-3 py-2.5">Expiry</th>
                        {selectedId !== 'NIFTY_INTRADAY' && (
                          <th className="px-3 py-2.5">
                            {selectedId === 'SENSEX_EXPIRY' ? 'Prev High / Low' : 'Squeeze Range'}
                          </th>
                        )}
                        <th className="px-3 py-2.5">Sig → Entry</th>
                        <th className="px-3 py-2.5">Spot</th>
                        <th className="px-3 py-2.5">Option</th>
                        <th className="px-3 py-2.5">Buy → Sell</th>
                        <th className="px-3 py-2.5">SL / BE</th>
                        <th className="px-3 py-2.5">Exit</th>
                        <th className="px-3 py-2.5">Max Fav / Adv</th>
                        <th className="px-3 py-2.5 text-right">Net P&L (1 Lot)</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {filteredTrades.map((t, idx) => (
                        <tr
                          key={`${t.date}-${t.sigHm}-${t.K}-${idx}`}
                          className="transition hover:bg-slate-50/80"
                        >
                          <td className="px-3 py-2 font-bold text-[#0a1622]">{t.date}</td>
                          <td className="px-3 py-2 text-slate-500">{t.expiry}</td>
                          {selectedId !== 'NIFTY_INTRADAY' && (
                            <td className="px-3 py-2 text-slate-600">
                              {t.boxLo > 0 || t.boxHi > 0
                                ? `${t.boxFrom ? `${t.boxFrom} ` : ''}[${t.boxLo.toFixed(1)} – ${t.boxHi.toFixed(1)}]`
                                : '—'}
                            </td>
                          )}
                          <td className="px-3 py-2 text-slate-700">
                            {t.sigHm} → {t.entryHm}
                          </td>
                          <td className="px-3 py-2 text-slate-700">{t.spot.toFixed(1)}</td>
                          <td className="px-3 py-2 font-bold text-[#0a1622]">
                            {t.K} {t.t}
                            {t.lot ? (
                              <span className="ml-1 text-[10px] font-normal text-slate-400">
                                (L{t.lot})
                              </span>
                            ) : null}
                          </td>
                          <td className="px-3 py-2 text-slate-800">
                            ₹{t.in.toFixed(2)} → ₹{t.out.toFixed(2)}
                          </td>
                          <td className="px-3 py-2 text-slate-600">
                            ₹{t.slPx.toFixed(2)}
                            {t.beHm && (
                              <span className="ml-1 rounded bg-emerald-50 px-1 py-0.5 text-[10px] font-bold text-emerald-700">
                                BE {t.beHm}
                              </span>
                            )}
                          </td>
                          <td className="px-3 py-2">
                            <span className="font-bold text-[#0a1622]">{t.why.toUpperCase()}</span>{' '}
                            <span className="text-slate-400">({t.exitHm})</span>
                          </td>
                          <td className="px-3 py-2 text-slate-600">
                            +{t.maxUp.toFixed(1)} ({t.maxUpHm || '—'}) / {t.maxDn.toFixed(1)} (
                            {t.maxDnHm || '—'})
                          </td>
                          <td
                            className={`px-3 py-2 text-right font-extrabold ${pnlColorClass(t.pnl)}`}
                          >
                            {formatInr(t.pnl)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
