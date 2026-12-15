import { FormEvent, useEffect, useState } from 'react';
import { api, formatInr } from '../api';
import { BrokerStatusResponse } from '../types';

export function ZebuAccountPage({ onAccountChanged }: { onAccountChanged: () => void }) {
  const [status, setStatus] = useState<BrokerStatusResponse | null>(null);
  const [showModal, setShowModal] = useState(false);

  const [userId, setUserId] = useState('');
  const [password, setPassword] = useState('');
  const [totp, setTotp] = useState('');
  const [vendorCode, setVendorCode] = useState('');
  const [apiSecret, setApiSecret] = useState('');

  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const loadStatus = async () => {
    try {
      const res = await api.get<BrokerStatusResponse>('/broker/status');
      setStatus(res);
      if (res.client_id) setUserId((prev) => prev || res.client_id!);
      if (res.vendor_code) setVendorCode((prev) => prev || res.vendor_code!);
    } catch {
      // Ignore transient load errors
    }
  };

  useEffect(() => {
    void loadStatus();
  }, []);

  const handleConnect = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setMessage(null);
    try {
      await api.post('/broker/connect', {
        client_id: userId.trim(),
        password,
        totp: totp.trim(),
        vendor_code: vendorCode.trim(),
        base_key: apiSecret.trim(),
      });
      setPassword('');
      setTotp('');
      setApiSecret('');
      setShowModal(false);
      await loadStatus();
      onAccountChanged();
      setMessage({
        type: 'ok',
        text: 'Zebu MYNT connected via QuickAuth. Encrypted session active until 06:00 AM IST.',
      });
    } catch (err) {
      setMessage({
        type: 'err',
        text: err instanceof Error ? err.message : 'QuickAuth connection failed.',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleTest = async () => {
    setBusy(true);
    setMessage(null);
    try {
      const res = await api.post<{ available_margin: string }>('/broker/test');
      await loadStatus();
      onAccountChanged();
      setMessage({
        type: 'ok',
        text: `Session verified via /Limits. Live Available Margin: ${formatInr(res.available_margin)}`,
      });
    } catch (err) {
      setMessage({
        type: 'err',
        text: err instanceof Error ? err.message : 'Session test failed.',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleDisconnect = async () => {
    setBusy(true);
    setMessage(null);
    try {
      await api.post('/broker/disconnect');
      await loadStatus();
      onAccountChanged();
      setMessage({ type: 'ok', text: 'Zebu MYNT disconnected and logged out.' });
    } catch (err) {
      setMessage({
        type: 'err',
        text: err instanceof Error ? err.message : 'Disconnect failed.',
      });
    } finally {
      setBusy(false);
    }
  };

  const formatIstExpiry = (iso: string | null | undefined) => {
    if (!iso) return '06:00 AM IST';
    return (
      new Date(iso).toLocaleString('en-IN', {
        timeZone: 'Asia/Kolkata',
        day: '2-digit',
        month: 'short',
        hour: '2-digit',
        minute: '2-digit',
        hour12: true,
      }) + ' IST'
    );
  };

  const isConnected = Boolean(status?.is_connected);
  const wsStreaming = Boolean(status?.ws_connected);

  const renderFormFields = () => (
    <form onSubmit={handleConnect} className="grid grid-cols-1 gap-3 md:grid-cols-2">
      <div>
        <label className="block text-xs font-medium text-neutral-700">
          User ID (Client ID) <span className="text-red-600">*</span>
        </label>
        <input
          type="text"
          required
          value={userId}
          onChange={(e) => setUserId(e.target.value)}
          placeholder="e.g. 47000S24"
          className="mt-1 w-full rounded-md border border-sky-200 bg-white px-3 py-2 text-xs text-black"
        />
      </div>

      <div>
        <label className="block text-xs font-medium text-neutral-700">
          Password <span className="text-red-600">*</span>
        </label>
        <input
          type="password"
          required
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="Zebu MYNT password"
          className="mt-1 w-full rounded-md border border-sky-200 bg-white px-3 py-2 text-xs text-black"
        />
      </div>

      <div>
        <label className="block text-xs font-medium text-neutral-700">
          2FA / TOTP (6-digit code or Base32 secret) <span className="text-red-600">*</span>
        </label>
        <input
          type="password"
          required
          value={totp}
          onChange={(e) => setTotp(e.target.value)}
          placeholder="6-digit OTP or Base32 TOTP secret"
          className="mt-1 w-full rounded-md border border-sky-200 bg-white px-3 py-2 text-xs text-black"
        />
      </div>

      <div>
        <label className="block text-xs font-medium text-neutral-700">
          Vendor Code <span className="text-red-600">*</span>
        </label>
        <input
          type="text"
          required
          value={vendorCode}
          onChange={(e) => setVendorCode(e.target.value)}
          placeholder="e.g. 47000S24_U"
          className="mt-1 w-full rounded-md border border-sky-200 bg-white px-3 py-2 text-xs text-black"
        />
      </div>

      <div className="md:col-span-2">
        <label className="block text-xs font-medium text-neutral-700">
          API Secret <span className="text-red-600">*</span>
        </label>
        <input
          type="password"
          required
          value={apiSecret}
          onChange={(e) => setApiSecret(e.target.value)}
          placeholder={
            status?.masked_base_key
              ? `Saved: ${status.masked_base_key} (re-enter to update)`
              : 'Zebu MYNT API Secret'
          }
          className="mt-1 w-full rounded-md border border-sky-200 bg-white px-3 py-2 text-xs text-black"
        />
      </div>

      <div className="md:col-span-2 mt-2 flex flex-wrap items-center justify-end gap-2 border-t border-sky-200/70 pt-4">
        <button
          type="submit"
          disabled={busy}
          className="rounded-md border border-emerald-700 bg-white px-4 py-2 text-xs font-semibold text-emerald-700 hover:bg-emerald-50 disabled:opacity-50"
        >
          {busy ? 'Connecting...' : 'Connect Zebu MYNT'}
        </button>

        <button
          type="button"
          disabled={busy || !isConnected}
          onClick={() => void handleTest()}
          className="rounded-md border border-sky-300 bg-white px-4 py-2 text-xs font-semibold text-black hover:bg-sky-50 disabled:opacity-50"
        >
          Test
        </button>

        <button
          type="button"
          disabled={busy || !isConnected}
          onClick={() => void handleDisconnect()}
          className="rounded-md border border-red-300 bg-white px-4 py-2 text-xs font-semibold text-red-600 hover:bg-red-50 disabled:opacity-50"
        >
          Disconnect
        </button>
      </div>
    </form>
  );

  return (
    <div className="space-y-5">
      {message && (
        <div
          className={`rounded-lg border px-4 py-2.5 text-xs font-medium ${
            message.type === 'ok'
              ? 'border-emerald-300 bg-emerald-50/70 text-emerald-700'
              : 'border-red-300 bg-red-50/70 text-red-600'
          }`}
        >
          {message.text}
        </div>
      )}

      {/* Server-Backed Connection Status Card */}
      <div className="sky-card p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-base font-semibold text-black">
              Zebu MYNT Connection (QuickAuth + NorenWSTP)
            </h1>
            <p className="text-xs text-neutral-600">
              All credentials and session tokens are Fernet-encrypted server-side in PostgreSQL.
              Zero secrets are stored in browser storage.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowModal(true)}
            className="rounded-md border border-sky-400 bg-white px-3.5 py-1.5 text-xs font-semibold text-black hover:bg-sky-50"
          >
            Open Connect Modal
          </button>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="sky-card-white-inner p-3.5 text-xs">
            <div className="text-neutral-600">Broker Session</div>
            <div
              className={`mt-1 text-sm font-bold ${
                isConnected ? 'text-emerald-700' : 'text-red-600'
              }`}
            >
              {isConnected
                ? `Connected (${status?.user_id_masked || status?.client_id})`
                : 'Disconnected'}
            </div>
          </div>

          <div className="sky-card-white-inner p-3.5 text-xs">
            <div className="text-neutral-600">NorenWSTP</div>
            <div
              className={`mt-1 text-sm font-bold ${
                wsStreaming ? 'text-emerald-700' : 'text-neutral-700'
              }`}
            >
              NorenWSTP: {wsStreaming ? 'STREAMING' : 'IDLE'}
            </div>
          </div>

          <div className="sky-card-white-inner p-3.5 text-xs">
            <div className="text-neutral-600">Expires (06:00 IST)</div>
            <div className="mt-1 text-sm font-semibold text-black">
              {isConnected ? formatIstExpiry(status?.expires_at) : '—'}
            </div>
          </div>
        </div>
      </div>

      {/* Inline QuickAuth Form */}
      <div className="sky-card p-5">
        <h2 className="mb-3 text-sm font-semibold text-black">QuickAuth Credentials</h2>
        {renderFormFields()}
      </div>

      {/* Connect Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 p-4">
          <div className="w-full max-w-xl rounded-xl border border-sky-200 bg-white p-5 shadow-lg">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-sm font-bold text-black">Connect Zebu MYNT (QuickAuth)</h3>
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="rounded border border-sky-200 px-2 py-0.5 text-xs text-neutral-700 hover:bg-sky-50"
              >
                Close
              </button>
            </div>
            {renderFormFields()}
          </div>
        </div>
      )}
    </div>
  );
}
