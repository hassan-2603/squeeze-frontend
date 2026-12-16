import { useEffect, useRef, useState } from 'react';

export interface WsEvent {
  type:
    | 'CLOCK'
    | 'TICK'
    | 'CANDLE_UPDATE'
    | 'CANDLE_CLOSE'
    | 'POSITIONS_UPDATE'
    | 'ORDERS_UPDATE'
    | 'LOG'
    | 'STATUS_UPDATE';
  payload: unknown;
}

export function useLiveSocket(onEvent: (event: WsEvent) => void) {
  const [wsConnected, setWsConnected] = useState(false);
  const callbackRef = useRef(onEvent);
  callbackRef.current = onEvent;

  useEffect(() => {
    let ws: WebSocket | null = null;
    let reconnectTimer: number | null = null;
    let unmounted = false;

    const connect = () => {
      if (unmounted) return;
      const rawWs = (import.meta.env.VITE_WS_URL as string | undefined)?.trim().replace(/\/+$/, '');
      let configuredWs = rawWs ? (rawWs.endsWith('/ws') ? rawWs : `${rawWs}/ws`) : '';
      if (!configuredWs) {
        const rawApi = (import.meta.env.VITE_API_BASE_URL as string | undefined)?.trim();
        if (rawApi && /^https?:\/\//i.test(rawApi)) {
          const apiOrigin = new URL(rawApi).origin;
          configuredWs = `${apiOrigin.replace(/^http/i, 'ws')}/ws`;
        }
      }
      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const url = configuredWs || `${protocol}//${window.location.host}/ws`;
      ws = new WebSocket(url);

      ws.onopen = () => {
        if (!unmounted) setWsConnected(true);
      };

      ws.onmessage = (evt) => {
        try {
          const parsed = JSON.parse(evt.data) as WsEvent;
          callbackRef.current(parsed);
        } catch {
          // Ignore malformed WS message
        }
      };

      ws.onclose = () => {
        if (!unmounted) {
          setWsConnected(false);
          reconnectTimer = window.setTimeout(connect, 2000);
        }
      };

      ws.onerror = () => {
        ws?.close();
      };
    };

    connect();

    return () => {
      unmounted = true;
      if (reconnectTimer) window.clearTimeout(reconnectTimer);
      ws?.close();
    };
  }, []);

  return { wsConnected };
}
