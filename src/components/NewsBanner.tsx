import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Icon } from './Icon';
import { getEvents } from '../lib/api';
import { duration, time, tzLabel, useNow } from '../lib/format';
import { BLACKOUT_AFTER_MS, groupByTime, pairsFor, pausesEntries } from '../lib/news';
import { usePrefs } from '../lib/prefs';
import { useRealtime } from '../lib/realtime';
import type { MarketEvent } from '../lib/types';

/** Show the banner from this long before a high-impact release. */
const LOOKAHEAD_MS = 12 * 3_600_000;
const REFRESH_MS = 15 * 60_000;

/**
 * Signals page: the next high-impact release that pauses entries, with a
 * countdown. During the no-entry window it says so plainly.
 */
export function NewsBanner() {
  const { timeZone } = usePrefs();
  const now = useNow(30_000);
  const [events, setEvents] = useState<MarketEvent[]>([]);

  // The calendar endpoint only lists upcoming releases; keep the last list so
  // a release that has just come out stays visible through its window.
  const load = useCallback(() => {
    getEvents()
      .then((fresh) =>
        setEvents((old) => {
          const recent = old.filter(
            (e) =>
              new Date(e.eventDate).getTime() + BLACKOUT_AFTER_MS > Date.now() &&
              !fresh.some((f) => f.id === e.id)
          );
          return [...recent, ...fresh];
        })
      )
      .catch(() => undefined); // best-effort: no banner rather than an error
  }, []);
  useEffect(() => {
    load();
    const id = setInterval(load, REFRESH_MS);
    return () => clearInterval(id);
  }, [load]);
  // The calendar is re-synced by the same background pass that updates signals.
  useRealtime('dashboard:changed', load);

  const upcoming = groupByTime(
    events
      .filter(pausesEntries)
      .filter((e) => {
        const at = new Date(e.eventDate).getTime();
        return at + BLACKOUT_AFTER_MS > now && at - now <= LOOKAHEAD_MS;
      })
      .sort((a, b) => a.eventDate.localeCompare(b.eventDate))
  );
  const group = upcoming[0];
  if (!group) return null;

  const at = new Date(group[0].eventDate).getTime();
  const released = at <= now;
  const inWindow = at - now <= 30 * 60_000;
  const currencies = [...new Set(group.map((e) => e.currency))];
  const pairs = [...new Set(currencies.flatMap(pairsFor))];
  const names = group.map((e) => `${e.currency} ${e.title}`);
  const headline =
    names.length > 2 ? `${names.slice(0, 2).join(', ')} +${names.length - 2} more` : names.join(' and ');

  return (
    <div className={`alert ${inWindow ? 'alert-warning' : ''}`} role="status">
      <Icon name={inWindow ? 'bolt' : 'calendar'} size={15} />
      <div>
        <strong>
          {released
            ? `Just released: ${headline}`
            : `${headline} in ${duration(at - now)}`}
        </strong>
        <div>
          {inWindow
            ? `News window: no new ${pairs.join(' or ')} entries until ${time(new Date(at + BLACKOUT_AFTER_MS), timeZone)} ${tzLabel(timeZone)}. Expect fast moves and wider spreads.`
            : `At ${time(new Date(at), timeZone)} ${tzLabel(timeZone)}. Signals pause new ${pairs.join(' and ')} entries from 30 minutes before to 30 minutes after.`}
        </div>
      </div>
      <Link to="/app/calendar" className="btn btn-secondary btn-sm alert-action">
        Calendar
      </Link>
    </div>
  );
}
