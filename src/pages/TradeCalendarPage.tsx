import { useEffect, useState } from 'react';
import { api, formatInr, pnlColorClass } from '../api';
import { CalendarMonthResponse, DailyTradeDetails } from '../types';

const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

export function TradeCalendarPage() {
  const now = new Date();
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [calData, setCalData] = useState<CalendarMonthResponse | null>(null);
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [dailyDetails, setDailyDetails] = useState<DailyTradeDetails | null>(null);
  const [detailError, setDetailError] = useState<string | null>(null);

  useEffect(() => {
    api
      .get<CalendarMonthResponse>(`/calendar?year=${year}&month=${month}`)
      .then(setCalData)
      .catch(() => setCalData(null));
  }, [year, month]);

  const loadDay = async (dateStr: string) => {
    setSelectedDate(dateStr);
    setDetailError(null);
    try {
      const details = await api.get<DailyTradeDetails>(`/calendar/day/${dateStr}`);
      setDailyDetails(details);
    } catch (err) {
      setDailyDetails(null);
      setDetailError(err instanceof Error ? err.message : 'No data for selected date.');
    }
  };

  const prevMonth = () => {
    if (month === 1) {
      setYear((y) => y - 1);
      setMonth(12);
    } else {
      setMonth((m) => m - 1);
    }
  };

  const nextMonth = () => {
    if (month === 12) {
      setYear((y) => y + 1);
      setMonth(1);
    } else {
      setMonth((m) => m + 1);
    }
  };

  const dayMap = new Map((calData?.days ?? []).map((d) => [d.tradingDate, d]));
  const firstWeekday = new Date(year, month - 1, 1).getDay();
  const daysInMonth = new Date(year, month, 0).getDate();

  const cells: Array<{ dateStr: string | null; dayNum: number | null }> = [];
  for (let i = 0; i < firstWeekday; i++) cells.push({ dateStr: null, dayNum: null });
  for (let d = 1; d <= daysInMonth; d++) {
    const mm = String(month).padStart(2, '0');
    const dd = String(d).padStart(2, '0');
    cells.push({ dateStr: `${year}-${mm}-${dd}`, dayNum: d });
  }

  return (
    <div className="space-y-5">
      {/* Combined Net P&L All-Time Summary Bar */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="sky-card p-4">
          <div className="text-xs text-neutral-600">Combined Net P&L (All Dates)</div>
          <div
            className={`mt-1 text-xl font-bold ${pnlColorClass(calData?.summary.combinedNetPnl)}`}
          >
            {formatInr(calData?.summary.combinedNetPnl ?? '0.00')}
          </div>
        </div>
        <div className="sky-card p-4">
          <div className="text-xs text-neutral-600">Total Recorded Days</div>
          <div className="mt-1 text-xl font-bold text-black">
            {calData?.summary.totalDays ?? 0}
          </div>
        </div>
        <div className="sky-card p-4">
          <div className="text-xs text-neutral-600">Profit Days</div>
          <div className="mt-1 text-xl font-bold text-emerald-700">
            {calData?.summary.profitDays ?? 0}
          </div>
        </div>
        <div className="sky-card p-4">
          <div className="text-xs text-neutral-600">Loss Days</div>
          <div className="mt-1 text-xl font-bold text-red-600">
            {calData?.summary.lossDays ?? 0}
          </div>
        </div>
      </div>

      {/* Monthly Calendar */}
      <div className="sky-card p-4">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={prevMonth}
              className="rounded-md border border-sky-200 bg-white px-3 py-1.5 text-xs font-medium text-black hover:bg-sky-50"
            >
              Prev
            </button>
            <h2 className="min-w-40 text-center text-sm font-semibold text-black">
              {MONTH_NAMES[month - 1]} {year}
            </h2>
            <button
              type="button"
              onClick={nextMonth}
              className="rounded-md border border-sky-200 bg-white px-3 py-1.5 text-xs font-medium text-black hover:bg-sky-50"
            >
              Next
            </button>
          </div>

          <div className="flex items-center gap-3 text-xs">
            <label className="flex items-center gap-1.5 text-neutral-700">
              Jump to date:
              <input
                type="date"
                className="rounded-md border border-sky-200 bg-white px-2 py-1 text-xs text-black"
                onChange={(e) => {
                  if (!e.target.value) return;
                  const [y, m] = e.target.value.split('-').map(Number);
                  setYear(y);
                  setMonth(m);
                  void loadDay(e.target.value);
                }}
              />
            </label>
          </div>
        </div>

        <div className="grid grid-cols-7 gap-2 text-center text-xs font-semibold text-neutral-600">
          {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((day) => (
            <div key={day} className="py-1">
              {day}
            </div>
          ))}
        </div>

        <div className="mt-1 grid grid-cols-7 gap-2">
          {cells.map((cell, idx) => {
            if (!cell.dateStr) {
              return <div key={`empty-${idx}`} className="h-20 rounded-lg bg-white/40" />;
            }
            const record = dayMap.get(cell.dateStr);
            const isSelected = selectedDate === cell.dateStr;

            let tileStyle = 'border-sky-200/70 bg-white text-black';
            if (record?.dayStatus === 'PROFIT') {
              tileStyle = 'border-emerald-300 bg-emerald-50/70 text-emerald-800';
            } else if (record?.dayStatus === 'LOSS') {
              tileStyle = 'border-red-300 bg-red-50/70 text-red-700';
            } else if (record?.dayStatus === 'BLOCKED') {
              tileStyle = 'border-amber-300 bg-amber-50/70 text-amber-800';
            }

            return (
              <button
                key={cell.dateStr}
                type="button"
                onClick={() => void loadDay(cell.dateStr!)}
                className={`flex h-20 flex-col justify-between rounded-lg border p-2 text-left transition hover:border-sky-400 ${tileStyle} ${
                  isSelected ? 'ring-2 ring-sky-400' : ''
                }`}
              >
                <div className="flex items-center justify-between text-xs font-semibold">
                  <span>{cell.dayNum}</span>
                  {record && (
                    <span className="text-[10px] font-medium uppercase">{record.dayStatus}</span>
                  )}
                </div>
                {record ? (
                  <div>
                    <div className={`text-xs font-bold ${pnlColorClass(record.netPnl)}`}>
                      {formatInr(record.netPnl)}
                    </div>
                    <div className="text-[10px] text-neutral-600">
                      {record.tradeCount} trade(s)
                    </div>
                  </div>
                ) : (
                  <div className="text-[10px] text-neutral-400">No trade</div>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Daily Trade Details */}
      {selectedDate && (
        <div className="sky-card p-5">
          <h3 className="text-sm font-semibold text-black">
            Daily Trade Details — {selectedDate}
          </h3>

          {detailError && <p className="mt-2 text-xs text-neutral-600">{detailError}</p>}

          {dailyDetails && (
            <div className="mt-4 space-y-4">
              <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
                <div className="sky-card-white-inner p-3.5 text-xs">
                  <div className="font-semibold text-black">Account Snapshot</div>
                  <div className="mt-2 space-y-1 text-neutral-700">
                    <div>Starting Capital: {formatInr(dailyDetails.accountSnapshot.startingCapital)}</div>
                    <div>Allocation Mode: {dailyDetails.accountSnapshot.allocationMode}</div>
                    <div>Allocated Capital: {formatInr(dailyDetails.accountSnapshot.allocatedCapital)}</div>
                    <div>Used Capital: {formatInr(dailyDetails.accountSnapshot.usedCapital)}</div>
                  </div>
                </div>

                <div className="sky-card-white-inner p-3.5 text-xs">
                  <div className="font-semibold text-black">Strategy & Signal Details</div>
                  <div className="mt-2 space-y-1 text-neutral-700">
                    <div>Opening Reference: {formatInr(dailyDetails.strategyAndSignal.openingReference)}</div>
                    <div>Status: {dailyDetails.strategyAndSignal.strategyStatus}</div>
                    <div>Signal: {dailyDetails.strategyAndSignal.signalSummary ?? '—'}</div>
                  </div>
                </div>

                <div className="sky-card-white-inner p-3.5 text-xs">
                  <div className="font-semibold text-black">Financial Results</div>
                  <div className="mt-2 space-y-1 text-neutral-700">
                    <div>Gross P&L: {formatInr(dailyDetails.financialResults.grossPnl)}</div>
                    <div>
                      Charges (Brok/Exch/Tax): {formatInr(dailyDetails.financialResults.brokerage)} /{' '}
                      {formatInr(dailyDetails.financialResults.exchangeCharges)} /{' '}
                      {formatInr(dailyDetails.financialResults.taxes)}
                    </div>
                    <div className={`font-bold ${pnlColorClass(dailyDetails.financialResults.netPnl)}`}>
                      Net P&L: {formatInr(dailyDetails.financialResults.netPnl)} ({dailyDetails.financialResults.roiPercent}% ROI)
                    </div>
                  </div>
                </div>
              </div>

              {dailyDetails.trades.length > 0 && (
                <div className="overflow-x-auto rounded-lg border border-sky-200/80 bg-white">
                  <table className="min-w-full divide-y divide-sky-100 text-left text-xs">
                    <thead className="bg-sky-50/80 text-neutral-700">
                      <tr>
                        <th className="px-3 py-2 font-semibold">Contract</th>
                        <th className="px-3 py-2 font-semibold">Order IDs</th>
                        <th className="px-3 py-2 font-semibold">Lots (Filled/Req)</th>
                        <th className="px-3 py-2 font-semibold">Entry / Exit</th>
                        <th className="px-3 py-2 font-semibold">Initial / BE / Final SL</th>
                        <th className="px-3 py-2 font-semibold">Exit Reason</th>
                        <th className="px-3 py-2 font-semibold">Charges</th>
                        <th className="px-3 py-2 font-semibold">Net P&L</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-sky-100">
                      {dailyDetails.trades.map((tr) => (
                        <tr key={tr.id}>
                          <td className="px-3 py-2 font-semibold text-black">
                            {tr.tradingSymbol}
                            <div className="text-[10px] font-normal text-neutral-600">{tr.strikeRole}</div>
                          </td>
                          <td className="px-3 py-2 font-mono text-[11px] text-neutral-700">
                            In: {tr.entryOrderIds.join(', ') || '—'}
                            <br />
                            Out: {tr.exitOrderIds.join(', ') || '—'}
                          </td>
                          <td className="px-3 py-2">
                            {tr.filledLots}/{tr.requestedLots} ({tr.quantity} qty)
                          </td>
                          <td className="px-3 py-2">
                            {formatInr(tr.avgEntryPrice)} → {formatInr(tr.avgExitPrice)}
                          </td>
                          <td className="px-3 py-2">
                            {formatInr(tr.initialSl)} / {formatInr(tr.breakevenPrice)} /{' '}
                            {formatInr(tr.finalSl)}
                          </td>
                          <td className="px-3 py-2">{tr.exitReason}</td>
                          <td className="px-3 py-2">{formatInr(tr.totalCharges)}</td>
                          <td className={`px-3 py-2 font-semibold ${pnlColorClass(tr.netPnl)}`}>
                            {formatInr(tr.netPnl)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
