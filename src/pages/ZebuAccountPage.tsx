import { FormEvent, useEffect, useState } from 'react';
import { api, formatInr } from '../api';
import { ZebuAccountResponse } from '../types';

export function ZebuAccountPage({ onAccountChanged }: { onAccountChanged: () => void }) {
  const [data, setData] = useState<ZebuAccountResponse | null>(null);
  const [clientId, setClientId] = useState('');
  const [oauthClientId, setOauthClientId] = useState('');
  const [apiSecret, setApiSecret] = useState('');
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const loadAccount = async () => {
    try {
      const res = await api.get<ZebuAccountResponse>('/zebu/account');
      setData(res);
      if (res.account?.clientId) {
        setClientId((prev) => prev || res.account!.clientId);
      }
    } catch {
      // Ignore transient load error
    }
  };

  useEffect(() => {
    void loadAccount();
    const params = new URLSearchParams(window.location.search);
    const oauthCode = params.get('zebu_code') || params.get('code');
    if (oauthCode) {
      setCode(oauthCode);
      setMessage({
        type: 'ok',
        text: 'Authorization Code captured from Zebu MYNT callback. Complete Step 2 to connect.',
      });
    }
  }, []);

  const effectiveOAuthClientId =
    oauthClientId.trim() || (clientId.trim() ? `${clientId.trim().toUpperCase()}_U` : '');

  const handleOpenZebuLogin = () => {
    if (!effectiveOAuthClientId) {
      setMessage({
        type: 'err',
        text: 'Enter your Client ID / User ID first (e.g. 47000S24) to open Zebu MYNT Login.',
      });
      return;
    }
    setMessage(null);
    const loginUrl = `https://go.mynt.in/OAuthlogin/authorize/oauth?client_id=${encodeURIComponent(
      effectiveOAuthClientId
    )}`;
    window.open(loginUrl, '_blank', 'noopener,noreferrer');
  };

  const handleConnect = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setMessage(null);
    try {
      await api.post('/zebu/connect-oauth', {
        clientId: clientId.trim().toUpperCase(),
        oauthClientId: effectiveOAuthClientId,
        apiSecret: apiSecret.trim(),
        code: code.trim(),
      });
      setApiSecret('');
      setCode('');
      await loadAccount();
      onAccountChanged();
      setMessage({
        type: 'ok',
        text: 'Zebu MYNT OAuth 2.0 session connected and encrypted server-side with AES-256-GCM.',
      });
    } catch (err) {
      setMessage({
        type: 'err',
        text: err instanceof Error ? err.message : 'OAuth connection failed.',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleRefreshMargin = async () => {
    setBusy(true);
    setMessage(null);
    try {
      await api.post('/zebu/refresh-margin');
      await loadAccount();
      onAccountChanged();
      setMessage({ type: 'ok', text: 'Live Zebu MYNT margin refreshed.' });
    } catch (err) {
      setMessage({
        type: 'err',
        text: err instanceof Error ? err.message : 'Failed to refresh margin.',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleDisconnect = async () => {
    setBusy(true);
    setMessage(null);
    try {
      await api.post('/zebu/disconnect');
      await loadAccount();
      onAccountChanged();
      setMessage({ type: 'ok', text: 'Zebu MYNT session disconnected.' });
    } catch (err) {
      setMessage({
        type: 'err',
        text: err instanceof Error ? err.message : 'Failed to disconnect.',
      });
    } finally {
      setBusy(false);
    }
  };

  const status = data?.status ?? 'DISCONNECTED';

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

      {/* Account Status & Live Margin */}
      <div className="sky-card p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-base font-semibold text-black">Zebu MYNT Account (go.mynt.in)</h1>
            <p className="text-xs text-neutral-600">
              Secure Zebu MYNT OAuth 2.0 connection using NorenWClientAPI Bearer authentication and
              live WebSocket market feed. Credentials and session tokens are encrypted server-side
              with AES-256-GCM and never stored in the browser.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <span
              className={`rounded-md border px-2.5 py-1 text-xs font-semibold ${
                status === 'CONNECTED'
                  ? 'border-emerald-300 bg-emerald-50 text-emerald-700'
                  : 'border-red-300 bg-red-50 text-red-600'
              }`}
            >
              {status}
            </span>
            {status === 'CONNECTED' && (
              <>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleRefreshMargin()}
                  className="rounded-md border border-sky-300 bg-white px-3 py-1.5 text-xs font-semibold text-black hover:bg-sky-50 disabled:opacity-50"
                >
                  Refresh Margin
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleDisconnect()}
                  className="rounded-md border border-red-300 bg-white px-3 py-1.5 text-xs font-semibold text-red-600 hover:bg-red-50 disabled:opacity-50"
                >
                  Disconnect
                </button>
              </>
            )}
          </div>
        </div>

        {data?.account && (
          <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2">
            <div className="sky-card-white-inner p-4 text-xs">
              <div className="font-semibold text-black">Verified Broker Profile</div>
              <div className="mt-2 space-y-1 text-neutral-700">
                <div>
                  Client ID:{' '}
                  <span className="font-semibold text-black">{data.account.clientId}</span>
                </div>
                <div>
                  Account ID:{' '}
                  <span className="font-semibold text-black">{data.account.accountId}</span>
                </div>
                <div>
                  Enabled Exchanges:{' '}
                  <span className="font-semibold text-black">
                    {data.account.exchanges.join(', ') || '—'}
                  </span>
                </div>
                <div>
                  Product Types:{' '}
                  <span className="font-semibold text-black">
                    {data.account.productTypes.join(', ') || '—'}
                  </span>
                </div>
              </div>
            </div>

            <div className="sky-card-white-inner p-4 text-xs">
              <div className="font-semibold text-black">
                Live Available Margin (Cash + Payin + Collateral − Margin Used)
              </div>
              <div className="mt-2 space-y-1 text-neutral-700">
                <div>Cash: {formatInr(data.account.cash)}</div>
                <div>Payin: {formatInr(data.account.payin)}</div>
                <div>Collateral: {formatInr(data.account.brkcollamt)}</div>
                <div>Margin Used: {formatInr(data.account.marginused)}</div>
                <div className="pt-1 text-sm font-bold text-emerald-700">
                  Available Margin: {formatInr(data.account.availableMargin)}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Two-Step OAuth 2.0 Connection Form */}
      <div className="sky-card p-5">
        <h2 className="text-sm font-semibold text-black">Connect via Zebu MYNT OAuth 2.0</h2>
        <p className="mt-1 text-xs text-neutral-600">
          Enter your Client ID, open Zebu MYNT Login to authorize, and complete the OAuth connection
          with your API Secret Key and Authorization Code.
        </p>

        <form onSubmit={handleConnect} className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2">
          <div>
            <label className="block text-xs font-medium text-neutral-700">
              Client ID / User ID <span className="text-red-600">*</span>
            </label>
            <input
              type="text"
              required
              value={clientId}
              onChange={(e) => setClientId(e.target.value)}
              placeholder="e.g. 47000S24"
              className="mt-1 w-full rounded-md border border-sky-200 bg-white px-3 py-2 text-xs text-black"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-neutral-700">
              OAuth Client ID (Optional — defaults to{' '}
              {clientId.trim() ? `${clientId.trim().toUpperCase()}_U` : '<CLIENT_ID>_U'})
            </label>
            <input
              type="text"
              value={oauthClientId}
              onChange={(e) => setOauthClientId(e.target.value)}
              placeholder={
                clientId.trim() ? `${clientId.trim().toUpperCase()}_U` : 'e.g. 47000S24_U'
              }
              className="mt-1 w-full rounded-md border border-sky-200 bg-white px-3 py-2 text-xs text-black"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-neutral-700">
              API Secret Key <span className="text-red-600">*</span>
            </label>
            <input
              type="password"
              required
              value={apiSecret}
              onChange={(e) => setApiSecret(e.target.value)}
              placeholder="Encrypted server-side with AES-256-GCM"
              className="mt-1 w-full rounded-md border border-sky-200 bg-white px-3 py-2 text-xs text-black"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-neutral-700">
              Authorization Code <span className="text-red-600">*</span>
            </label>
            <input
              type="text"
              required
              value={code}
              onChange={(e) => setCode(e.target.value)}
              placeholder="Auto-filled from callback or paste code here"
              className="mt-1 w-full rounded-md border border-sky-200 bg-white px-3 py-2 text-xs text-black"
            />
          </div>

          <div className="md:col-span-2 mt-1 flex flex-wrap items-center justify-between gap-3 border-t border-sky-200/70 pt-4">
            <button
              type="button"
              onClick={handleOpenZebuLogin}
              className="rounded-md border border-sky-400 bg-white px-4 py-2 text-xs font-semibold text-black hover:bg-sky-50"
            >
              Step 1: Open Zebu MYNT Login
            </button>

            <button
              type="submit"
              disabled={busy}
              className="rounded-md border border-emerald-700 bg-white px-5 py-2 text-xs font-semibold text-emerald-700 hover:bg-emerald-50 disabled:opacity-50"
            >
              {busy ? 'Connecting...' : 'Step 2: Complete OAuth Connection'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
