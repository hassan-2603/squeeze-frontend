import { useCallback, useEffect, useState } from 'react';
import { api } from './api';
import { useLiveSocket, WsEvent } from './hooks/useLiveSocket';
import { CandlePoint, DashboardData, ExecutionLogItem, IstClock, TabId } from './types';
import { DashboardPage } from './pages/DashboardPage';
import { StrategyPage } from './pages/StrategyPage';
import { TradeCalendarPage } from './pages/TradeCalendarPage';
import { TradeHistoryPage } from './pages/TradeHistoryPage';
import { OrderBookPage } from './pages/OrderBookPage';
import { SettingsPage } from './pages/SettingsPage';
import { ZebuAccountPage } from './pages/ZebuAccountPage';

const TABS: Array<{ id: TabId; label: string }> = [
  { id: 'dashboard', label: 'Dashboard' },
  { id: 'strategy', label: 'Strategy' },
  { id: 'calendar', label: 'Trade Calendar' },
  { id: 'history', label: 'Trade History' },
  { id: 'orders', label: 'Order Book' },
  { id: 'settings', label: 'Settings' },
  { id: 'zebu', label: 'Zebu Account' },
];

export function App() {
  const [activeTab, setActiveTab] = useState<TabId>('dashboard');
  const [dashboard, setDashboard] = useState<DashboardData | null>(null);
  const [serverClock, setServerClock] = useState<string>('--:--:-- IST');
  const [ordersRefreshSignal, setOrdersRefreshSignal] = useState(0);

  const fetchDashboard = useCallback(async () => {
    try {
      const data = await api.get<DashboardData>('/dashboard');
      setDashboard(data);
      setServerClock(`${data.clock.timeString} IST`);
    } catch {
      // Handled gracefully if backend is restarting
    }
  }, []);

  useEffect(() => {
    void fetchDashboard();
  }, [fetchDashboard]);

  const handleWsEvent = useCallback(
    (event: WsEvent) => {
      if (event.type === 'CLOCK') {
        const payload = event.payload as { clock: IstClock; marketFeed: 'LIVE' | 'STALE' };
        setServerClock(`${payload.clock.timeString} IST`);
        setDashboard((prev) =>
          prev ? { ...prev, clock: payload.clock, marketFeed: payload.marketFeed } : prev
        );
        return;
      }

      if (event.type === 'TICK') {
        const tick = event.payload as { exchange: string; token: string; ltp: string };
        setDashboard((prev) => {
          if (!prev) return prev;
          let updated = prev;

          if (
            tick.exchange === prev.underlying.exchange &&
            tick.token === prev.underlying.token
          ) {
            updated = {
              ...updated,
              underlying: { ...updated.underlying, ltp: tick.ltp },
              kpis: { ...updated.kpis, indexLtp: tick.ltp },
            };
          }

          if (updated.markets) {
            if (tick.exchange === 'BSE' && tick.token === '1') {
              updated = {
                ...updated,
                markets: {
                  ...updated.markets,
                  sensex: { ...updated.markets.sensex, ltp: tick.ltp },
                },
              };
            } else if (tick.exchange === 'NSE' && tick.token === '26000') {
              updated = {
                ...updated,
                markets: {
                  ...updated.markets,
                  nifty: { ...updated.markets.nifty, ltp: tick.ltp },
                },
              };
            }
          }

          let touchedPos = false;
          const nextPositions = updated.positions.map((pos) => {
            if (pos.exchange === tick.exchange && pos.token === tick.token) {
              touchedPos = true;
              const pnl = (Number(tick.ltp) - Number(pos.avgEntryPrice)) * pos.quantity;
              return {
                ...pos,
                liveLtp: tick.ltp,
                unrealizedPnl: pnl.toFixed(2),
              };
            }
            return pos;
          });

          if (touchedPos) {
            const combined = nextPositions.reduce((s, p) => s + Number(p.unrealizedPnl), 0);
            updated = {
              ...updated,
              positions: nextPositions,
              kpis: {
                ...updated.kpis,
                optionLtp: nextPositions[0]?.liveLtp ?? updated.kpis.optionLtp,
                combinedUnrealizedPnl: combined.toFixed(2),
              },
            };
          }

          if (updated.strategies) {
            updated = {
              ...updated,
              strategies: updated.strategies.map((st) => {
                let nextSt = st;
                if (tick.exchange === st.underlyingExchange && tick.token === st.underlyingToken) {
                  nextSt = { ...nextSt, kpis: { ...nextSt.kpis, indexLtp: tick.ltp } };
                }
                if (touchedPos) {
                  const stPos = nextPositions.filter((p) => (p.strategyId || 'SENSEX_SQUEEZE') === st.id);
                  const stCombined = stPos.reduce((s, p) => s + Number(p.unrealizedPnl), 0);
                  nextSt = {
                    ...nextSt,
                    positions: stPos,
                    kpis: {
                      ...nextSt.kpis,
                      optionLtp: stPos[0]?.liveLtp ?? nextSt.kpis.optionLtp,
                      combinedUnrealizedPnl: stCombined.toFixed(2),
                    },
                  };
                }
                return nextSt;
              }),
            };
          }

          return updated;
        });
        return;
      }

      if (event.type === 'CANDLE_UPDATE' || event.type === 'CANDLE_CLOSE') {
        const bar = event.payload as CandlePoint & { exchange?: string; token?: string };
        setDashboard((prev) => {
          if (!prev) return prev;
          const isSensex = !bar.exchange || (bar.exchange === 'BSE' && bar.token === '1');
          const upsertBar = (list: CandlePoint[]) => {
            const idx = list.findIndex((c) => c.time === bar.time);
            const next = [...list];
            if (idx >= 0) next[idx] = bar;
            else next.push(bar);
            return next;
          };

          return {
            ...prev,
            candles: isSensex ? upsertBar(prev.candles) : prev.candles,
            strategies: prev.strategies?.map((st) => {
              const matches =
                (!bar.exchange && st.underlyingSymbol === 'SENSEX') ||
                (bar.exchange === st.underlyingExchange && bar.token === st.underlyingToken);
              return matches ? { ...st, candles: upsertBar(st.candles) } : st;
            }),
          };
        });
        return;
      }

      if (event.type === 'LOG') {
        const log = event.payload as ExecutionLogItem;
        setDashboard((prev) =>
          prev ? { ...prev, logs: [log, ...prev.logs].slice(0, 80) } : prev
        );
        return;
      }

      if (
        event.type === 'POSITIONS_UPDATE' ||
        event.type === 'ORDERS_UPDATE' ||
        event.type === 'STATUS_UPDATE'
      ) {
        if (event.type === 'ORDERS_UPDATE') {
          setOrdersRefreshSignal((n) => n + 1);
        }
        void fetchDashboard();
      }
    },
    [fetchDashboard]
  );

  const { wsConnected } = useLiveSocket(handleWsEvent);

  // Instant resync whenever WS reconnects or browser tab wakes up, plus 5s HTTP fallback when WS is offline (slow/flaky internet)
  useEffect(() => {
    if (wsConnected) {
      void fetchDashboard();
      return;
    }
    const fallbackTimer = window.setInterval(() => {
      void fetchDashboard();
    }, 5_000);
    return () => window.clearInterval(fallbackTimer);
  }, [wsConnected, fetchDashboard]);

  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState === 'visible') {
        void fetchDashboard();
      }
    };
    const onOnline = () => void fetchDashboard();
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('online', onOnline);
    return () => {
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('online', onOnline);
    };
  }, [fetchDashboard]);

  const modeLabel =
    dashboard?.tradingMode === 'LIVE_MANUAL' ? 'MODE: LIVE MANUAL' : 'MODE: LIVE AUTO';
  const zebuStatus = dashboard?.zebuStatus ?? 'DISCONNECTED';

  return (
    <div className="min-h-screen bg-white text-black">
      {/* Top Navigation Bar */}
      <header className="sticky top-0 z-20 border-b border-sky-200/80 bg-white">
        <div className="mx-auto max-w-7xl px-4 py-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="text-base font-bold tracking-tight text-black">
                ZEBU MYNT OPTIONS ENGINE
              </div>
              <span className="rounded-md border border-sky-200/80 bg-sky-50 px-2.5 py-0.5 text-[11px] font-semibold text-black">
                {modeLabel}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span
                className={`rounded-md border px-2.5 py-1 font-semibold ${
                  zebuStatus === 'CONNECTED'
                    ? 'border-emerald-300 bg-emerald-50 text-emerald-700'
                    : 'border-red-300 bg-red-50 text-red-600'
                }`}
              >
                Zebu: {zebuStatus}
              </span>

              <span
                className={`rounded-md border px-2.5 py-1 font-semibold ${
                  wsConnected
                    ? 'border-emerald-300 bg-emerald-50 text-emerald-700'
                    : 'border-red-300 bg-red-50 text-red-600'
                }`}
              >
                Server WS: {wsConnected ? 'LIVE' : 'OFFLINE'}
              </span>

              <span className="rounded-md border border-sky-200/80 bg-sky-50 px-2.5 py-1 font-mono font-semibold text-black">
                {serverClock}
              </span>
            </div>
          </div>

          {/* Exact 7-Tab Navigation */}
          <nav className="mt-3 flex flex-wrap gap-1.5 border-t border-sky-100 pt-2.5">
            {TABS.map((tab) => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`rounded-md px-3.5 py-1.5 text-xs font-semibold transition ${
                    active
                      ? 'border border-sky-300 bg-sky-50 text-black'
                      : 'border border-transparent bg-white text-neutral-700 hover:border-sky-200 hover:bg-sky-50/50 hover:text-black'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </nav>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto max-w-7xl px-4 py-5">
        {activeTab === 'dashboard' && (
          <DashboardPage data={dashboard} onRefresh={() => void fetchDashboard()} />
        )}
        {activeTab === 'strategy' && <StrategyPage />}
        {activeTab === 'calendar' && <TradeCalendarPage />}
        {activeTab === 'history' && <TradeHistoryPage />}
        {activeTab === 'orders' && <OrderBookPage refreshSignal={ordersRefreshSignal} />}
        {activeTab === 'settings' && <SettingsPage onConfigSaved={() => void fetchDashboard()} />}
        {activeTab === 'zebu' && <ZebuAccountPage onAccountChanged={() => void fetchDashboard()} />}
      </main>
    </div>
  );
}
export default App;
