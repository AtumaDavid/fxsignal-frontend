import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Icon } from '../../components/Icon';
import { engineLabel } from '../../components/SignalTicket';
import { OutlookChart } from '../../components/Charts';
import { CarryPanel } from '../../components/CarryPanel';
import { Empty, Spinner } from '../../components/ui/Empty';
import { getWeeklyOutlook } from '../../lib/api';
import { useDashboard } from '../../lib/dashboard';
import {
  dateTime,
  directionTone,
  price,
  pipsBetween,
  tzLabel,
} from '../../lib/format';
import { usePrefs } from '../../lib/prefs';
import { cx } from '../../components/ui/tw';
import { Stat, TicketHead, TicketStats, tk } from '../../components/ui/Ticket';
import type { PairCode, WeeklyOutlook } from '../../lib/types';
import { lastPrice } from './Overview';
import { page, tab } from '../../components/ui/page';

function biasLabel(bias: WeeklyOutlook['bias']) {
  return bias === 'BULLISH'
    ? 'Bullish'
    : bias === 'BEARISH'
      ? 'Bearish'
      : 'Neutral';
}

const SCEN = {
  bull: { card: 'bg-cobalt-tint text-ink ring-1 ring-inset ring-cobalt-mist', copy: 'text-ink-2', rule: 'border-ink/15', label: 'text-ink-3' },
  base: { card: 'bg-ink text-paper', copy: 'text-on-dark-2', rule: 'border-white/15', label: 'text-on-dark-3' },
  bear: { card: 'bg-vermilion-tint text-ink ring-1 ring-inset ring-vermilion-line', copy: 'text-vermilion-deep', rule: 'border-ink/15', label: 'text-ink-3' },
} as const;

function weekRange(outlook: WeeklyOutlook) {
  const fmt = (value: string) =>
    new Intl.DateTimeFormat('en-US', {
      month: 'short',
      day: 'numeric',
      timeZone: 'UTC',
    }).format(new Date(value));
  return `${fmt(outlook.weekStart)} – ${fmt(outlook.weekEnd)}`;
}

/** Compact card for the overview while the market is closed. */
export function OutlookSummary({
  outlook,
  last,
}: {
  outlook: WeeklyOutlook;
  last: number | null;
}) {
  const tone = directionTone(outlook.bias);
  const nearestRes = outlook.resistances
    .filter((r) => last === null || r > last)
    .sort((a, b) => a - b)[0];
  const nearestSup = outlook.supports
    .filter((s) => last === null || s < last)
    .sort((a, b) => b - a)[0];
  return (
    <article className={tk.root}>
      <TicketHead title={outlook.pairCode} sub={`Week of ${weekRange(outlook)}`}>
        <span className={`tag tag-${tone}`}>{biasLabel(outlook.bias)}</span>
      </TicketHead>
      <div className="grid gap-3.5">
        <p className="text-[15px] font-medium leading-[1.45]">{outlook.headline}</p>
        <div className="grid gap-[7px]">
          <div className="flex items-baseline justify-between gap-2 text-[11.5px] text-ink-3">
            <span>Conviction</span>
            <span className="num text-[13px] font-semibold text-ink">{outlook.confidence}%</span>
          </div>
          <div className="meter meter-ink">
            <span style={{ width: `${outlook.confidence}%` }} />
          </div>
        </div>
      </div>
      <TicketStats cols={3} className="max-[420px]:grid-cols-3">
        <Stat label="Resistance" value={price(outlook.pairCode, nearestRes)} />
        <Stat label="Last" value={price(outlook.pairCode, last)} />
        <Stat label="Support" value={price(outlook.pairCode, nearestSup)} />
      </TicketStats>
      <div className={tk.foot}>
        <span className={cx(tk.footGrow, 'text-[13px] text-ink-3')}>{engineLabel(outlook.engine)}</span>
        <Link
          to={`/app/outlook?pair=${encodeURIComponent(outlook.pairCode)}`}
          className="btn btn-secondary btn-sm"
        >
          Week plan <Icon name="arrowRight" size={13} />
        </Link>
      </div>
    </article>
  );
}

