import { useEffect, useState } from 'react';
import { api, formatInr } from '../api';
import { OrderBookRow } from '../types';

export function OrderBookPage({ refreshSignal }: { refreshSignal: number }) {
  const [orders, setOrders] = useState<OrderBookRow[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .get<{ orders: OrderBookRow[] }>('/orders')
      .then((res) => setOrders(res.orders))
      .finally(() => setLoading(false));
  }, [refreshSignal]);

  return (
    <div className="sky-card p-5">
      <div className="mb-4 flex items-center justify-between">
        <div>
          <h1 className="text-base font-semibold text-black">Order Book</h1>
          <p className="text-xs text-neutral-600">
            Live and historical view of every freeze-sliced order submitted to Zebu MYNT
          </p>
        </div>
        <div className="text-xs font-medium text-neutral-700">{orders.length} slice(s)</div>
      </div>

      {loading ? (
        <div className="text-xs text-neutral-600">Loading order book...</div>
      ) : orders.length === 0 ? (
        <div className="sky-card-white-inner p-4 text-xs text-neutral-600">
          No order slices submitted yet.
        </div>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-sky-200/80 bg-white">
          <table className="min-w-full divide-y divide-sky-100 text-left text-xs">
            <thead className="bg-sky-50/80 text-neutral-700">
              <tr>
                <th className="px-3 py-2.5 font-semibold">Mode</th>
                <th className="px-3 py-2.5 font-semibold">Symbol</th>
                <th className="px-3 py-2.5 font-semibold">Side</th>
                <th className="px-3 py-2.5 font-semibold">Purpose / Type</th>
                <th className="px-3 py-2.5 font-semibold">Filled / Req Qty</th>
                <th className="px-3 py-2.5 font-semibold">Avg Fill / Limit</th>
                <th className="px-3 py-2.5 font-semibold">Status</th>
                <th className="px-3 py-2.5 font-semibold">Broker Order ID</th>
                <th className="px-3 py-2.5 font-semibold">Rejection Reason</th>
                <th className="px-3 py-2.5 font-semibold">Timestamp (IST)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-sky-100">
              {orders.map((o) => (
                <tr key={o.id} className="hover:bg-sky-50/40">
                  <td className="px-3 py-2.5 font-semibold text-black">{o.mode}</td>
                  <td className="px-3 py-2.5 font-semibold text-black">
                    <div className="flex items-center gap-1.5">
                      <span>{o.tradingSymbol}</span>
                      <span className="rounded border border-sky-200 bg-sky-50 px-1.5 py-0.5 text-[10px] font-bold text-sky-900">
                        Acct {o.accountSlot ?? 1}
                      </span>
                    </div>
                    <div className="text-[10px] font-normal text-neutral-500">
                      {o.exchange}
                      {o.brokerClientIdMasked ? ` · ${o.brokerClientIdMasked}` : ''}
                    </div>
                  </td>
                  <td
                    className={`px-3 py-2.5 font-semibold ${
                      o.side === 'BUY' ? 'text-emerald-700' : 'text-red-600'
                    }`}
                  >
                    {o.side}
                  </td>
                  <td className="px-3 py-2.5">
                    <div>{o.purpose}</div>
                    <div className="text-[10px] text-neutral-500">{o.orderType}</div>
                  </td>
                  <td className="px-3 py-2.5">
                    {o.filledQty} / {o.requestedQty}
                  </td>
                  <td className="px-3 py-2.5">
                    {o.avgFillPrice ? formatInr(o.avgFillPrice) : formatInr(o.limitPrice)}
                    {o.triggerPrice && (
                      <div className="text-[10px] text-neutral-500">
                        Trig: {formatInr(o.triggerPrice)}
                      </div>
                    )}
                  </td>
                  <td className="px-3 py-2.5 font-semibold text-black">{o.status}</td>
                  <td className="px-3 py-2.5 font-mono text-[11px] text-neutral-700">
                    {o.brokerOrderId ?? '—'}
                  </td>
                  <td className="px-3 py-2.5 text-red-600">{o.rejectionReason ?? '—'}</td>
                  <td className="px-3 py-2.5 text-neutral-600">
                    {new Date(o.createdAt).toLocaleString('en-IN', {
                      timeZone: 'Asia/Kolkata',
                      hour12: false,
                    })}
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
