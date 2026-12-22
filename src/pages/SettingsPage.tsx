import { useEffect, useState } from 'react';
import { api, formatInr } from '../api';
import {
  AllocationPreviewResponse,
  ManagedStrategyId,
  PerStrategyConfig,
  SettingsResponse,
} from '../types';
import { MultiAccountBrokerPanel } from '../components/DedicatedBrokerBox';

const STRIKE_PATTERN_LABELS: Record<number, string> = {
  1: '1 ATM',
  2: '1 ATM, 1 OTM',
  3: '1 ATM, 1 OTM, 1 ITM',
  5: '1 ATM, 2 OTM, 2 ITM',
  7: '1 ATM, 3 OTM, 3 ITM',
  9: '1 ATM, 4 OTM, 4 ITM',
  11: '1 ATM, 5 OTM, 5 ITM',
};

export function SettingsPage({ onConfigSaved }: { onConfigSaved: () => void }) {
  const [data, setData] = useState<SettingsResponse | null>(null);
  const [form, setForm] = useState<SettingsResponse['config'] | null>(null);
  const [pctInputs, setPctInputs] = useState<Record<ManagedStrategyId, string>>({
    SENSEX_SQUEEZE: '10',
    SENSEX_EXPIRY: '10',
    NIFTY_INTRADAY: '10',
  });
  const [previewStrategy, setPreviewStrategy] = useState<ManagedStrategyId>('SENSEX_SQUEEZE');
  const [previewDir, setPreviewDir] = useState<'CE' | 'PE'>('CE');
  const [preview, setPreview] = useState<AllocationPreviewResponse | null>(null);
  const [previewErr, setPreviewErr] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [verifyingLot, setVerifyingLot] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const loadSettings = async () => {
    const res = await api.get<SettingsResponse>('/settings');
    setData(res);
    setForm(res.config);
    setPctInputs({
      SENSEX_SQUEEZE: String(res.config.capitalPercent ?? 10),
      SENSEX_EXPIRY: String(res.config.strategyConfigs?.SENSEX_EXPIRY?.capitalPercent ?? 10),
      NIFTY_INTRADAY: String(res.config.strategyConfigs?.NIFTY_INTRADAY?.capitalPercent ?? 10),
    });
  };

  useEffect(() => {
    void loadSettings();
  }, []);

  const loadPreview = async (dir: 'CE' | 'PE', sid: ManagedStrategyId = previewStrategy) => {
    setPreviewErr(null);
    try {
      const res = await api.get<AllocationPreviewResponse>(
        `/settings/allocation-preview?direction=${dir}&strategyId=${sid}`
      );
      setPreview(res);
    } catch (err) {
      setPreview(null);
      setPreviewErr(err instanceof Error ? err.message : 'Unable to fetch live preview.');
    }
  };

  const getStratCfg = (sid: 'SENSEX_EXPIRY' | 'NIFTY_INTRADAY'): PerStrategyConfig => {
    return (
      form?.strategyConfigs?.[sid] ?? {
        enabled: false,
        allocationMode: 'FIXED_PREMIUM',
        fixedLots: 1,
        capitalPercent: 10,
        strikeCount: 1,
      }
    );
  };

  const updateStratCfg = (
    sid: 'SENSEX_EXPIRY' | 'NIFTY_INTRADAY',
    patch: Partial<PerStrategyConfig>
  ) => {
    if (!form) return;
    const currentAll = form.strategyConfigs ?? {
      SENSEX_SQUEEZE: {
        enabled: true,
        allocationMode: form.allocationMode,
        fixedLots: form.fixedLots,
        capitalPercent: form.capitalPercent,
        strikeCount: form.multiStrikeEnabled ? form.strikeCount : 1,
      },
      SENSEX_EXPIRY: getStratCfg('SENSEX_EXPIRY'),
      NIFTY_INTRADAY: getStratCfg('NIFTY_INTRADAY'),
    };
    setForm({
      ...form,
      strategyConfigs: {
        ...currentAll,
        [sid]: {
          ...currentAll[sid],
          ...patch,
        },
      },
    });
  };

  const handlePctInputChange = (sid: ManagedStrategyId, raw: string) => {
    // Allow free typing of any decimal percentage (e.g. "", "7", "12.5", "33.33", "100")
    if (raw !== '' && !/^\d{0,3}(\.\d{0,4})?$/.test(raw)) return;
    setPctInputs((prev) => ({ ...prev, [sid]: raw }));
    const parsed = Number(raw);
    if (raw !== '' && Number.isFinite(parsed) && parsed > 0 && parsed <= 100) {
      if (sid === 'SENSEX_SQUEEZE') {
        setForm((prev) => (prev ? { ...prev, capitalPercent: parsed } : prev));
      } else {
        updateStratCfg(sid, { capitalPercent: parsed });
      }
    }
  };

  const handlePctInputBlur = (sid: ManagedStrategyId) => {
    const parsed = Number(pctInputs[sid]);
    const clamped = Number.isFinite(parsed) && parsed > 0 ? Math.min(100, Math.max(0.01, parsed)) : 10;
    setPctInputs((prev) => ({ ...prev, [sid]: String(clamped) }));
    if (sid === 'SENSEX_SQUEEZE') {
      setForm((prev) => (prev ? { ...prev, capitalPercent: clamped } : prev));
    } else {
      updateStratCfg(sid, { capitalPercent: clamped });
    }
  };

  const setPresetPct = (sid: ManagedStrategyId, pct: number) => {
    setPctInputs((prev) => ({ ...prev, [sid]: String(pct) }));
    if (sid === 'SENSEX_SQUEEZE') {
      setForm((prev) => (prev ? { ...prev, capitalPercent: pct } : prev));
    } else {
      updateStratCfg(sid, { capitalPercent: pct });
    }
  };

  const handleSave = async () => {
    if (!form) return;
    setSaving(true);
    setFeedback(null);
    const parsePct = (sid: ManagedStrategyId, fallback: number) => {
      const n = Number(pctInputs[sid]);
      if (!Number.isFinite(n) || n <= 0) return fallback;
      return Math.min(100, Math.max(0.01, n));
    };
    const sqPct = parsePct('SENSEX_SQUEEZE', Number(form.capitalPercent));
    const sxCfg = {
      ...getStratCfg('SENSEX_EXPIRY'),
      capitalPercent: parsePct('SENSEX_EXPIRY', getStratCfg('SENSEX_EXPIRY').capitalPercent),
    };
    const nfCfg = {
      ...getStratCfg('NIFTY_INTRADAY'),
      capitalPercent: parsePct('NIFTY_INTRADAY', getStratCfg('NIFTY_INTRADAY').capitalPercent),
    };
    try {
      await api.put('/settings', {
        allocationMode: form.allocationMode,
        fixedLots: Number(form.fixedLots),
        capitalPercent: sqPct,
        multiStrikeEnabled: form.multiStrikeEnabled,
        strikeCount: Number(form.strikeCount),
        tradingMode: form.tradingMode,
        exchange: form.exchange,
        underlyingSymbol: form.underlyingSymbol,
        confirmedLotSize: Number(form.confirmedLotSize),
        entryBufferPercent: Number(form.entryBufferPercent),
        strategyConfigs: {
          SENSEX_SQUEEZE: {
            enabled: form.strategyConfigs?.SENSEX_SQUEEZE?.enabled ?? true,
            allocationMode: form.allocationMode,
            fixedLots: Number(form.fixedLots),
            capitalPercent: sqPct,
            strikeCount: Number(form.multiStrikeEnabled ? form.strikeCount : 1),
          },
          SENSEX_EXPIRY: sxCfg,
          NIFTY_INTRADAY: nfCfg,
        },
      });
      await loadSettings();
      onConfigSaved();
      setFeedback({ type: 'ok', text: 'All strategy settings persisted to PostgreSQL.' });
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Failed to save settings.',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleVerifyLotSize = async () => {
    setVerifyingLot(true);
    setFeedback(null);
    try {
      const res = await api.post<{ confirmedLotSize: number; sampleSymbol: string; freezeQty: number }>(
        '/settings/verify-lot-size'
      );
      await loadSettings();
      setFeedback({
        type: 'ok',
        text: `Verified live Zebu lot size: ${res.confirmedLotSize} (${res.sampleSymbol}, frzqty=${res.freezeQty}).`,
      });
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Lot size verification failed.',
      });
    } finally {
      setVerifyingLot(false);
    }
  };

  if (!data || !form) {
    return <div className="sky-card p-5 text-xs text-neutral-600">Loading settings...</div>;
  }

  return (
    <div className="space-y-5">
      {feedback && (
        <div
          className={`rounded-lg border px-4 py-2.5 text-xs font-medium ${
            feedback.type === 'ok'
              ? 'border-emerald-300 bg-emerald-50/70 text-emerald-700'
              : 'border-red-300 bg-red-50/70 text-red-600'
          }`}
        >
          {feedback.text}
        </div>
      )}

      {/* SECTION A – Trade Allocation Mode */}
      <div className="sky-card p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-black">Section A — Trade Allocation Mode</h2>
            <p className="text-xs text-neutral-600">
              Live Zebu Available Balance:{' '}
              <span className="font-semibold text-black">
                {formatInr(data.broker.availableMargin)}
              </span>{' '}
              (Zero hardcoded capital)
            </p>
          </div>
          {form.sessionLocked && (
            <span className="rounded-md border border-amber-300 bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-800">
              LOCKED FOR ACTIVE SESSION — Click "Disable New Entries" on Dashboard to unlock
            </span>
          )}
        </div>

        <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2">
          <button
            type="button"
            disabled={form.sessionLocked}
            onClick={() => setForm({ ...form, allocationMode: 'FIXED_LOTS' })}
            className={`rounded-lg border p-4 text-left transition ${
              form.allocationMode === 'FIXED_LOTS'
                ? 'border-sky-500 bg-white ring-1 ring-sky-400'
                : 'border-sky-200/80 bg-white/70 hover:bg-white'
            } disabled:cursor-not-allowed disabled:opacity-60`}
          >
            <div className="text-xs font-bold text-black">FIXED LOTS</div>
            <p className="mt-1 text-xs text-neutral-600">
              Places exact fixed lot count subject to Capital Used % cap. Never silently reduces
              lots if capital is insufficient.
            </p>
            {form.allocationMode === 'FIXED_LOTS' && (
              <div className="mt-3 flex flex-wrap gap-3" onClick={(e) => e.stopPropagation()}>
                <div>
                  <label className="block text-[11px] font-medium text-neutral-700">
                    Fixed Lots Per Strike
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={500}
                    disabled={form.sessionLocked}
                    value={form.fixedLots}
                    onChange={(e) => setForm({ ...form, fixedLots: Number(e.target.value) })}
                    className="mt-1 w-28 rounded-md border border-sky-200 bg-white px-2.5 py-1.5 text-xs text-black"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-neutral-700">
                    Max Capital Cap (%)
                  </label>
                  <input
                    type="text"
                    inputMode="decimal"
                    disabled={form.sessionLocked}
                    value={pctInputs.SENSEX_SQUEEZE}
                    onChange={(e) => handlePctInputChange('SENSEX_SQUEEZE', e.target.value)}
                    onBlur={() => handlePctInputBlur('SENSEX_SQUEEZE')}
                    placeholder="Any % (0.01 - 100)"
                    className="mt-1 w-28 rounded-md border border-sky-200 bg-white px-2.5 py-1.5 text-xs text-black"
                  />
                </div>
              </div>
            )}
          </button>

          <button
            type="button"
            disabled={form.sessionLocked}
            onClick={() => setForm({ ...form, allocationMode: 'FIXED_PREMIUM' })}
            className={`rounded-lg border p-4 text-left transition ${
              form.allocationMode === 'FIXED_PREMIUM'
                ? 'border-sky-500 bg-white ring-1 ring-sky-400'
                : 'border-sky-200/80 bg-white/70 hover:bg-white'
            } disabled:cursor-not-allowed disabled:opacity-60`}
          >
            <div className="text-xs font-bold text-black">FIXED PREMIUM</div>
            <p className="mt-1 text-xs text-neutral-600">
              Strictly uses only the exact % of available fund configured below. Buys maximum
              affordable whole lots — never rounds upward, never exceeds cap.
            </p>
            {form.allocationMode === 'FIXED_PREMIUM' && (
              <div className="mt-3 space-y-2" onClick={(e) => e.stopPropagation()}>
                <div className="flex flex-wrap items-end gap-3">
                  <div>
                    <label className="block text-[11px] font-semibold text-neutral-700">
                      % of Fund to Use (Strict Cap)
                    </label>
                    <div className="mt-1 flex items-center gap-1.5">
                      <input
                        type="text"
                        inputMode="decimal"
                        disabled={form.sessionLocked}
                        value={pctInputs.SENSEX_SQUEEZE}
                        onChange={(e) => handlePctInputChange('SENSEX_SQUEEZE', e.target.value)}
                        onBlur={() => handlePctInputBlur('SENSEX_SQUEEZE')}
                        placeholder="Any %"
                        className="w-28 rounded-md border border-sky-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-black"
                      />
                      <span className="text-xs font-semibold text-neutral-700">%</span>
                    </div>
                  </div>
                  <div className="rounded-md border border-sky-200/80 bg-sky-50/70 px-3 py-1.5 text-xs">
                    <div className="text-[10px] text-neutral-600">Exact Max Premium Budget</div>
                    <div className="font-bold text-black">
                      {formatInr(
                        (Number(data.broker.availableMargin || 0) * Number(form.capitalPercent || 0)) /
                          100
                      )}
                    </div>
                  </div>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {[10, 20, 25, 30, 50, 75, 100].map((pct) => (
                    <button
                      key={pct}
                      type="button"
                      disabled={form.sessionLocked}
                      onClick={() => setPresetPct('SENSEX_SQUEEZE', pct)}
                      className={`rounded border px-2 py-0.5 text-[11px] font-semibold ${
                        Number(form.capitalPercent) === pct
                          ? 'border-sky-600 bg-sky-100 text-black'
                          : 'border-sky-200 bg-white text-neutral-700 hover:bg-sky-50'
                      }`}
                    >
                      {pct}%
                    </button>
                  ))}
                </div>
              </div>
            )}
          </button>
        </div>
      </div>

      {/* SECTION B – Multi-Strike Capital Distribution */}
      <div className="sky-card p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold text-black">
              Section B — Multi-Strike Capital Distribution
            </h2>
            <p className="text-xs text-neutral-600">
              Equal rupee allocation per individual option (AvailableTradeCapital / StrikeCount —
              never equal lots, never redistributes unused residual).
            </p>
          </div>
          <label className="flex items-center gap-2 text-xs font-semibold text-black">
            <input
              type="checkbox"
              checked={form.multiStrikeEnabled}
              onChange={(e) => setForm({ ...form, multiStrikeEnabled: e.target.checked })}
              className="h-4 w-4 rounded border-sky-300"
            />
            Enable Multi-Strike Distribution
          </label>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="sky-card-white-inner p-3.5 text-xs">
            <div className="font-semibold text-black">Equal Per-Strike Budget Summary</div>
            <div className="mt-2 space-y-1 text-neutral-700">
              <div>
                Active Cap (from Section A):{' '}
                <strong className="text-black">{form.capitalPercent}%</strong> (
                {formatInr(
                  (Number(data.broker.availableMargin || 0) * Number(form.capitalPercent || 0)) / 100
                )}
                )
              </div>
              <div>
                Per-Strike Equal Rupee Cap ({form.multiStrikeEnabled ? form.strikeCount : 1}{' '}
                {(form.multiStrikeEnabled ? form.strikeCount : 1) === 1 ? 'strike' : 'strikes'}):{' '}
                <strong className="text-black">
                  {formatInr(
                    ((Number(data.broker.availableMargin || 0) * Number(form.capitalPercent || 0)) /
                      100) /
                      (form.multiStrikeEnabled ? form.strikeCount : 1)
                  )}
                </strong>
              </div>
            </div>
          </div>

          <div className="sky-card-white-inner p-3.5">
            <div className="text-xs font-semibold text-black">Strike Count Selection</div>
            <div className="mt-2 flex flex-wrap gap-2">
              {data.allowedStrikeCounts.map((count) => (
                <button
                  key={count}
                  type="button"
                  disabled={!form.multiStrikeEnabled && count !== 1}
                  onClick={() => setForm({ ...form, strikeCount: count })}
                  className={`rounded-md border px-3 py-1.5 text-xs font-semibold ${
                    form.strikeCount === count
                      ? 'border-sky-600 bg-sky-100 text-black'
                      : 'border-sky-200 bg-white text-neutral-700 hover:bg-sky-50'
                  } disabled:opacity-40`}
                >
                  {count} {count === 1 ? 'Strike' : 'Strikes'}
                </button>
              ))}
            </div>
            <div className="mt-2 text-[11px] text-neutral-600">
              Pattern: {STRIKE_PATTERN_LABELS[form.multiStrikeEnabled ? form.strikeCount : 1]}
            </div>
          </div>
        </div>

        {/* Live Allocation Preview */}
        <div className="mt-4 rounded-lg border border-sky-200/80 bg-white p-4">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="text-xs font-semibold text-black">Live Allocation Preview</div>
              <div className="text-[11px] text-neutral-600">
                Uses real Zebu MYNT balance and live option quotes
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={previewStrategy}
                onChange={(e) => setPreviewStrategy(e.target.value as ManagedStrategyId)}
                className="rounded-md border border-sky-200 bg-white px-2.5 py-1 text-xs text-black"
              >
                <option value="SENSEX_SQUEEZE">SENSEX Squeeze</option>
                <option value="SENSEX_EXPIRY">SENSEX Expiry</option>
                <option value="NIFTY_INTRADAY">NIFTY Intraday</option>
              </select>
              <select
                value={previewDir}
                onChange={(e) => setPreviewDir(e.target.value as 'CE' | 'PE')}
                className="rounded-md border border-sky-200 bg-white px-2.5 py-1 text-xs text-black"
              >
                <option value="CE">Preview CE</option>
                <option value="PE">Preview PE</option>
              </select>
              <button
                type="button"
                onClick={() => void loadPreview(previewDir, previewStrategy)}
                className="rounded-md border border-sky-300 bg-sky-50 px-3 py-1 text-xs font-semibold text-black hover:bg-sky-100"
              >
                Refresh Live Preview
              </button>
            </div>
          </div>

          {previewErr && <div className="text-xs text-neutral-600">{previewErr}</div>}

          {preview && (
            <div className="overflow-x-auto">
              <div className="mb-2 flex flex-wrap gap-4 text-[11px] text-neutral-700">
                <span>Index LTP: {formatInr(preview.indexLtp)}</span>
                <span>ATM Strike: {preview.atmStrike}</span>
                <span>Trade Cap: {formatInr(preview.availableTradeCapital)}</span>
                <span>Per-Strike Cap: {formatInr(preview.perStrikeIntendedCapital)}</span>
                <span>Total Executable: {formatInr(preview.totalExecutableCapital)}</span>
                <span>Unused Residual: {formatInr(preview.totalUnusedResidual)}</span>
              </div>
              <table className="min-w-full divide-y divide-sky-100 text-left text-xs">
                <thead className="bg-sky-50/80 text-neutral-700">
                  <tr>
                    <th className="px-3 py-2 font-semibold">Role</th>
                    <th className="px-3 py-2 font-semibold">Dynamic Contract</th>
                    <th className="px-3 py-2 font-semibold">Live LTP</th>
                    <th className="px-3 py-2 font-semibold">Intended ₹ Capital</th>
                    <th className="px-3 py-2 font-semibold">Whole Lots / Qty</th>
                    <th className="px-3 py-2 font-semibold">Executable ₹</th>
                    <th className="px-3 py-2 font-semibold">Unused Residual</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-sky-100">
                  {preview.legs.map((leg) => (
                    <tr key={leg.role}>
                      <td className="px-3 py-2 font-semibold text-black">{leg.role}</td>
                      <td className="px-3 py-2">{leg.tradingSymbol}</td>
                      <td className="px-3 py-2">{formatInr(leg.ltp)}</td>
                      <td className="px-3 py-2">{formatInr(leg.intendedCapital)}</td>
                      <td className="px-3 py-2">
                        {leg.lots} lot(s) / {leg.quantity}
                      </td>
                      <td className="px-3 py-2">{formatInr(leg.executableCapital)}</td>
                      <td className="px-3 py-2 text-neutral-600">
                        {formatInr(leg.unusedResidual)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* SECTION C – Strategy Configuration */}
      <div className="sky-card p-5">
        <h2 className="text-sm font-semibold text-black">Section C — Strategy Configuration</h2>
        <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-3">
          <div className="sky-card-white-inner p-3.5">
            <label className="block text-xs font-semibold text-black">Trading Mode</label>
            <select
              value={form.tradingMode}
              onChange={(e) =>
                setForm({ ...form, tradingMode: e.target.value as 'LIVE_AUTO' | 'LIVE_MANUAL' })
              }
              className="mt-1.5 w-full rounded-md border border-sky-200 bg-white px-2.5 py-1.5 text-xs text-black"
            >
              <option value="LIVE_AUTO">LIVE AUTO MODE</option>
              <option value="LIVE_MANUAL">LIVE MANUAL MODE</option>
            </select>
          </div>

          <div className="sky-card-white-inner p-3.5">
            <label className="block text-xs font-semibold text-black">
              Exchange & Underlying
            </label>
            <div className="mt-1.5 flex gap-2">
              <select
                value={form.exchange}
                onChange={(e) =>
                  setForm({ ...form, exchange: e.target.value as 'BFO' | 'NFO' | 'MCX' })
                }
                className="rounded-md border border-sky-200 bg-white px-2 py-1.5 text-xs text-black"
              >
                <option value="BFO">BFO</option>
                <option value="NFO">NFO</option>
                <option value="MCX">MCX</option>
              </select>
              <input
                type="text"
                value={form.underlyingSymbol}
                onChange={(e) => setForm({ ...form, underlyingSymbol: e.target.value.toUpperCase() })}
                className="w-full rounded-md border border-sky-200 bg-white px-2.5 py-1.5 text-xs text-black"
              />
            </div>
          </div>

          <div className="sky-card-white-inner p-3.5">
            <label className="block text-xs font-semibold text-black">
              Confirmed Exchange Lot Size
            </label>
            <div className="mt-1.5 flex items-center gap-2">
              <input
                type="number"
                min={1}
                value={form.confirmedLotSize}
                onChange={(e) => setForm({ ...form, confirmedLotSize: Number(e.target.value) })}
                className="w-24 rounded-md border border-sky-200 bg-white px-2.5 py-1.5 text-xs text-black"
              />
              <button
                type="button"
                disabled={verifyingLot}
                onClick={() => void handleVerifyLotSize()}
                className="rounded-md border border-sky-300 bg-sky-50 px-2.5 py-1.5 text-xs font-semibold text-black hover:bg-sky-100 disabled:opacity-50"
              >
                {verifyingLot ? 'Verifying...' : 'Verify with Zebu'}
              </button>
            </div>
            {form.lotSizeVerifiedAt && (
              <div className="mt-1 text-[10px] text-emerald-700">
                Verified against Zebu master on{' '}
                {new Date(form.lotSizeVerifiedAt).toLocaleString('en-IN', {
                  timeZone: 'Asia/Kolkata',
                })}
              </div>
            )}
          </div>
        </div>

        <div className="mt-5 flex justify-end">
          <button
            type="button"
            disabled={saving}
            onClick={() => void handleSave()}
            className="rounded-md border border-sky-700 bg-white px-5 py-2 text-xs font-semibold text-black hover:bg-sky-50 disabled:opacity-50"
          >
            {saving ? 'Saving to PostgreSQL...' : 'Save All Settings'}
          </button>
        </div>
      </div>

      {/* SENSEX Squeeze Parallel Zebu Accounts (Account 1..4) */}
      <MultiAccountBrokerPanel
        strategyId="SENSEX_SQUEEZE"
        strategyName="SENSEX Squeeze"
        accounts={data.multiAccountBrokers?.SENSEX_SQUEEZE ?? []}
        onChanged={() => {
          void loadSettings();
          onConfigSaved();
        }}
      />

      {/* SECTION D & E – Additional Strategies (% of Margin + Strike Count) */}
      {(
        [
          {
            id: 'SENSEX_EXPIRY' as const,
            title: 'Section D — SENSEX Intraday (Expiry Days Only)',
            desc: 'Expiry days only • 09:16–14:00 Prev High/Low breakout • 20% SL • +50% Breakeven • No Target • 15:15 Exit',
          },
          {
            id: 'NIFTY_INTRADAY' as const,
            title: 'Section E — NIFTY Intraday (Every Day)',
            desc: 'Every day • 11:30 IST ±0.2% vs 09:15 Open • 20% SL • +50% Breakeven • +200% Target • 15:15 Exit',
          },
        ] as const
      ).map((item) => {
        const cfg = getStratCfg(item.id);
        const slotList = data.multiAccountBrokers?.[item.id] ?? [];
        const liveAvail = slotList.reduce(
          (sum, a) => sum + (a.broker_connected ? Number(a.available_margin || 0) : 0),
          0
        );
        const exactBudget = (liveAvail * cfg.capitalPercent) / 100;
        return (
          <div key={item.id} className="space-y-3">
            <MultiAccountBrokerPanel
              strategyId={item.id}
              strategyName={item.id === 'SENSEX_EXPIRY' ? 'SENSEX Expiry' : 'NIFTY Intraday'}
              accounts={slotList}
              onChanged={() => {
                void loadSettings();
                onConfigSaved();
              }}
            />

            <div className="sky-card p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-semibold text-black">{item.title}</h2>
                <p className="text-xs text-neutral-600">{item.desc}</p>
              </div>
              <label className="flex cursor-pointer items-center gap-2 text-xs font-semibold text-black">
                <input
                  type="checkbox"
                  checked={cfg.enabled}
                  onChange={(e) => updateStratCfg(item.id, { enabled: e.target.checked })}
                  className="h-4 w-4 rounded border-sky-300"
                />
                <span>{cfg.enabled ? 'ENABLED' : 'DISABLED'}</span>
              </label>
            </div>

            <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-3">
              {/* % of Margin */}
              <div className="sky-card-white-inner p-3.5">
                <label className="block text-xs font-semibold text-black">
                  % of Margin to Use (Any Value, Strict Cap)
                </label>
                <div className="mt-1.5 flex items-center gap-2">
                  <input
                    type="text"
                    inputMode="decimal"
                    value={pctInputs[item.id]}
                    onChange={(e) => handlePctInputChange(item.id, e.target.value)}
                    onBlur={() => handlePctInputBlur(item.id)}
                    placeholder="Any %"
                    className="w-24 rounded-md border border-sky-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-black"
                  />
                  <span className="text-xs text-neutral-600">
                    % = <strong className="text-black">{formatInr(exactBudget.toFixed(2))}</strong>
                  </span>
                </div>
                <div className="mt-2 flex flex-wrap gap-1">
                  {[5, 10, 20, 25, 50, 100].map((pct) => (
                    <button
                      key={pct}
                      type="button"
                      onClick={() => setPresetPct(item.id, pct)}
                      className={`rounded border px-2 py-0.5 text-[11px] font-medium ${
                        cfg.capitalPercent === pct
                          ? 'border-sky-600 bg-sky-50 text-black'
                          : 'border-sky-200 bg-white text-neutral-700 hover:bg-sky-50'
                      }`}
                    >
                      {pct}%
                    </button>
                  ))}
                </div>
              </div>

              {/* Allocation Mode */}
              <div className="sky-card-white-inner p-3.5">
                <label className="block text-xs font-semibold text-black">Allocation Mode</label>
                <select
                  value={cfg.allocationMode}
                  onChange={(e) =>
                    updateStratCfg(item.id, {
                      allocationMode: e.target.value as 'FIXED_PREMIUM' | 'FIXED_LOTS',
                    })
                  }
                  className="mt-1.5 w-full rounded-md border border-sky-200 bg-white px-2.5 py-1.5 text-xs text-black"
                >
                  <option value="FIXED_PREMIUM">FIXED PREMIUM (Auto Max Whole Lots)</option>
                  <option value="FIXED_LOTS">FIXED LOTS (Capped by %)</option>
                </select>
                {cfg.allocationMode === 'FIXED_LOTS' && (
                  <div className="mt-2 flex items-center gap-2">
                    <span className="text-[11px] text-neutral-600">Fixed Lots:</span>
                    <input
                      type="number"
                      min={1}
                      max={500}
                      value={cfg.fixedLots}
                      onChange={(e) =>
                        updateStratCfg(item.id, {
                          fixedLots: Math.max(1, Math.floor(Number(e.target.value) || 1)),
                        })
                      }
                      className="w-20 rounded-md border border-sky-200 bg-white px-2 py-1 text-xs text-black"
                    />
                  </div>
                )}
              </div>

              {/* Strike Count */}
              <div className="sky-card-white-inner p-3.5">
                <label className="block text-xs font-semibold text-black">
                  Number of Strikes ({STRIKE_PATTERN_LABELS[cfg.strikeCount] ?? `${cfg.strikeCount} Strikes`})
                </label>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {data.allowedStrikeCounts.map((cnt) => (
                    <button
                      key={cnt}
                      type="button"
                      onClick={() => updateStratCfg(item.id, { strikeCount: cnt })}
                      className={`rounded-md border px-2.5 py-1 text-xs font-semibold ${
                        cfg.strikeCount === cnt
                          ? 'border-sky-600 bg-sky-50 text-black'
                          : 'border-sky-200 bg-white text-neutral-700 hover:bg-sky-50'
                      }`}
                    >
                      {cnt}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="mt-4 flex justify-end">
              <button
                type="button"
                disabled={saving}
                onClick={() => void handleSave()}
                className="rounded-md border border-sky-700 bg-white px-5 py-2 text-xs font-semibold text-black hover:bg-sky-50 disabled:opacity-50"
              >
                {saving ? 'Saving...' : 'Save All Settings'}
              </button>
            </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
