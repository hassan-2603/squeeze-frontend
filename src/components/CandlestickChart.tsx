import { useEffect, useRef } from 'react';
import {
  createChart,
  IChartApi,
  IPriceLine,
  ISeriesApi,
  CandlestickData,
  UTCTimestamp,
  SeriesMarker,
  Time,
  LineStyle,
} from 'lightweight-charts';
import { CandlePoint, ChartMarker, DashboardData } from '../types';

interface Props {
  candles: CandlePoint[];
  markers: ChartMarker[];
  symbol: string;
  squeezeRange?: DashboardData['squeezeRange'];
}

const istTimeOnlyFmt = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Asia/Kolkata',
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
});

const istCrosshairFmt = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Asia/Kolkata',
  day: '2-digit',
  month: 'short',
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
});

function formatIstEpoch(time: Time, includeDate: boolean): string {
  if (typeof time === 'number') {
    const dt = new Date(time * 1000);
    return includeDate ? `${istCrosshairFmt.format(dt)} IST` : istTimeOnlyFmt.format(dt);
  }
  return String(time);
}

export function CandlestickChart({ candles, markers, symbol, squeezeRange }: Props) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const chartRef = useRef<IChartApi | null>(null);
  const seriesRef = useRef<ISeriesApi<'Candlestick'> | null>(null);
  const priceLinesRef = useRef<IPriceLine[]>([]);

  useEffect(() => {
    if (!containerRef.current) return;

    const chart = createChart(containerRef.current, {
      layout: {
        background: { color: '#ffffff' },
        textColor: '#111827',
      },
      grid: {
        vertLines: { color: '#e0f2fe' },
        horzLines: { color: '#e0f2fe' },
      },
      crosshair: {
        mode: 1,
      },
      rightPriceScale: {
        borderColor: '#bae6fd',
      },
      localization: {
        timeFormatter: (time: Time) => formatIstEpoch(time, true),
      },
      timeScale: {
        borderColor: '#bae6fd',
        timeVisible: true,
        secondsVisible: false,
        tickMarkFormatter: (time: Time) => formatIstEpoch(time, false),
      },
      height: 360,
    });

    const series = chart.addCandlestickSeries({
      upColor: '#047857',
      downColor: '#dc2626',
      borderUpColor: '#047857',
      borderDownColor: '#dc2626',
      wickUpColor: '#047857',
      wickDownColor: '#dc2626',
    });

    chartRef.current = chart;
    seriesRef.current = series;

    const resizeObserver = new ResizeObserver((entries) => {
      for (const entry of entries) {
        chart.applyOptions({ width: entry.contentRect.width });
      }
    });
    resizeObserver.observe(containerRef.current);

    return () => {
      resizeObserver.disconnect();
      chart.remove();
      chartRef.current = null;
      seriesRef.current = null;
      priceLinesRef.current = [];
    };
  }, []);

  useEffect(() => {
    if (!seriesRef.current) return;
    const formatted: CandlestickData<Time>[] = candles.map((c) => ({
      time: c.time as UTCTimestamp,
      open: c.open,
      high: c.high,
      low: c.low,
      close: c.close,
    }));
    seriesRef.current.setData(formatted);

    const formattedMarkers: SeriesMarker<Time>[] = markers.map((m) => ({
      time: m.time as UTCTimestamp,
      position: m.position,
      color: m.color,
      shape: m.shape,
      text: m.text,
    }));
    seriesRef.current.setMarkers(formattedMarkers);
  }, [candles, markers]);

  // Draw frozen 30-candle Squeeze Range High & Low lines
  useEffect(() => {
    if (!seriesRef.current) return;
    for (const pl of priceLinesRef.current) {
      seriesRef.current.removePriceLine(pl);
    }
    priceLinesRef.current = [];

    if (squeezeRange) {
      const hiLine = seriesRef.current.createPriceLine({
        price: squeezeRange.rangeHigh,
        color: '#047857',
        lineWidth: 2,
        lineStyle: LineStyle.Dashed,
        axisLabelVisible: true,
        title: `Squeeze High (${squeezeRange.rangeStartTime}–${squeezeRange.rangeEndTime})`,
      });
      const loLine = seriesRef.current.createPriceLine({
        price: squeezeRange.rangeLow,
        color: '#dc2626',
        lineWidth: 2,
        lineStyle: LineStyle.Dashed,
        axisLabelVisible: true,
        title: `Squeeze Low (ISL)`,
      });
      priceLinesRef.current.push(hiLine, loLine);
    }
  }, [squeezeRange]);

  const handleFit = () => {
    chartRef.current?.timeScale().fitContent();
  };

  return (
    <div className="sky-card p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-semibold text-black">
            {symbol} — 1-Minute Real-Time Candlestick Chart (IST)
          </h2>
          <p className="text-xs text-neutral-600">
            Zoom, pan, 30-candle squeeze range boundaries, and live signal / entry / ISL / exit markers
          </p>
        </div>
        <button
          type="button"
          onClick={handleFit}
          className="rounded-md border border-sky-200 bg-white px-3 py-1.5 text-xs font-medium text-black hover:bg-sky-50"
        >
          Fit Chart
        </button>
      </div>

      {squeezeRange && (
        <div className="mb-3 flex flex-wrap gap-3 rounded-lg border border-sky-200/80 bg-white px-3 py-2 text-xs text-neutral-700">
          <span>
            Range Window: <strong className="text-black">{squeezeRange.rangeStartTime}–{squeezeRange.rangeEndTime} IST</strong>
          </span>
          <span>
            High: <strong className="text-emerald-700">{squeezeRange.rangeHigh.toFixed(2)}</strong>
          </span>
          <span>
            Low: <strong className="text-red-600">{squeezeRange.rangeLow.toFixed(2)}</strong>
          </span>
          <span>
            Width: <strong className="text-black">{squeezeRange.rangeWidth}</strong> (Threshold &lt; {squeezeRange.squeezeThreshold})
          </span>
          <span>
            Signal: <strong className="text-black">{squeezeRange.signalCandleTime}</strong> → Entry: <strong className="text-black">{squeezeRange.entryTargetTime}</strong>
          </span>
        </div>
      )}

      <div
        ref={containerRef}
        className="w-full overflow-hidden rounded-lg border border-sky-200/80 bg-white"
      />
      {candles.length === 0 && (
        <p className="mt-2 text-xs text-neutral-600">
          Waiting for live 1-minute SENSEX index candles from Zebu MYNT WebSocket feed.
        </p>
      )}
    </div>
  );
}
