import { useEffect, useMemo, useRef, useState } from 'react';
import { THEME } from '../lib/theme';
import {
  CandlestickSeries,
  ColorType,
  CrosshairMode,
  LineSeries,
  LineStyle,
  createChart,
  createSeriesMarkers,
  type IChartApi,
  type IPriceLine,
  type ISeriesApi,
  type ISeriesMarkersPluginApi,
  type MouseEventParams,
  type SeriesMarker,
  type Time,
  type UTCTimestamp,
} from 'lightweight-charts';
import { Empty } from './ui/Empty';
import {
  getCandles,
  getZones,
  type CandleSeries,
  type ChartTimeframe,
  type ChartZone,
  type ZoneMapResponse,
} from '../lib/api';
import { dateTime, price, tzLabel } from '../lib/format';
import { EMA_COLORS, EMA_PERIODS, ema, rsiSeries } from '../lib/indicators';
import { usePrefs } from '../lib/prefs';
import type { PairCode } from '../lib/types';
import { cx } from './ui/tw';
import { toggleBtn } from './ui/page';

const indItem =
  'inline-flex items-baseline gap-[5px] whitespace-nowrap font-mono text-[11px] text-ink-3 [&>b]:font-semibold [&>b]:text-ink [&>em]:not-italic [&>em]:text-ink-3 [&>i]:inline-block [&>i]:h-0.5 [&>i]:w-3';
const indSep = 'h-3 w-px bg-line-strong';

export type LevelTone = 'up' | 'down' | 'ink' | 'muted';

export interface ChartLevel {
  price: number;
  /** Short axis label, e.g. "Target" or "R1". */
  label: string;
  tone: LevelTone;
  style?: 'solid' | 'dashed' | 'dotted';
  /** Legend entry; lines sharing one (e.g. every resistance) are listed once. */
  legend?: string;
}

export interface ChartEvent {
  at: string;
  label: string;
  tone?: LevelTone;
  /** Default: an arrow above the bar. */
  position?: 'aboveBar' | 'belowBar' | 'inBar';
  shape?: 'arrowDown' | 'arrowUp' | 'circle' | 'square';
}

const ZONE_COLORS = {
  support: 'rgba(59, 46, 133, 0.5)',
  resistance: 'rgba(176, 20, 90, 0.6)',
  context: 'rgba(133, 125, 160, 0.5)',
} as const;

const KIND_SHORT: Record<string, string> = {
  PREV_DAY_HIGH: 'PDH',
  PREV_DAY_LOW: 'PDL',
  PREV_WEEK_HIGH: 'PWH',
  PREV_WEEK_LOW: 'PWL',
  ASIA_HIGH: 'Asia H',
  ASIA_LOW: 'Asia L',
  PIVOT_HIGH: 'S/R',
  PIVOT_LOW: 'S/R',
  DEMAND: 'Demand',
  SUPPLY: 'Supply',
  BULLISH_OB: 'OB',
  BEARISH_OB: 'OB',
};
const TF_SHORT: Record<string, string> = {
  WEEKLY: 'W',
  DAILY: 'D',
  H4: 'H4',
  H1: 'H1',
  SESSION: '',
};

/** "D S/R·PDL" — the strongest timeframe, then up to two kinds. */
function zoneTitle(z: ChartZone) {
  const tf = ['WEEKLY', 'DAILY', 'H4', 'H1', 'SESSION'].find((t) => z.timeframes.includes(t));
  const kinds = [...new Set(z.kinds.map((k) => KIND_SHORT[k] ?? k))].slice(0, 2);
  return `${tf ? TF_SHORT[tf] : ''} ${kinds.join('·')}`.trim();
}

const COLORS: Record<LevelTone, string> = {
  up: THEME.up,
  down: THEME.down,
  ink: THEME.ink,
  muted: THEME.muted,
};

const LINE_STYLE = {
  solid: LineStyle.Solid,
  dashed: LineStyle.Dashed,
  dotted: LineStyle.Dotted,
} as const;

const RSI_PANE_HEIGHT = 92;
const INDICATOR_PREF_KEY = 'fxsignal_chart_indicators';

function readIndicatorPref(): { ema: boolean; rsi: boolean; zones: boolean } {
  try {
    const raw = localStorage.getItem(INDICATOR_PREF_KEY);
    if (raw) return { ema: true, rsi: true, zones: false, ...JSON.parse(raw) };
  } catch {
    // Defaults below.
  }
  return { ema: true, rsi: true, zones: false };
}

