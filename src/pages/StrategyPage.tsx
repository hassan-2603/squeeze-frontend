import { useEffect, useMemo, useState } from 'react';
import { api, formatInr, pnlColorClass } from '../api';
import { StrategySpecResponse } from '../types';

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
  why: 'ISL' | 'TGT' | 'time' | 'SL';
  pnl: number;
  maxUp: number;
  maxUpHm: string;
  maxDn: number;
  maxDnHm: string;
  sigHm: string;
  exitHm: string;
  slPx: number;
  prem: number;
  boxLo: number;
  boxHi: number;
  boxFrom: string;
}

interface HistoricalLedgerApi {
  available: boolean;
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

type LedgerFilter = 'ALL' | 'WIN' | 'LOSS' | 'SL' | 'ISL' | 'TGT' | 'time' | 'CE' | 'PE';

export function StrategyPage() {
  const [data, setData] = useState<StrategySpecResponse | null>(null);
  const [ledger, setLedger] = useState<HistoricalLedgerApi | null>(null);
  const [filter, setFilter] = useState<LedgerFilter>('ALL');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api
      .get<StrategySpecResponse>('/strategy')
      .then(setData)
      .catch((e) => setError(e instanceof Error ? e.message : 'Failed to load strategy'));

    api
      .get<HistoricalLedgerApi>('/strategy/historical-ledger')
      .then(setLedger)
      .catch(() => setLedger(null));
  }, []);

  const filteredTrades = useMemo(() => {
    const list = ledger?.trades ?? [];
    if (filter === 'ALL') return list;
    if (filter === 'WIN') return list.filter((t) => t.pnl > 0);
    if (filter === 'LOSS') return list.filter((t) => t.pnl <= 0);
    if (filter === 'CE' || filter === 'PE') return list.filter((t) => t.t === filter);
    return list.filter((t) => t.why === filter);
  }, [ledger, filter]);

  if (error) {
    return <div className="sky-card p-4 text-sm text-red-600">{error}</div>;
  }
  if (!data) {
    return <div className="sky-card p-4 text-sm text-neutral-600">Loading strategy specification...</div>;
  }

  const { specification, runtimeState } = data;

  return (
    <div className="space-y-5">
      <div className="sky-card p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="text-xs font-medium text-neutral-600">
              Read-Only Strategy Specification • Version {specification.version}
            </div>
            <h1 className="mt-1 text-lg font-semibold text-black">{specification.name}</h1>
            <p className="mt-1 max-w-3xl text-sm text-neutral-700">{specification.summary}</p>
          </div>
          <div className="sky-card-white-inner px-3 py-2 text-xs">
            <div className="text-neutral-600">Runtime Status</div>
            <div className="font-semibold text-black">{runtimeState.status}</div>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <InfoBox label="Underlying" value={specification.underlying} />
          <InfoBox label="Timeframe" value={specification.timeframe} />
          <InfoBox
            label="Scan Window (IST)"
            value={`${specification.timings.entryWindowStartIst} – ${specification.timings.entryWindowEndIst}`}
          />
          <InfoBox label="Mandatory Square-Off" value={specification.timings.mandatoryExitIst} />
        </div>
      </div>

      <div className="sky-card p-5">
        <h2 className="mb-3 text-sm font-semibold text-black">Exact Strategy Rules</h2>
        <div className="space-y-3">
          {specification.rules.map((rule) => (
            <div key={rule.title} className="sky-card-white-inner p-3.5">
              <div className="text-xs font-semibold text-black">{rule.title}</div>
              <div className="mt-1 text-xs leading-relaxed text-neutral-700">
                {rule.description}
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="sky-card p-5">
        <h2 className="mb-3 text-sm font-semibold text-black">Risk & Execution Parameters</h2>
        <div className="overflow-x-auto rounded-lg border border-sky-200/80 bg-white">
          <table className="min-w-full divide-y divide-sky-100 text-left text-xs">
            <thead className="bg-sky-50/80 text-neutral-700">
              <tr>
                <th className="px-4 py-2.5 font-semibold">Parameter</th>
                <th className="px-4 py-2.5 font-semibold">Configured Rule</th>
                <th className="px-4 py-2.5 font-semibold">Notes</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-sky-100">
              {specification.riskParameters.map((rp) => (
                <tr key={rp.label}>
                  <td className="px-4 py-2.5 font-semibold text-black">{rp.label}</td>
                  <td className="px-4 py-2.5 text-black">{rp.value}</td>
                  <td className="px-4 py-2.5 text-neutral-600">{rp.notes ?? '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Historical Reference Report & 196-Trade Ledger (Read-Only Reference Fixture) */}
      {ledger?.available && ledger.summary && (
        <div className="sky-card p-5 space-y-4">
          <div>
            <h2 className="text-sm font-semibold text-black">
              Historical Reference Report & Every-Trade Ledger (`PnL_Dashboard_Nov2026.html`)
            </h2>
            <p className="text-xs text-neutral-600">
              Read-only 196-trade historical validation fixture (1 lot = 20 qty reference). Live
              trading always uses live Zebu MYNT balance and fills.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-6">
            <InfoBox label="Total Trades" value={String(ledger.summary.totalTrades)} />
            <InfoBox
              label="Win / Loss"
              value={`${ledger.summary.winningTrades}W / ${ledger.summary.losingTrades}L (${ledger.summary.winRatePercent}%)`}
            />
            <InfoBox
              label="CE / PE Split"
              value={`${ledger.summary.directionCounts.CE} CE / ${ledger.summary.directionCounts.PE} PE`}
            />
            <InfoBox
              label="Exit Distribution"
              value={`ISL ${ledger.summary.exitReasons.ISL ?? 0} · Time ${ledger.summary.exitReasons.time ?? 0} · TGT ${ledger.summary.exitReasons.TGT ?? 0} · SL ${ledger.summary.exitReasons.SL ?? 0}`}
            />
            <InfoBox label="Combined Net P&L (1 Lot)" value={formatInr(ledger.summary.combinedNetPnl)} />
            <InfoBox label="Max Drawdown (1 Lot)" value={formatInr(-ledger.summary.maxDrawdown)} />
          </div>

          {/* Filter Pills */}
          <div className="flex flex-wrap gap-1.5">
            {(
              [
                ['ALL', 'All Trades'],
                ['WIN', 'Profitable'],
                ['LOSS', 'Losing'],
                ['SL', 'Option SL'],
                ['ISL', 'Back Inside Range (ISL)'],
                ['TGT', 'Target (+100%)'],
                ['time', '3:15 PM Exit'],
                ['CE', 'CE'],
                ['PE', 'PE'],
              ] as Array<[LedgerFilter, string]>
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setFilter(key)}
                className={`rounded-md border px-2.5 py-1 text-xs font-semibold ${
                  filter === key
                    ? 'border-sky-600 bg-sky-100 text-black'
                    : 'border-sky-200 bg-white text-neutral-700 hover:bg-sky-50'
                }`}
              >
                {label}
              </button>
            ))}
            <span className="ml-auto self-center text-xs text-neutral-600">
              Showing {filteredTrades.length} of {ledger.trades.length}
            </span>
          </div>

          <div className="max-h-96 overflow-auto rounded-lg border border-sky-200/80 bg-white">
            <table className="min-w-full divide-y divide-sky-100 text-left text-xs">
              <thead className="sticky top-0 bg-sky-50 text-neutral-700">
                <tr>
                  <th className="px-2.5 py-2 font-semibold">Date</th>
                  <th className="px-2.5 py-2 font-semibold">Expiry</th>
                  <th className="px-2.5 py-2 font-semibold">Range</th>
                  <th className="px-2.5 py-2 font-semibold">Sig / Ent</th>
                  <th className="px-2.5 py-2 font-semibold">Spot</th>
                  <th className="px-2.5 py-2 font-semibold">Option</th>
                  <th className="px-2.5 py-2 font-semibold">Buy / Sell</th>
                  <th className="px-2.5 py-2 font-semibold">Exit</th>
                  <th className="px-2.5 py-2 font-semibold">Max Fav / Adv</th>
                  <th className="px-2.5 py-2 font-semibold">Net P&L (1 Lot)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-sky-100">
                {filteredTrades.map((t) => (
                  <tr key={`${t.date}-${t.sigHm}`} className="hover:bg-sky-50/40">
                    <td className="px-2.5 py-1.5 font-medium text-black">{t.date}</td>
                    <td className="px-2.5 py-1.5 text-neutral-600">{t.expiry}</td>
                    <td className="px-2.5 py-1.5 text-neutral-700">
                      {t.boxFrom} [{t.boxLo.toFixed(1)}–{t.boxHi.toFixed(1)}]
                    </td>
                    <td className="px-2.5 py-1.5">
                      {t.sigHm} → {t.entryHm}
                    </td>
                    <td className="px-2.5 py-1.5">{t.spot.toFixed(1)}</td>
                    <td className="px-2.5 py-1.5 font-semibold text-black">
                      {t.K} {t.t}
                    </td>
                    <td className="px-2.5 py-1.5">
                      ₹{t.in.toFixed(2)} → ₹{t.out.toFixed(2)}
                    </td>
                    <td className="px-2.5 py-1.5">
                      <span className="font-semibold text-black">{t.why.toUpperCase()}</span>{' '}
                      <span className="text-neutral-500">({t.exitHm})</span>
                    </td>
                    <td className="px-2.5 py-1.5 text-neutral-700">
                      +{t.maxUp.toFixed(1)} ({t.maxUpHm}) / {t.maxDn.toFixed(1)} ({t.maxDnHm})
                    </td>
                    <td className={`px-2.5 py-1.5 font-semibold ${pnlColorClass(t.pnl)}`}>
                      {formatInr(t.pnl)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

function InfoBox({ label, value }: { label: string; value: string }) {
  return (
    <div className="sky-card-white-inner p-3">
      <div className="text-[11px] text-neutral-600">{label}</div>
      <div className="mt-0.5 text-xs font-semibold text-black">{value}</div>
    </div>
  );
}