function Levels({
  outlook,
  last,
}: {
  outlook: WeeklyOutlook;
  last: number | null;
}) {
  const pair = outlook.pairCode;
  const rows = [
    ...outlook.resistances.map((value) => ({ value, kind: 'res' as const })),
    ...outlook.supports.map((value) => ({ value, kind: 'sup' as const })),
    ...(last !== null ? [{ value: last, kind: 'now' as const }] : []),
  ].sort((a, b) => b.value - a.value);

  if (rows.length === 0)
    return <p className="faint">No confirmed swing levels yet.</p>;
  return (
    <div className="flex flex-col gap-1.5">
      {rows.map((row) =>
        row.kind === 'now' ? (
          <div key="now" className="flex items-center justify-between gap-2.5 bg-amber px-3.5 py-[11px] text-white">
            <span className="font-mono text-[10.5px] font-bold uppercase tracking-[0.08em]">Last price</span>
            <strong className="font-mono text-[16px] font-semibold tracking-[-0.02em] tabular-nums">{price(pair, row.value)}</strong>
          </div>
        ) : (
          <div
            key={`${row.kind}-${row.value}`}
            className="grid grid-cols-[124px_minmax(0,1fr)_auto] items-center gap-3 bg-paper-2 px-3.5 py-2.5 max-[760px]:grid-cols-[auto_minmax(0,1fr)_auto] max-[760px]:px-3"
          >
            <span className={`chip justify-self-start ${row.kind === 'res' ? 'chip-down' : 'chip-up'}`}>
              {row.kind === 'res' ? 'Resistance' : 'Support'}
            </span>
            <strong className="font-mono text-[15px] font-semibold tracking-[-0.02em] tabular-nums text-ink">
              {price(pair, row.value)}
            </strong>
            <em className="text-right font-mono text-[11.5px] not-italic tabular-nums text-ink-3">
              {last === null
                ? ''
                : `${pipsBetween(pair, row.value, last) >= 0 ? '+' : '−'}${Math.abs(pipsBetween(pair, row.value, last)).toFixed(0)}p`}
            </em>
          </div>
        )
      )}
    </div>
  );
}

