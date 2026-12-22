import { FormEvent, useState } from 'react';
import { api, formatInr } from '../api';
import { DedicatedBrokerStatus, ManagedStrategyId } from '../types';

interface DedicatedBrokerBoxProps {
  strategyId: ManagedStrategyId;
  strategyName: string;
  accountSlot?: 1 | 2 | 3 | 4;
  isMainAccountSlot?: boolean;
  brokerConnected: boolean;
  brokerUserIdMasked: string | null;
  availableMargin?: string;
  expiresAt?: string | null;
  onChanged: () => void;
}

/**
 * Completely isolated Zebu MYNT QuickAuth account box for any (strategyId, accountSlot 1..4).
 * - Zero "Use Main Website Account" or session-cloning button.
 * - Zero localStorage secrets — strictly server-backed.
 */
export function DedicatedBrokerBox({
  strategyId,
  strategyName,
  accountSlot = 1,
  isMainAccountSlot = false,
  brokerConnected,
  brokerUserIdMasked,
  availableMargin = '0.00',
  expiresAt,
  onChanged,
}: DedicatedBrokerBoxProps) {
  const [showForm, setShowForm] = useState(false);
  const [userId, setUserId] = useState('');
  const [password, setPassword] = useState('');
  const [factor2, setFactor2] = useState('');
  const [totpSecret, setTotpSecret] = useState('');
  const [vendorCode, setVendorCode] = useState('');
  const [apiSecret, setApiSecret] = useState('');
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const basePath = `/strategies/${strategyId}/accounts/${accountSlot}`;

  const handleConnect = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setFeedback(null);
    try {
      await api.post(`${basePath}/connect`, {
        user_id: userId.trim(),
        password,
        factor2: factor2.trim() || undefined,
        totp_secret: totpSecret.trim() || undefined,
        vendor_code: vendorCode.trim(),
        api_secret: apiSecret.trim(),
      });
      setPassword('');
      setFactor2('');
      setTotpSecret('');
      setApiSecret('');
      setShowForm(false);
      setFeedback({
        type: 'ok',
        text: `Zebu Account ${accountSlot} connected for ${strategyName}.`,
      });
      onChanged();
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Dedicated Zebu QuickAuth failed.',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleDisconnect = async () => {
    setBusy(true);
    setFeedback(null);
    try {
      await api.post(`${basePath}/disconnect`);
      setFeedback({
        type: 'ok',
        text: `Disconnected ${strategyName} Account ${accountSlot} (other connected accounts continue running; open positions untouched).`,
      });
      onChanged();
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Disconnect failed.',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleRefreshMargin = async () => {
    setBusy(true);
    setFeedback(null);
    try {
      await api.post(isMainAccountSlot ? '/broker/test' : `${basePath}/test`);
      setFeedback({ type: 'ok', text: `Account ${accountSlot} margin refreshed.` });
      onChanged();
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Margin refresh failed.',
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="sky-card p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h3 className="text-sm font-extrabold text-[#0a1622]">
              Account {accountSlot} — {strategyName}
              {isMainAccountSlot && (
                <span className="ml-2 rounded-md border border-sky-200 bg-sky-50 px-2 py-0.5 text-[10px] font-bold text-sky-800">
                  Primary Website Account
                </span>
              )}
            </h3>
            {brokerConnected ? (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-300 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-bold text-emerald-800">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-600" />
                Connected · {brokerUserIdMasked ?? '—'}
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-red-300 bg-red-50 px-2.5 py-0.5 text-[11px] font-bold text-red-700">
                <span className="h-1.5 w-1.5 rounded-full bg-red-600" />
                Disconnected
              </span>
            )}
          </div>
          <p className="mt-1 text-xs text-slate-500">
            {isMainAccountSlot
              ? 'Primary Zebu MYNT account (managed on the Zebu Account page). Runs in parallel with Accounts 2–4.'
              : `Strictly isolated QuickAuth session for ${strategyName} Account ${accountSlot} (auto-expires 06:00 AM IST, auto-login 08:45 AM IST).`}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {brokerConnected ? (
            <>
              <div className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs">
                <span className="text-slate-500">Account {accountSlot} Margin: </span>
                <span className="tabular-nums font-bold text-[#0a1622]">
                  {formatInr(availableMargin)}
                </span>
                {expiresAt && (
                  <span className="ml-2 text-[10px] text-slate-500">
                    (Exp{' '}
                    {new Date(expiresAt).toLocaleTimeString('en-IN', {
                      timeZone: 'Asia/Kolkata',
                      hour: '2-digit',
                      minute: '2-digit',
                      hour12: true,
                    })}{' '}
                    IST)
                  </span>
                )}
              </div>
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleRefreshMargin()}
                className="rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-bold text-slate-800 hover:bg-slate-50 disabled:opacity-50"
              >
                Refresh Margin
              </button>
              {!isMainAccountSlot && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleDisconnect()}
                  className="rounded-xl border border-red-600 bg-white px-3 py-1.5 text-xs font-bold text-red-600 hover:bg-red-50 disabled:opacity-50"
                >
                  Disconnect
                </button>
              )}
            </>
          ) : isMainAccountSlot ? (
            <span className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-600">
              Connect via Zebu Account tab
            </span>
          ) : (
            <button
              type="button"
              disabled={busy}
              onClick={() => setShowForm((v) => !v)}
              className="rounded-xl bg-[#091e2a] px-4 py-2 text-xs font-bold text-white shadow-xs transition hover:bg-[#0e2d3f] disabled:opacity-50"
            >
              {showForm ? 'Close Form' : `Connect Account ${accountSlot}`}
            </button>
          )}
        </div>
      </div>

      {feedback && (
        <div
          className={`rounded-xl border px-3.5 py-2 text-xs font-semibold ${
            feedback.type === 'ok'
              ? 'border-emerald-300 bg-emerald-50 text-emerald-800'
              : 'border-red-300 bg-red-50 text-red-700'
          }`}
        >
          {feedback.text}
        </div>
      )}

      {!brokerConnected && showForm && (
        <form
          onSubmit={(e) => void handleConnect(e)}
          className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-3"
        >
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <div>
              <label className="block text-[11px] font-bold text-slate-700">
                User ID (Client ID) *
              </label>
              <input
                type="text"
                required
                placeholder="e.g. 47000S34"
                value={userId}
                onChange={(e) => setUserId(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-900"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-700">Password *</label>
              <input
                type="password"
                required
                placeholder="Zebu login password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-900"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-700">
                2FA / TOTP (6-digit code)
              </label>
              <input
                type="text"
                placeholder="6-digit OTP"
                value={factor2}
                onChange={(e) => setFactor2(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-900"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-700">
                TOTP Secret (Optional Base32)
              </label>
              <input
                type="password"
                placeholder="Optional Base32 secret"
                value={totpSecret}
                onChange={(e) => setTotpSecret(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-900"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-700">
                Vendor Code *
              </label>
              <input
                type="text"
                required
                placeholder="e.g. 47000S34_U"
                value={vendorCode}
                onChange={(e) => setVendorCode(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-900"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-700">API Secret *</label>
              <input
                type="password"
                required
                placeholder="Zebu API Secret Key"
                value={apiSecret}
                onChange={(e) => setApiSecret(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-900"
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={busy}
              className="rounded-lg bg-[#091e2a] px-4 py-1.5 text-xs font-bold text-white hover:bg-[#0e2d3f] disabled:opacity-50"
            >
              {busy ? 'Connecting...' : 'Connect Zebu Account'}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}

interface MultiAccountBrokerPanelProps {
  strategyId: ManagedStrategyId;
  strategyName: string;
  accounts: DedicatedBrokerStatus[];
  onChanged: () => void;
}

/**
 * 4-Account Parallel Zebu MYNT Account Selector & Connection Panel.
 * Reuses the exact DedicatedBrokerBox UI for Account 1, Account 2, Account 3, and Account 4
 * without changing the overall layout or design system.
 */
export function MultiAccountBrokerPanel({
  strategyId,
  strategyName,
  accounts,
  onChanged,
}: MultiAccountBrokerPanelProps) {
  const [activeSlot, setActiveSlot] = useState<1 | 2 | 3 | 4>(1);

  const slots: DedicatedBrokerStatus[] = ([1, 2, 3, 4] as const).map((slot) => {
    const found = accounts.find((a) => (a.accountSlot ?? 1) === slot);
    return (
      found ?? {
        strategyId,
        accountSlot: slot,
        broker_name: `zebu_strategy_${strategyId.toLowerCase()}${slot === 1 ? '' : `_${slot}`}`,
        broker_connected: false,
        broker_user_id_masked: null,
        available_margin: '0.00',
        expires_at: null,
      }
    );
  });

  const connectedCount = slots.filter((s) => s.broker_connected).length;
  const totalMargin = slots.reduce(
    (sum, s) => sum + (s.broker_connected ? Number(s.available_margin || 0) : 0),
    0
  );
  const selected = slots.find((s) => (s.accountSlot ?? 1) === activeSlot) ?? slots[0];

  return (
    <div className="space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-sky-200/80 bg-white/90 px-4 py-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-extrabold text-[#0a1622]">
            {strategyName} · Parallel Zebu Accounts ({connectedCount}/4 Connected)
          </span>
          <span className="rounded-md border border-sky-200 bg-sky-50 px-2 py-0.5 text-[11px] font-bold text-[#0a1622]">
            Combined Margin: {formatInr(totalMargin.toFixed(2))}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {slots.map((s) => {
            const slotNum = (s.accountSlot ?? 1) as 1 | 2 | 3 | 4;
            const isActive = activeSlot === slotNum;
            return (
              <button
                key={slotNum}
                type="button"
                onClick={() => setActiveSlot(slotNum)}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-bold transition ${
                  isActive
                    ? 'border-[#091e2a] bg-[#091e2a] text-white'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                }`}
              >
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    s.broker_connected ? 'bg-emerald-400' : 'bg-slate-300'
                  }`}
                />
                <span>Account {slotNum}</span>
                {s.broker_connected && s.broker_user_id_masked && (
                  <span className={`text-[10px] ${isActive ? 'text-sky-200' : 'text-slate-500'}`}>
                    ({s.broker_user_id_masked})
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      <DedicatedBrokerBox
        key={`${strategyId}:${activeSlot}`}
        strategyId={strategyId}
        strategyName={strategyName}
        accountSlot={activeSlot}
        isMainAccountSlot={strategyId === 'SENSEX_SQUEEZE' && activeSlot === 1}
        brokerConnected={Boolean(selected.broker_connected)}
        brokerUserIdMasked={selected.broker_user_id_masked ?? null}
        availableMargin={selected.available_margin ?? '0.00'}
        expiresAt={selected.expires_at ?? null}
        onChanged={onChanged}
      />
    </div>
  );
}
