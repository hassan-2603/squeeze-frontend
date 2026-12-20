import { FormEvent, useState } from 'react';
import { api, formatInr } from '../api';

interface DedicatedBrokerBoxProps {
  strategyId: 'SENSEX_EXPIRY' | 'NIFTY_INTRADAY';
  strategyName: string;
  brokerConnected: boolean;
  brokerUserIdMasked: string | null;
  availableMargin?: string;
  expiresAt?: string | null;
  onChanged: () => void;
}

/**
 * Completely isolated Zebu MYNT QuickAuth account box for SENSEX_EXPIRY and NIFTY_INTRADAY.
 * - Zero "Use Main Website Account" or session-cloning button.
 * - Zero localStorage secrets — strictly server-backed.
 */
export function DedicatedBrokerBox({
  strategyId,
  strategyName,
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

  const handleConnect = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setFeedback(null);
    try {
      await api.post(`/strategies/${strategyId}/account/connect`, {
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
      setFeedback({ type: 'ok', text: `Dedicated Zebu account connected for ${strategyName}.` });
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
      await api.post(`/strategies/${strategyId}/account/disconnect`);
      setFeedback({
        type: 'ok',
        text: `Disconnected ${strategyName} account & paused its automation (open positions untouched).`,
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
      await api.post(`/strategies/${strategyId}/account/test`);
      setFeedback({ type: 'ok', text: 'Dedicated account margin refreshed.' });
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
              Dedicated Zebu MYNT Account — {strategyName}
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
            Strictly isolated QuickAuth session for {strategyName} orders & reconciliation (auto-expires 06:00 AM IST). Never falls back to main website account.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {brokerConnected ? (
            <>
              <div className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs">
                <span className="text-slate-500">Dedicated Margin: </span>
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
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleDisconnect()}
                className="rounded-xl border border-red-600 bg-white px-3 py-1.5 text-xs font-bold text-red-600 hover:bg-red-50 disabled:opacity-50"
              >
                Disconnect
              </button>
            </>
          ) : (
            <button
              type="button"
              disabled={busy}
              onClick={() => setShowForm((v) => !v)}
              className="rounded-xl bg-[#091e2a] px-4 py-2 text-xs font-bold text-white shadow-xs transition hover:bg-[#0e2d3f] disabled:opacity-50"
            >
              {showForm ? 'Close Form' : 'Connect Account'}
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
