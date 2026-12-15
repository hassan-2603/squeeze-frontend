import { useEffect, useState } from 'react';
import { api, formatInr, pnlColorClass } from '../api';
import { TradeHistoryRow } from '../types';

export function TradeHistoryPage() {
  const [trades, setTrades] = useState<TradeHistoryRow[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .get<{ trades: TradeHistoryRow[] }>('/trades')
      .then((res) => setTrades(res.trades))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="sky-card p-5">
      <div className="mb-4 flex items-center justify-between">
        <div>
          <h1 className="text-base font-semibold text-black">Trade History</h1>
          <p className="text-xs text-neutral-600">
            All completed live trades persisted in PostgreSQL with exact charges and net P&L
          </p>
        </div>
        <div className="text-xs font-medium text-neutral-700">{trades.length} trade(s)</div>
      </div>

      {loading ? (
        <div className="text-xs text-neutral-600">Loading trade history...</div>
      ) : trades.length === 0 ? (
        <div className="sky-card-white-inner p-4 text-xs text-neutral-600">
          No completed trades recorded in PostgreSQL yet.
        </div>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-sky-200/80 bg-white">
          <table className="min-w-full divide-y divide-sky-100 text-left text-xs">
            <thead className="bg-sky-50/80 text-neutral-700">
              <tr>
                <th className="px-3 py-2.5 font-semibold">Date</th>
                <th className="px-3 py-2.5 font-semibold">Contract</th>
                <th className="px-3 py-2.5 font-semibold">Direction</th>
                <th className="px-3 py-2.5 font-semibold">Lots / Qty</th>
                <th className="px-3 py-2.5 font-semibold">Entry Fill</th>
                <th className="px-3 py-2.5 font-semibold">Exit Fill</th>
                <th className="px-3 py-2.5 font-semibold">Exit Reason</th>
                <th className="px-3 py-2.5 font-semibold">Gross P&L</th>
                <th className="px-3 py-2.5 font-semibold">Charges</th>
                <th className="px-3 py-2.5 font-semibold">Net P&L</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-sky-100">
              {trades.map((t) => (
                <tr key={t.id} className="hover:bg-sky-50/40">
                  <td className="px-3 py-2.5 text-neutral-700">{t.tradingDate}</td>
                  <td className="px-3 py-2.5 font-semibold text-black">
                    {t.tradingSymbol}
                    <span className="ml-1.5 text-[10px] font-normal text-neutral-500">
                      ({t.strikeRole})
                    </span>
                  </td>
                  <td className="px-3 py-2.5">{t.direction}</td>
                  <td className="px-3 py-2.5">
                    {t.filledLots} lot(s) / {t.quantity}
                  </td>
                  <td className="px-3 py-2.5">{formatInr(t.avgEntryPrice)}</td>
                  <td className="px-3 py-2.5">{formatInr(t.avgExitPrice)}</td>
                  <td className="px-3 py-2.5 text-neutral-700">{t.exitReason}</td>
                  <td className={`px-3 py-2.5 ${pnlColorClass(t.grossPnl)}`}>
                    {formatInr(t.grossPnl)}
                  </td>
                  <td className="px-3 py-2.5 text-neutral-700">{formatInr(t.totalCharges)}</td>
                  <td className={`px-3 py-2.5 font-semibold ${pnlColorClass(t.netPnl)}`}>
                    {formatInr(t.netPnl)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
