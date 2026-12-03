import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Icon } from '../../components/Icon';
import { NewsNote } from '../../components/NewsNote';
import { Empty } from '../../components/ui/Empty';
import { getEvents } from '../../lib/api';
import { longDate, relative, time, tzLabel, useNow } from '../../lib/format';
import { usePrefs } from '../../lib/prefs';
import type { MarketEvent } from '../../lib/types';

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
    <span className="cal-filter">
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
    <div className="cal">
      <header className="wa-head">
        <h1>Calendar</h1>
        <p>
          Scheduled releases for the three currencies behind EUR/USD and
          USD/JPY. High-impact releases pause new signal entries from 30 minutes
          before to 30 minutes after, and lower the confidence of signals whose
          window they fall in.
        </p>
      </header>

      <section className="cal-filters" aria-label="Filters">
        {seg('Impact', impact, setImpact, [
          ['ALL', 'All'],
          ['MEDIUM', 'Medium +'],
          ['HIGH', 'High only'],
        ] as const)}
        {seg('Currency', currency, setCurrency, [
          ['ALL', 'All'],
          ...CURRENCIES.map((c) => [c, c] as const),
        ] as const)}
        <span className="cal-tz">Times in {tzLabel(timeZone)}</span>
      </section>

      <div className="cal-cols">
        <div className="cal-list">
          {events === null && !error ? (
            [0, 1, 2, 3].map((i) => (
              <div key={i} className="skeleton" style={{ height: 120, borderRadius: 26 }} />
            ))
          ) : error ? (
            <div className="card">
              <Empty icon="calendar" title="Calendar unavailable">
                {error}
              </Empty>
            </div>
          ) : groups.length === 0 ? (
            <div className="card cal-none">
              <strong>
                {events && events.length > 0
                  ? 'Nothing matches these filters'
                  : 'No upcoming events'}
              </strong>
              <span>
                {events && events.length > 0
                  ? 'Try “All” impact or another currency.'
                  : 'The calendar fills from the economic data provider once it is connected and returning events.'}
              </span>
            </div>
          ) : (
            groups.map(([day, items]) => (
              <section className="cal-day" key={day}>
                <h2>{day}</h2>
                {items.map((event) => {
                  const detail = [
                    event.forecast ? `Fcst ${event.forecast}` : null,
                    event.previousValue ? `Prev ${event.previousValue}` : null,
                  ]
                    .filter(Boolean)
                    .join(' · ');
                  const imp = event.impact.toLowerCase();
                  return (
                    <article key={event.id} className="cal-ev">
                      <div className="cal-ev-time">
                        <strong className="num">{time(event.eventDate, timeZone)}</strong>
                        <span>{relative(event.eventDate, now)}</span>
                      </div>
                      <div className="cal-ev-body">
                        <div className="cal-ev-top">
                          <div className="cal-ev-title">
                            <span>
                              <span className="chip chip-plum">{event.currency}</span>
                              <strong>{event.title}</strong>
                            </span>
                            <span className="num">{detail || 'No consensus published'}</span>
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
        <aside className="cal-side">
          <section className="card cal-how">
            <h3>How a high-impact release pauses entries</h3>
            <div
              className="cal-pause"
              role="img"
              aria-label="No new entries from 30 minutes before to 30 minutes after a high-impact release"
            >
              <div>
                <strong className="num">−30m</strong>
                <span>no new entries</span>
              </div>
              <div className="cal-pause-news">News</div>
              <div>
                <strong className="num">+30m</strong>
                <span>no new entries</span>
              </div>
            </div>
            <p>
              Signals whose window contains a release are published with lower
              confidence (−10 per high, −3 per medium, capped at −20). Want a
              heads-up? Turn on “Big news in 30 minutes” in{' '}
              <Link to="/app/settings#alerts">Settings</Link>.
            </p>
          </section>
        </aside>
      </div>
    </div>
  );
}
