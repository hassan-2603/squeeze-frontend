import { FormEvent, useEffect, useState } from 'react';
import { api, formatInr } from '../api';
import { ZebuAccountResponse } from '../types';

export function ZebuAccountPage({ onAccountChanged }: { onAccountChanged: () => void }) {
  const [data, setData] = useState<ZebuAccountResponse | null>(null);
  const [clientId, setClientId] = useState('');
  const [appKey, setAppKey] = useState('');
  const [secretKey, setSecretKey] = useState('');
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const loadAccount = async () => {
    const res = await api.get<ZebuAccountResponse>('/zebu/account');
    setData(res);
  };

  useEffect(() => {
    void loadAccount();
    // Auto-capture OAuth ?code= if redirected from Zebu MYNT login
    const params = new URLSearchParams(window.location.search);
    const oauthCode = params.get('code');
    if (oauthCode) {
      setCode(oauthCode);
    }
  }, []);

  const handleConnect = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setMessage(null);
    try {
      await api.post('/zebu/oauth/connect', {
        code: code.trim(),
        appKey: appKey.trim(),
        secretKey: secretKey.trim(),
        clientId: clientId.trim() || undefined,
      });
      setSecretKey('');
      setCode('');
      await loadAccount();
      onAccountChanged();
      setMessage({
        type: 'ok',
        text: 'Zebu MYNT OAuth 2.0 session connected and encrypted server-side (AES-256-GCM).',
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
            <h1 className="text-base font-semibold text-black">Zebu MYNT Account (`go.mynt.in`)</h1>
            <p className="text-xs text-neutral-600">
              OAuth 2.0 (`GenAcsTok` + `NorenWClientAPI` Bearer + `wss://go.mynt.in/NorenWSAPI/`).
              Credentials and tokens are encrypted server-side with AES-256-GCM and never stored in
              the browser.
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
                  className="rounded-md border border-sky-300 bg-white px-3 py-1.5 text-xs font-semibold text-black hover:bg-sky-50"
                >
                  Refresh Margin
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleDisconnect()}
                  className="rounded-md border border-red-300 bg-white px-3 py-1.5 text-xs font-semibold text-red-600 hover:bg-red-50"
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
                  Client ID: <span className="font-semibold text-black">{data.account.clientId}</span>
                </div>
                <div>
                  Account ID: <span className="font-semibold text-black">{data.account.accountId}</span>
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
                Live Available Margin (cash + payin + brkcollamt − marginused)
              </div>
              <div className="mt-2 space-y-1 text-neutral-700">
                <div>Cash: {formatInr(data.account.cash)}</div>
                <div>Payin: {formatInr(data.account.payin)}</div>
                <div>Collateral (brkcollamt): {formatInr(data.account.brkcollamt)}</div>
                <div>Margin Used: {formatInr(data.account.marginused)}</div>
                <div className="pt-1 text-sm font-bold text-emerald-700">
                  Available Margin: {formatInr(data.account.availableMargin)}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* OAuth 2.0 Connection Form */}
      <div className="sky-card p-5">
        <h2 className="text-sm font-semibold text-black">Connect via Zebu MYNT OAuth 2.0</h2>
        <p className="mt-1 text-xs text-neutral-600">
          Paste the authorization code returned by `go.mynt.in` along with your Zebu MYNT App Key
          and Secret Key. The backend exchanges it via `GenAcsTok` and stores the encrypted session
          in PostgreSQL.
        </p>

        <form onSubmit={handleConnect} className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2">
          <div>
            <label className="block text-xs font-medium text-neutral-700">Client ID (Optional)</label>
            <input
              type="text"
              value={clientId}
              onChange={(e) => setClientId(e.target.value)}
              placeholder="e.g. ZB12345"
              className="mt-1 w-full rounded-md border border-sky-200 bg-white px-3 py-2 text-xs text-black"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-neutral-700">OAuth Authorization Code</label>
            <input
              type="text"
              required
              value={code}
              onChange={(e) => setCode(e.target.value)}
              placeholder="Authorization code from go.mynt.in"
              className="mt-1 w-full rounded-md border border-sky-200 bg-white px-3 py-2 text-xs text-black"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-neutral-700">App Key</label>
            <input
              type="text"
              required
              value={appKey}
              onChange={(e) => setAppKey(e.target.value)}
              placeholder="Zebu MYNT App Key"
              className="mt-1 w-full rounded-md border border-sky-200 bg-white px-3 py-2 text-xs text-black"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-neutral-700">API Secret Key</label>
            <input
              type="password"
              required
              value={secretKey}
              onChange={(e) => setSecretKey(e.target.value)}
              placeholder="Encrypted server-side with AES-256-GCM"
              className="mt-1 w-full rounded-md border border-sky-200 bg-white px-3 py-2 text-xs text-black"
            />
          </div>

          <div className="md:col-span-2 flex justify-end">
            <button
              type="submit"
              disabled={busy}
              className="rounded-md border border-sky-700 bg-white px-5 py-2 text-xs font-semibold text-black hover:bg-sky-50 disabled:opacity-50"
            >
              {busy ? 'Authenticating...' : 'Authenticate & Connect Zebu MYNT'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