export default function Outlook() {
  const { data } = useDashboard();
  const { timeZone } = usePrefs();
  const initial = data?.weeklyOutlook ?? [];
  const [fetched, setFetched] = useState<WeeklyOutlook[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [params, setParams] = useSearchParams();
  const pair: PairCode =
    params.get('pair') === 'USD/JPY' ? 'USD/JPY' : 'EUR/USD';
  const setPair = (next: PairCode) =>
    setParams({ pair: next }, { replace: true });

  const load = () => {
    setLoading(true);
    setError(null);
    getWeeklyOutlook()
      .then(setFetched)
      .catch((err) =>
        setError(
          err instanceof Error ? err.message : 'The outlook is unavailable.'
        )
      )
      .finally(() => setLoading(false));
  };

  // The dashboard already carries this week's outlook; only ask the outlook
  // endpoint (which can trigger a generation pass) when it is missing.
  useEffect(() => {
    if (data && data.weeklyOutlook.length === 0 && fetched === null) load();
  }, [data]);

  const outlooks = initial.length > 0 ? initial : (fetched ?? []);
  const active = outlooks.find((o) => o.pairCode === pair) ?? outlooks[0];
  const last = active ? lastPrice(data, active.pairCode) : null;
  const tone = active ? directionTone(active.bias) : 'flat';

  return (
    <div className="flex flex-col gap-6 max-[760px]:gap-[18px]">
      <header className={page.head}>
        <h1>Week ahead</h1>
        {active && (
          <span className={page.eyebrow}>
            {active.weekKey}, {weekRange(active)}
          </span>
        )}
        <p>
          Top-down preparation for the trading week: monthly to hourly
          structure, the levels worth marking, three scenarios and the
          scheduled catalysts.
        </p>
      </header>

      {outlooks.length > 1 && (
        <div className={page.tabs} role="tablist" aria-label="Pair">
          {outlooks.map((o) => (
            <button
              key={o.pairCode}
              type="button"
              role="tab"
              aria-selected={active?.pairCode === o.pairCode}
              className={tab(active?.pairCode === o.pairCode)}
              onClick={() => setPair(o.pairCode)}
            >
              {o.pairCode}
            </button>
          ))}
        </div>
      )}

      {!active ? (
        <div className="card">
          {loading || !data ? (
            <Empty icon="layers" title="Loading the outlook…" />
          ) : (
            <Empty
              icon="layers"
              title="No outlook for this week yet"
              action={
                <button className="btn btn-secondary" onClick={load} disabled={loading}>
                  {loading ? <Spinner /> : <Icon name="refresh" size={13} />} Check again
                </button>
              }
            >
              {error ??
                'The outlook is generated by the background job from higher-timeframe data and the week-ahead calendar.'}
            </Empty>
          )}
        </div>
      ) : (
        <div className="flex flex-col gap-4" role="tabpanel" aria-label={active.pairCode}>
          <section className="relative flex flex-wrap items-center gap-7 overflow-hidden bg-plum px-8 py-[30px] text-paper max-[760px]:gap-4 max-[760px]:p-5">
            <span aria-hidden="true" className="absolute inset-x-0 top-0 h-[3px] bg-white/15">
              <span className="block h-full w-[84px] bg-amber" />
            </span>
            <div className="flex min-w-0 flex-[1_1_460px] flex-col gap-3">
              <div className="flex flex-wrap gap-1.5">
                <span className={`chip chip-${tone}`}>{biasLabel(active.bias)}</span>
                <span className="chip border border-white/20 bg-white/10 text-paper">{engineLabel(active.engine)}</span>
              </div>
              <h2 className="text-[clamp(25px,2.6vw,33px)] font-semibold leading-[1.18] text-white max-[760px]:text-[24px]">
                {active.headline}
              </h2>
            </div>
            <div className="flex flex-[0_1_232px] flex-col gap-2 border border-l-2 border-white/15 border-l-amber bg-white/5 p-5 max-[760px]:flex-[1_1_100%]">
              <span className="font-mono text-[10.5px] font-semibold uppercase tracking-[0.12em] text-sky">Conviction</span>
              <strong className="font-mono text-[38px] font-semibold leading-[1.05] tracking-[-0.05em] tabular-nums text-white max-[760px]:text-[32px]">
                {active.confidence}%
              </strong>
              <span className="h-1.5 overflow-hidden bg-white/15" aria-hidden="true">
                <span className="block h-full bg-amber" style={{ width: `${active.confidence}%` }} />
              </span>
            </div>
          </section>

          <section className={page.chartCard}>
            <div className="card-head">
              <h2>{active.pairCode}, chart</h2>
              <p>Key levels and the three scenario targets over the candles.</p>
            </div>
            <OutlookChart outlook={active} key={active.id} />
          </section>

          <div className="flex flex-wrap items-start gap-4">
            <div className="flex min-w-0 flex-[3_1_520px] flex-col gap-4">
              <section className="card gap-3">
                <h3 className="text-[25px] leading-[1.1]">Top-down read</h3>
                <p className="text-[14.5px] leading-[1.62] text-ink-2">{active.narrative}</p>
              </section>
              <section className="card gap-3">
                <h3 className="text-[25px] leading-[1.1]">Scenarios</h3>
                <div className="grid grid-cols-[repeat(auto-fit,minmax(190px,1fr))] gap-2.5">
                  {(['bull', 'base', 'bear'] as const).map((key) => (
                    <div className={cx('flex min-w-0 flex-col gap-2.5 p-[18px]', SCEN[key].card)} key={key}>
                      <span className="font-mono text-[11px] font-bold uppercase tracking-[0.1em]">
                        {key === 'bull' ? 'Bull' : key === 'bear' ? 'Bear' : 'Base'}
                      </span>
                      <p className={cx('flex-1 text-[13px] leading-[1.5]', SCEN[key].copy)}>{active.scenarios[key].trigger}</p>
                      <span className={cx('flex items-baseline justify-between gap-2 border-t pt-2.5', SCEN[key].rule)}>
                        <span className={cx('font-mono text-[10.5px] font-semibold uppercase tracking-[0.08em]', SCEN[key].label)}>Target</span>
                        <strong className="font-mono text-[17px] font-semibold tracking-[-0.03em] tabular-nums">
                          {price(active.pairCode, active.scenarios[key].target)}
                        </strong>
                      </span>
                    </div>
                  ))}
                </div>
              </section>
              <section className="card gap-3 border-cobalt-mist bg-cobalt-tint">
                <h3 className="text-[25px] leading-[1.1]">Day-trader plan</h3>
                <p className="text-[14.5px] leading-[1.62] text-ink-2">{active.tradingPlan}</p>
              </section>
            </div>
            <div className="flex min-w-0 flex-[2_1_340px] flex-col gap-4">
              <section className="card gap-3">
                <h3 className="text-[25px] leading-[1.1]">Levels to mark</h3>
                <p className="text-[12.5px] leading-[1.5] text-ink-3">Distance in pips from the last price.</p>
                <Levels outlook={active} last={last} />
              </section>
              <section className="card gap-3">
                <h3 className="text-[25px] leading-[1.1]">Catalysts</h3>
                <ul className="dot-list">
                  {active.catalysts.map((c) => (
                    <li key={c}>{c}</li>
                  ))}
                </ul>
                <Link
                  to="/app/calendar"
                  className="inline-flex items-center gap-[5px] self-start font-mono text-[11.5px] font-semibold uppercase tracking-[0.08em] text-amber-deep hover:text-ink hover:underline hover:underline-offset-3"
                >
                  Open the calendar
                </Link>
              </section>
            </div>
          </div>
          <p className="text-[12.5px] leading-[1.5] text-ink-3">
            Generated {dateTime(active.createdAt, timeZone)} {tzLabel(timeZone)}
            {active.modelName ? `, ${active.modelName}` : ''}. Market analysis
            for research and education, not a recommendation to buy or sell.
          </p>
        </div>
      )}

      <CarryPanel />
    </div>
  );
}
