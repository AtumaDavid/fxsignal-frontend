import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Icon } from '../../components/Icon';
import { NewsNote } from '../../components/NewsNote';
import { Empty } from '../../components/ui/Empty';
import { getEvents } from '../../lib/api';
import { longDate, relative, time, tzLabel, useNow } from '../../lib/format';
import { usePrefs } from '../../lib/prefs';
import type { MarketEvent } from '../../lib/types';
import { cx } from '../../components/ui/tw';
import { page } from '../../components/ui/page';

const pauseCell = 'flex flex-col gap-0.5 bg-vermilion-tint px-3.5 py-3 text-vermilion-deep';
const pauseFig = 'font-mono text-[15px] font-semibold tracking-[-0.02em]';

type ImpactFilter = 'ALL' | 'MEDIUM' | 'HIGH';
const CURRENCIES = ['USD', 'EUR', 'JPY'] as const;

export default function Calendar() {
  const { timeZone } = usePrefs();
  const now = useNow(60_000);
  const [events, setEvents] = useState<MarketEvent[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [impact, setImpact] = useState<ImpactFilter>('MEDIUM');
  const [currency, setCurrency] = useState<'ALL' | (typeof CURRENCIES)[number]>(
    'ALL'
  );

  useEffect(() => {
    const controller = new AbortController();
    getEvents(controller.signal)
      .then(setEvents)
      .catch((err) => {
        if (!controller.signal.aborted)
          setError(
            err instanceof Error ? err.message : 'The calendar is unavailable.'
          );
      });
    return () => controller.abort();
  }, []);

  const groups = useMemo(() => {
    const filtered = (events ?? []).filter(
      (e) =>
        (impact === 'ALL' ||
          (impact === 'HIGH' ? e.impact === 'HIGH' : e.impact !== 'LOW')) &&
        (currency === 'ALL' || e.currency === currency)
    );
    const byDay = new Map<string, MarketEvent[]>();
    for (const event of filtered) {
      const key = longDate(new Date(event.eventDate), timeZone);
      byDay.set(key, [...(byDay.get(key) ?? []), event]);
    }
    return [...byDay.entries()];
  }, [events, impact, currency, timeZone]);

  const seg = <K extends string>(
    label: string,
    value: K,
    set: (k: K) => void,
    opts: readonly (readonly [K, string])[]
  ) => (
    <span className="flex flex-wrap items-center gap-2.5 [&>span:first-child]:font-mono [&>span:first-child]:text-[10.5px] [&>span:first-child]:font-semibold [&>span:first-child]:uppercase [&>span:first-child]:tracking-[0.1em] [&>span:first-child]:text-ink-3">
      <span>{label}</span>
      <div className="segmented segmented-white" role="group" aria-label={label}>
        {opts.map(([key, text]) => (
          <button key={key} type="button" aria-pressed={value === key} onClick={() => set(key)}>
            {text}
          </button>
        ))}
      </div>
    </span>
  );

  return (
    <div className="flex flex-col gap-[22px]">
      <header className={page.head}>
        <h1>Calendar</h1>
        <p>
          Scheduled releases for the three currencies behind EUR/USD and
          USD/JPY. High-impact releases pause new signal entries from 30 minutes
          before to 30 minutes after, and lower the confidence of signals whose
          window they fall in.
        </p>
      </header>

      <section className="flex flex-wrap items-center gap-x-[22px] gap-y-3" aria-label="Filters">
        {seg('Impact', impact, setImpact, [
          ['ALL', 'All'],
          ['MEDIUM', 'Medium +'],
          ['HIGH', 'High only'],
        ] as const)}
        {seg('Currency', currency, setCurrency, [
          ['ALL', 'All'],
          ...CURRENCIES.map((c) => [c, c] as const),
        ] as const)}
        <span className="ml-auto text-[12px] text-ink-3">Times in {tzLabel(timeZone)}</span>
      </section>

      <div className="flex flex-wrap items-start gap-4">
        <div className="flex min-w-0 flex-[3_1_560px] flex-col gap-2.5">
          {events === null && !error ? (
            [0, 1, 2, 3].map((i) => (
              <div key={i} className="skeleton" style={{ height: 120 }} />
            ))
          ) : error ? (
            <div className="card">
              <Empty icon="calendar" title="Calendar unavailable">
                {error}
              </Empty>
            </div>
          ) : groups.length === 0 ? (
            <div className="card items-center gap-1.5 bg-paper-2 px-6 py-9 text-center">
              <strong className="text-[21px] font-semibold text-ink">
                {events && events.length > 0
                  ? 'Nothing matches these filters'
                  : 'No upcoming events'}
              </strong>
              <span className="text-[13px] text-ink-3">
                {events && events.length > 0
                  ? 'Try “All” impact or another currency.'
                  : 'The calendar fills from the economic data provider once it is connected and returning events.'}
              </span>
            </div>
          ) : (
            groups.map(([day, items]) => (
              <section className="flex flex-col gap-2" key={day}>
                <h2 className="mx-0.5 mb-0.5 mt-3.5 text-[24px]">{day}</h2>
                {items.map((event) => {
                  const detail = [
                    event.forecast ? `Fcst ${event.forecast}` : null,
                    event.previousValue ? `Prev ${event.previousValue}` : null,
                  ]
                    .filter(Boolean)
                    .join(', ');
                  const imp = event.impact.toLowerCase();
                  return (
                    <article
                      key={event.id}
                      className="grid grid-cols-[86px_minmax(0,1fr)] gap-[18px] border border-line bg-sheet px-5 py-[18px] shadow-sheet max-[760px]:grid-cols-1 max-[760px]:gap-2.5 max-[760px]:p-4"
                    >
                      <div className="flex flex-col gap-1 border-r border-line pr-3.5 max-[760px]:flex-row max-[760px]:items-baseline max-[760px]:gap-2.5 max-[760px]:border-r-0 max-[760px]:pr-0">
                        <strong className="font-mono text-[21px] font-semibold leading-[1.1] tracking-[-0.04em] tabular-nums text-ink">
                          {time(event.eventDate, timeZone)}
                        </strong>
                        <span className="font-mono text-[10.5px] text-ink-3">{relative(event.eventDate, now)}</span>
                      </div>
                      <div className="flex min-w-0 flex-col gap-2.5">
                        <div className="flex flex-wrap items-start justify-between gap-2.5">
                          <div className="flex min-w-0 flex-col gap-1">
                            <span className="flex flex-wrap items-center gap-2">
                              <span className="chip chip-plum px-2 py-[3px]">{event.currency}</span>
                              <strong className="text-[20px] font-semibold leading-[1.2] tracking-[-0.01em] text-ink">
                                {event.title}
                              </strong>
                            </span>
                            <span className="font-mono text-[12px] text-ink-3">{detail || 'No consensus published'}</span>
                          </div>
                          <span className={`chip chip-impact-${imp}`}>{imp} impact</span>
                        </div>
                        <NewsNote event={event} />
                      </div>
                    </article>
                  );
                })}
              </section>
            ))
          )}
        </div>
        <aside className="sticky top-4 flex min-w-0 flex-[1_1_300px] flex-col gap-4 max-[760px]:static">
          <section className="card gap-2.5">
            <h3 className="text-[22px] tracking-[-0.015em]">How a high-impact release pauses entries</h3>
            <div
              className="grid grid-cols-[1fr_auto_1fr] overflow-hidden border border-vermilion-line"
              role="img"
              aria-label="No new entries from 30 minutes before to 30 minutes after a high-impact release"
            >
              <div className={pauseCell}>
                <strong className={pauseFig}>−30m</strong>
                <span className="text-[11px]">no new entries</span>
              </div>
              <div className="flex items-center justify-center bg-ink px-[18px] py-3 text-center font-mono text-[11px] font-semibold uppercase tracking-[0.06em] text-sky">
                News
              </div>
              <div className={cx(pauseCell, 'text-right')}>
                <strong className={pauseFig}>+30m</strong>
                <span className="text-[11px]">no new entries</span>
              </div>
            </div>
            <p className="text-[13px] leading-[1.55] text-ink-2">
              Signals whose window contains a release are published with lower
              confidence (−10 per high, −3 per medium, capped at −20). Want a
              heads-up? Turn on “Big news in 30 minutes” in{' '}
              <Link to="/app/settings#alerts" className="link">Settings</Link>.
            </p>
          </section>
        </aside>
      </div>
    </div>
  );
}