const TF_LABEL: Record<ChartTimeframe, string> = {
  M15: '15m',
  H1: '1h',
  H4: '4h',
  DAILY: '1D',
  WEEKLY: '1W',
  MONTHLY: '1M',
};

/** The chart lib renders timestamps as UTC; shift them to show local time. */
function shift(seconds: number, local: boolean) {
  if (!local) return seconds;
  return seconds - new Date(seconds * 1000).getTimezoneOffset() * 60;
}

/**
 * Candlestick chart with the prediction drawn on it: entry, invalidation and
 * target (or the week's levels and scenario targets) as labelled price lines,
 * and markers where the signal was published and expired. Candles come from
 * the engine's own cache, so opening a chart never spends provider credits.
 */
export function PriceChart({
  pair,
  timeframes,
  defaultTimeframe,
  levels,
  events = [],
  focusFrom,
  height = 340,
}: {
  pair: PairCode;
  timeframes: ChartTimeframe[];
  defaultTimeframe: ChartTimeframe;
  levels: ChartLevel[];
  events?: ChartEvent[];
  /** Keep this instant in view (e.g. when the signal was published). */
  focusFrom?: string;
  height?: number;
}) {
  const { timeZone } = usePrefs();
  const local = timeZone === 'local';
  const [timeframe, setTimeframe] = useState(defaultTimeframe);
  const [series, setSeries] = useState<CandleSeries | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [show, setShow] = useState(readIndicatorPref);
  const [hoverIndex, setHoverIndex] = useState<number | null>(null);

  const toggle = (key: 'ema' | 'rsi' | 'zones') =>
    setShow((current) => {
      const next = { ...current, [key]: !current[key] };
      try {
        localStorage.setItem(INDICATOR_PREF_KEY, JSON.stringify(next));
      } catch {
        // Applies to this page view only.
      }
      return next;
    });

  const host = useRef<HTMLDivElement>(null);
  const chartRef = useRef<IChartApi | null>(null);
  const candlesRef = useRef<ISeriesApi<'Candlestick'> | null>(null);
  const markersRef = useRef<ISeriesMarkersPluginApi<Time> | null>(null);
  const linesRef = useRef<IPriceLine[]>([]);
  const zoneLinesRef = useRef<IPriceLine[]>([]);
  const [zoneMap, setZoneMap] = useState<ZoneMapResponse | null>(null);
  const emaRefs = useRef(new Map<number, ISeriesApi<'Line'>>());
  const rsiRef = useRef<ISeriesApi<'Line'> | null>(null);
  const timeIndex = useRef(new Map<number, number>());

  // Same formulas as the engine (lib/indicators mirrors technical.ts).
  const indicators = useMemo(() => {
    const closes = series?.candles.map((c) => c.close) ?? [];
    return {
      ema: EMA_PERIODS.map((period) => ({
        period,
        values: ema(closes, period),
      })),
      rsi: rsiSeries(closes, 14),
    };
  }, [series]);

  useEffect(() => {
    let cancelled = false;
    setError(null);
    getCandles(pair, timeframe)
      .then((next) => !cancelled && setSeries(next))
      .catch(
        (err) =>
          !cancelled &&
          setError(
            err instanceof Error ? err.message : 'Chart data is unavailable.'
          )
      );
    return () => {
      cancelled = true;
    };
  }, [pair, timeframe]);

  const hasData = (series?.candles.length ?? 0) > 0;

  // The engine's zone map, fetched only when the overlay is switched on.
  useEffect(() => {
    if (!show.zones) return;
    let cancelled = false;
    getZones(pair)
      .then((next) => !cancelled && setZoneMap(next))
      .catch(() => !cancelled && setZoneMap(null));
    return () => {
      cancelled = true;
    };
  }, [pair, show.zones]);

  // Zones as dotted price lines: the edge facing price is labelled. Only
  // zones inside the loaded candles' range are drawn, to keep it readable.
  useEffect(() => {
    const candles = candlesRef.current;
    if (!candles) return;
    for (const line of zoneLinesRef.current) candles.removePriceLine(line);
    zoneLinesRef.current = [];
    if (!show.zones || !zoneMap || !series || series.candles.length === 0) return;
    const recent = series.candles.slice(-150);
    const lo = Math.min(...recent.map((c) => c.low));
    const hi = Math.max(...recent.map((c) => c.high));
    const line = (price: number, color: string, title: string) =>
      candles.createPriceLine({
        price,
        color,
        lineWidth: 1,
        lineStyle: LineStyle.Dotted,
        axisLabelVisible: title !== '',
        title,
      });
    for (const z of zoneMap.zones) {
      if (z.high < lo || z.low > hi) continue;
      if (!z.higherTimeframe && !z.kinds.some((k) => k.endsWith('_OB'))) continue;
      const color = ZONE_COLORS[z.role];
      const title = zoneTitle(z);
      const near = z.role === 'support' ? z.high : z.low;
      const far = z.role === 'support' ? z.low : z.high;
      zoneLinesRef.current.push(line(near, color, title), line(far, color, ''));
    }
    if (zoneMap.monthly) {
      for (const [price, title] of [
        [zoneMap.monthly.high, 'PMH'],
        [zoneMap.monthly.low, 'PML'],
      ] as const)
        if (price >= lo && price <= hi)
          zoneLinesRef.current.push(line(price, ZONE_COLORS.context, title));
    }
  }, [show.zones, zoneMap, series, hasData]);

  // Create the chart once there is something to draw.
  useEffect(() => {
    if (!hasData || !host.current || chartRef.current) return;
    const decimals = pair === 'EUR/USD' ? 5 : 3;
    const chart = createChart(host.current, {
      autoSize: true,
      layout: {
        background: { type: ColorType.Solid, color: 'transparent' },
        textColor: THEME.ink60,
        fontFamily: "'Geist Mono', ui-monospace, monospace",
        fontSize: 15,
        panes: {
          separatorColor: THEME.border,
          separatorHoverColor: THEME.crosshair,
        },
      },
      grid: {
        vertLines: { color: THEME.grid },
        horzLines: { color: THEME.grid },
      },
      rightPriceScale: { borderColor: THEME.border },
      timeScale: {
        borderColor: THEME.border,
        timeVisible: true,
        secondsVisible: false,
        rightOffset: 6,
      },
      crosshair: {
        mode: CrosshairMode.Normal,
        vertLine: {
          color: THEME.crosshair,
          labelBackgroundColor: THEME.plum,
        },
        horzLine: {
          color: THEME.crosshair,
          labelBackgroundColor: THEME.plum,
        },
      },
    });
    const candles = chart.addSeries(CandlestickSeries, {
      upColor: COLORS.up,
      downColor: COLORS.down,
      wickUpColor: COLORS.up,
      wickDownColor: COLORS.down,
      borderVisible: false,
      priceLineVisible: false,
      priceFormat: {
        type: 'price',
        precision: decimals,
        minMove: 10 ** -decimals,
      },
    });
    chartRef.current = chart;
    candlesRef.current = candles;
    markersRef.current = createSeriesMarkers(candles, []);
    const onMove = (param: MouseEventParams<Time>) => {
      const index =
        param.time === undefined
          ? undefined
          : timeIndex.current.get(param.time as number);
      setHoverIndex(index ?? null);
    };
    chart.subscribeCrosshairMove(onMove);
    return () => {
      chart.unsubscribeCrosshairMove(onMove);
      emaRefs.current.clear();
      rsiRef.current = null;
      chart.remove();
      chartRef.current = null;
      candlesRef.current = null;
      markersRef.current = null;
      linesRef.current = [];
      zoneLinesRef.current = [];
    };
  }, [hasData, pair]);

  const levelKey = useMemo(() => JSON.stringify(levels), [levels]);
  const eventKey = useMemo(() => JSON.stringify(events), [events]);

  // Draw candles, levels and markers.
  useEffect(() => {
    const chart = chartRef.current;
    const candles = candlesRef.current;
    if (!chart || !candles || !series || series.candles.length === 0) return;

    const data = series.candles.map((c) => ({
      ...c,
      time: shift(c.time, local) as UTCTimestamp,
    }));
    candles.setData(data);
    timeIndex.current = new Map(data.map((c, i) => [c.time as number, i]));

    // Keep every level on screen, not just the candles.
    const prices = levels.map((l) => l.price);
    candles.applyOptions({
      autoscaleInfoProvider: (
        original: () => {
          priceRange: { minValue: number; maxValue: number };
        } | null
      ) => {
        const result = original();
        if (!result || prices.length === 0) return result;
        return {
          ...result,
          priceRange: {
            minValue: Math.min(result.priceRange.minValue, ...prices),
            maxValue: Math.max(result.priceRange.maxValue, ...prices),
          },
        };
      },
    });

    for (const line of linesRef.current) candles.removePriceLine(line);
    linesRef.current = levels.map((level) =>
      candles.createPriceLine({
        price: level.price,
        color: COLORS[level.tone],
        lineWidth: 1,
        lineStyle: LINE_STYLE[level.style ?? 'solid'],
        axisLabelVisible: true,
        title: level.label,
      })
    );

    // Markers snap to the candle that contains the instant.
    const first = series.candles[0].time;
    const markers: SeriesMarker<Time>[] = events
      .map((event) => {
        const t = Math.floor(new Date(event.at).getTime() / 1000);
        if (t < first) return null;
        const bar = [...series.candles].reverse().find((c) => c.time <= t);
        if (!bar) return null;
        return {
          time: shift(bar.time, local) as UTCTimestamp,
          position: event.position ?? ('aboveBar' as const),
          shape: event.shape ?? ('arrowDown' as const),
          color: COLORS[event.tone ?? 'muted'],
          text: event.label,
        };
      })
      .filter((m): m is NonNullable<typeof m> => m !== null)
      .sort((a, b) => (a.time as number) - (b.time as number));
    markersRef.current?.setMarkers(markers);

    // Frame the view: from shortly before the focus instant to the latest bar.
    const total = data.length;
    let from = Math.max(0, total - 120);
    if (focusFrom) {
      const t = Math.floor(new Date(focusFrom).getTime() / 1000);
      const index = series.candles.findIndex((c) => c.time >= t);
      if (index >= 0) from = Math.max(0, Math.min(from, index - 24));
    }
    chart.timeScale().setVisibleLogicalRange({ from, to: total + 5 });
  }, [series, levelKey, eventKey, local, focusFrom, hasData]);

  // Indicator overlays: EMAs on the price pane, RSI in its own pane below.
  useEffect(() => {
    const chart = chartRef.current;
    if (!chart || !series || series.candles.length === 0) return;
    const times = series.candles.map(
      (c) => shift(c.time, local) as UTCTimestamp
    );
    const points = (values: (number | null)[]) =>
      values.flatMap((value, i) =>
        value === null ? [] : [{ time: times[i], value }]
      );

    for (const { period, values } of indicators.ema) {
      let line = emaRefs.current.get(period);
      if (!show.ema) {
        if (line) chart.removeSeries(line);
        emaRefs.current.delete(period);
        continue;
      }
      if (!line) {
        line = chart.addSeries(LineSeries, {
          color: EMA_COLORS[period],
          lineWidth: 2,
          priceLineVisible: false,
          lastValueVisible: false,
          crosshairMarkerVisible: false,
          // EMAs must not stretch the price scale away from the candles.
          autoscaleInfoProvider: () => null,
        });
        emaRefs.current.set(period, line);
      }
      line.setData(points(values));
    }

    if (!show.rsi) {
      if (rsiRef.current) chart.removeSeries(rsiRef.current);
      rsiRef.current = null;
      return;
    }
    if (!rsiRef.current) {
      const rsi = chart.addSeries(
        LineSeries,
        {
          color: THEME.lilac,
          lineWidth: 2,
          priceLineVisible: false,
          lastValueVisible: true,
          crosshairMarkerRadius: 3,
          priceFormat: { type: 'price', precision: 1, minMove: 0.1 },
          autoscaleInfoProvider: () => ({
            priceRange: { minValue: 0, maxValue: 100 },
          }),
        },
        1
      );
      for (const [level, style] of [
        [70, LineStyle.Dashed],
        [50, LineStyle.Dotted],
        [30, LineStyle.Dashed],
      ] as const) {
        rsi.createPriceLine({
          price: level,
          color: THEME.zero,
          lineWidth: 1,
          lineStyle: style,
          axisLabelVisible: false,
          title: '',
        });
      }
      rsiRef.current = rsi;
      chart.panes()[1]?.setHeight(RSI_PANE_HEIGHT);
    }
    rsiRef.current.setData(points(indicators.rsi));
  }, [series, indicators, show, local, hasData]);

  const legendIndex = hoverIndex ?? (series ? series.candles.length - 1 : null);
  const valueAt = (values: (number | null)[]) =>
    legendIndex === null ? null : (values[legendIndex] ?? null);

  const covers =
    !focusFrom ||
    !series ||
    series.candles.length === 0 ||
    series.candles[0].time * 1000 <= new Date(focusFrom).getTime();

  return (
    <div className="grid">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2.5 border-b border-line px-0.5 pb-3.5">
        {timeframes.length > 1 && (
          <div className="segmented" aria-label="Timeframe">
            {timeframes.map((tf) => (
              <button
                key={tf}
                aria-pressed={timeframe === tf}
                onClick={() => setTimeframe(tf)}
              >
                {TF_LABEL[tf]}
              </button>
            ))}
          </div>
        )}
        <div className="flex flex-wrap items-center gap-x-3.5 gap-y-1.5 text-[12px] text-ink-3 [&>span]:inline-flex [&>span]:items-center [&>span]:gap-1.5 [&_i]:inline-block [&_i]:w-4 [&_i]:border-t-2" aria-label="Line key">
          {dedupeTones(levels).map((level) => (
            <span key={level.label}>
              <i
                style={{
                  borderTopColor: COLORS[level.tone],
                  borderTopStyle:
                    level.style === 'dotted'
                      ? 'dotted'
                      : level.style === 'dashed'
                        ? 'dashed'
                        : 'solid',
                }}
              />
              {level.legend}
            </span>
          ))}
        </div>
        <span className="ml-auto font-mono text-[11px] tracking-[0.02em] text-ink-3">
          {series?.asOf
            ? `Last candle ${dateTime(series.asOf, timeZone)} ${tzLabel(timeZone)}`
            : ''}
        </span>
      </div>
      {hasData && (
        <div className="flex flex-wrap items-center gap-x-3.5 gap-y-1.5 px-0.5 pt-3 text-ink-3" aria-label="Indicators">
          <button
            className={toggleBtn(show.ema)}
            aria-pressed={show.ema}
            onClick={() => toggle('ema')}
          >
            EMA
          </button>
          {show.ema &&
            indicators.ema.map(({ period, values }) => {
              const value = valueAt(values);
              return (
                <span key={period} className={indItem}>
                  <i style={{ background: EMA_COLORS[period] }} />
                  EMA {period}
                  <b className="num">
                    {value === null ? 'n/a' : price(pair, value)}
                  </b>
                </span>
              );
            })}
          <span className={indSep} />
          <button
            className={toggleBtn(show.zones)}
            aria-pressed={show.zones}
            onClick={() => toggle('zones')}
            data-tip="The engine's zones: support/resistance (S/R), previous day/week/month highs and lows (PDH/PDL, PWH/PWL, PMH/PML), Asia range, demand/supply and H1 order blocks (OB). Green below price, red above."
          >
            Zones
          </button>
          <span className={indSep} />
          <button
            className={toggleBtn(show.rsi)}
            aria-pressed={show.rsi}
            onClick={() => toggle('rsi')}
          >
            RSI
          </button>
          {show.rsi && (
            <span className={indItem}>
              <i style={{ background: THEME.lilac }} />
              RSI 14
              <b className="num">
                {valueAt(indicators.rsi)?.toFixed(1) ?? 'n/a'}
              </b>
              <em>
                {(() => {
                  const r = valueAt(indicators.rsi);
                  if (r === null) return '';
                  return r >= 70
                    ? 'overbought'
                    : r <= 30
                      ? 'oversold'
                      : r >= 55
                        ? 'bullish momentum'
                        : r <= 45
                          ? 'bearish momentum'
                          : 'neutral';
                })()}
              </em>
            </span>
          )}
          <span className="ml-auto text-[11px] text-ink-3">
            {hoverIndex !== null ? 'At cursor' : 'Latest candle'}
          </span>
        </div>
      )}
      {error ? (
        <Empty icon="chart" title="Chart unavailable">
          {error}
        </Empty>
      ) : series && !hasData ? (
        <Empty icon="chart" title="No candles cached yet">
          The chart fills once the engine has pulled {TF_LABEL[timeframe]} data
          for {pair}.
        </Empty>
      ) : (
        <>
          <div
            ref={host}
            className="relative mt-3 block w-full"
            style={{ height: height + (show.rsi ? RSI_PANE_HEIGHT : 0) }}
            role="img"
            aria-label={`${pair} ${TF_LABEL[timeframe]} candles with the prediction's levels`}
          >
            {!series && <div className="skeleton" style={{ height: '100%' }} />}
          </div>
          {!covers && (
            <p className="px-0.5 pb-1 text-[13px] text-ink-3">
              The {TF_LABEL[timeframe]} history no longer reaches back to this
              signal's window. Try a higher timeframe.
            </p>
          )}
        </>
      )}
    </div>
  );
}

/** One legend entry per kind of line (e.g. all resistances share one). */
function dedupeTones(levels: ChartLevel[]) {
  const seen = new Map<string, ChartLevel & { legend: string }>();
  for (const level of levels) {
    const legend = level.legend ?? level.label;
    if (!seen.has(legend))
      seen.set(legend, { ...level, label: legend, legend });
  }
  return [...seen.values()];
}
