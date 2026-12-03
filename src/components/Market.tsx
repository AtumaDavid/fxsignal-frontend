import { Icon } from './Icon';
import { Spinner } from './ui/Empty';
import { useDashboard } from '../lib/dashboard';
import {
  dayDate,
  duration,
  hourRange,
  localDiffersFromUtc,
  relative,
  time,
  tzLabel,
  useNow,
  utcHourAs,
} from '../lib/format';
import { usePrefs } from '../lib/prefs';
import type { Impact, MarketEvent, OutcomeStatus } from '../lib/types';

// Mirrors backend getSession() (labels on signals) and sessionInfo() (killzones).
// The signal windows (mirrors backend market.WINDOW_SCHEDULE).
const SESSIONS = [
  { name: 'Asia', start: 0, end: 7 },
  { name: 'London', start: 7, end: 12 },
  { name: 'New York', start: 12, end: 17 },
  { name: 'No new signals', start: 17, end: 24 },
];
const KILLZONES = [
  { name: 'London KZ', start: 7, end: 10 },
  { name: 'New York KZ', start: 12, end: 15 },
];
// Signal windows open at the session starts (Asia, London, New York); nothing
// new is published 17:00–24:00 UTC. Mirrors backend market.WINDOW_SCHEDULE.
const SIGNAL_WINDOWS = [0, 7, 12];
const SCALE = [0, 3, 6, 9, 12, 15, 18, 21, 24];

export function SessionMap({ marketOpen }: { marketOpen: boolean }) {
  const now = useNow(30_000);
  const { timeZone } = usePrefs();
  const showLocal = timeZone === 'local' && localDiffersFromUtc();
  const bandTitle = (b: { name: string; start: number; end: number }) =>
    `${b.name}: ${hourRange(b.start, b.end, 'utc')} UTC` +
    (showLocal
      ? ` (${hourRange(b.start, b.end, 'local')} ${tzLabel('local')})`
      : '');
  const d = new Date(now);
  const hour = d.getUTCHours() + d.getUTCMinutes() / 60;
  const pct = (h: number) => `${(h / 24) * 100}%`;
  const live = (s: { start: number; end: number }) =>
    marketOpen && hour >= s.start && hour < s.end;
  const session = SESSIONS.find(live);
  const killzone = KILLZONES.find(live);
  const nextKz = KILLZONES.map((k) => ({
    ...k,
    inHours: (k.start - hour + 24) % 24 || 24,
  })).sort((a, b) => a.inHours - b.inHours)[0];
  // Prefer the server's schedule (it knows about Friday evenings and weekends).
  const { data } = useDashboard();
  const serverNext = data?.stats.nextRefresh
    ? new Date(data.stats.nextRefresh).getTime() - now
    : NaN;
  const nextWindowMs =
    Number.isFinite(serverNext) && serverNext > 0
      ? serverNext
      : SIGNAL_WINDOWS.map((w) => (w - hour + 24) % 24 || 24).sort(
          (a, b) => a - b
        )[0] * 3_600_000;

  const label = showLocal ? tzLabel('local') : null;
  const nextKzStart = nextKz ? new Date(now + nextKz.inHours * 3_600_000) : null;

  return (
    <section className="card smap">
      <div className="card-row-head">
        <div>
          <h2>Session map</h2>
          <p>
            Today in UTC
            {showLocal ? ` with ${tzLabel('local')} below` : ''} · signals at
            Asia {utcHourAs(0, showLocal ? 'local' : 'utc')}, London{' '}
            {utcHourAs(7, showLocal ? 'local' : 'utc')}, New York{' '}
            {utcHourAs(12, showLocal ? 'local' : 'utc')}
            {showLocal ? ` ${tzLabel('local')}` : ' UTC'} · none after{' '}
            {utcHourAs(17, showLocal ? 'local' : 'utc')}
          </p>
        </div>
        <div className="smap-legend" aria-hidden="true">
          <span><i className="sw-session" /> Session</span>
          <span><i className="sw-kz" /> Killzone</span>
        </div>
      </div>
      <div className="smap-scroll">
        <div className="smap-grid">
          <span />
          <div
            className={`smap-track${marketOpen ? '' : ' closed'}`}
            role="img"
            aria-label={`Trading sessions and killzones across the UTC day${session ? `; now ${session.name}` : ''}`}
          >
            {SESSIONS.map((s) => (
              <div
                key={s.name}
                data-tip={bandTitle(s)}
                className={`smap-band b-${s.name.split(' ')[0].toLowerCase()}${live(s) ? ' is-live' : ''}`}
                style={{ left: pct(s.start), width: pct(s.end - s.start) }}
              >
                {s.name}
              </div>
            ))}
            {KILLZONES.map((k) => (
              <div
                key={k.name}
                data-tip={bandTitle(k)}
                className={`smap-kz${live(k) ? ' is-live' : ''}`}
                style={{ left: pct(k.start), width: pct(k.end - k.start) }}
              >
                {k.name}
              </div>
            ))}
            <div className="smap-now" style={{ left: pct(hour) }}>
              <span className="smap-now-line" />
              <span
                className={`smap-now-pill${hour > 21 ? ' flip' : hour < 2 ? ' start' : ''}`}
              >
                {marketOpen ? `Now · ${session?.name ?? 'quiet'}` : 'Market closed'}
              </span>
            </div>
          </div>
        </div>
        <div className="smap-scales">
          <div className="smap-grid">
            <span className="smap-axis">UTC</span>
            <div className="smap-scale">
              {SCALE.slice(0, -1).map((h) => (
                <span key={h} style={{ left: pct(h) }}>
                  {utcHourAs(h, 'utc')}
                </span>
              ))}
            </div>
          </div>
          {label && (
            <div className="smap-grid">
              <span className="smap-axis">{label}</span>
              <div className="smap-scale">
                {SCALE.slice(0, -1).map((h) => (
                  <span key={h} style={{ left: pct(h) }}>
                    {utcHourAs(h, 'local')}
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
      <div className="smap-list" aria-label="Today's sessions in your time">
        {SESSIONS.map((s) => {
          const tz = showLocal ? 'local' : 'utc';
          return (
            <div key={s.name} className={`smap-li${live(s) ? ' is-live' : ''}`}>
              <i className={`sw b-${s.name.split(' ')[0].toLowerCase()}`} />
              <strong>
                {s.name}
                {live(s) ? ' · now' : ''}
              </strong>
              <span className="num">
                {utcHourAs(s.start, tz)}–{utcHourAs(s.end % 24, tz)}
              </span>
            </div>
          );
        })}
        <p>
          Killzones:{' '}
          {KILLZONES.map(
            (k) =>
              `${k.name.replace(' KZ', '')} ${utcHourAs(k.start, showLocal ? 'local' : 'utc')}–${utcHourAs(k.end, showLocal ? 'local' : 'utc')}`
          ).join(' · ')}
        </p>
      </div>
      {marketOpen ? (
        <div className="tile-row">
          <div className="stat-tile">
            <span>{killzone ? `${killzone.name} ends in` : 'Next killzone in'}</span>
            <strong className="num">
              {killzone
                ? duration((killzone.end - hour) * 3_600_000)
                : nextKz
                  ? duration(nextKz.inHours * 3_600_000)
                  : '—'}
            </strong>
            <em>
              {killzone
                ? `${session?.name ?? ''} session · highest-volume hours`
                : nextKz && nextKzStart
                  ? `${nextKz.name} · ${time(nextKzStart, timeZone)} ${tzLabel(timeZone)}`
                  : ''}
            </em>
          </div>
          <div className="stat-tile">
            <span>Next signal window in</span>
            <strong className="num">{duration(nextWindowMs)}</strong>
            <em>
              Opens {time(new Date(now + nextWindowMs), timeZone)} {tzLabel(timeZone)}
            </em>
          </div>
        </div>
      ) : (
        <p className="smap-note">
          Spot FX is closed from Friday 22:00 to Sunday 22:00 UTC. No intraday
          signals are published.
        </p>
      )}
    </section>
  );
}

export function ImpactBars({ impact }: { impact: Impact }) {
  const level = impact === 'HIGH' ? 3 : impact === 'MEDIUM' ? 2 : 1;
  return (
    <span
      className={`impact lvl-${level}`}
      title={`${impact.toLowerCase()} impact`}
    >
      <i />
      <i />
      <i />
      <span className="visually-hidden">{impact.toLowerCase()} impact</span>
    </span>
  );
}

export function EventRow({
  event,
  showDay = false,
}: {
  event: MarketEvent;
  showDay?: boolean;
}) {
  const { timeZone } = usePrefs();
  const now = useNow(60_000);
  const detail = [
    event.forecast ? `Fcst ${event.forecast}` : null,
    event.previousValue ? `Prev ${event.previousValue}` : null,
  ]
    .filter(Boolean)
    .join(' · ');
  const imp = event.impact.toLowerCase();
  return (
    <div className="ev-row">
      <span className="chip chip-plum">{event.currency}</span>
      <span className="ev-copy">
        <strong>{event.title}</strong>
        <span>{detail || 'No consensus published'}</span>
      </span>
      <span className="ev-end">
        <span className={`chip chip-impact-${imp}`}>{imp} impact</span>
        <span className="ev-when">
          <b className="num">
            {showDay ? `${dayDate(event.eventDate, timeZone)} ` : ''}
            {time(event.eventDate, timeZone)}
          </b>{' '}
          · {relative(event.eventDate, now)}
        </span>
      </span>
    </div>
  );
}

const OUTCOME_TIP: Record<OutcomeStatus, string> = {
  HIT: 'A win: the target traded before the stop (with TP1/TP2: TP1 at least, half booked there).',
  BREAKEVEN:
    'Reached +1R, the stop moved to entry, then price came back: closed for 0. Not a win or a loss.',
  MISSED: 'The stop traded before the target.',
  CLOSED_EARLY:
    'Exited on an H1 close with strong evidence against the trade. Counted in net pips, not the hit rate.',
  CANCELLED:
    'Withdrawn before entry because the setup broke. Never a trade; not scored.',
  EXPIRED:
    'The window ended with no target or stop (marked to the last price), or the entry was never reached.',
  PENDING: 'Still open: followed until its target or stop.',
};

const OUTCOME = {
  HIT: { label: 'Target', cls: 'chip-up' },
  MISSED: { label: 'Stopped', cls: 'chip-down' },
  CLOSED_EARLY: { label: 'Closed early', cls: 'chip-flat' },
  BREAKEVEN: { label: 'Breakeven', cls: 'chip-flat' },
  CANCELLED: { label: 'Cancelled', cls: 'chip-flat' },
  EXPIRED: { label: 'Expired', cls: 'chip-flat' },
  PENDING: { label: 'Open', cls: 'chip-plum' },
} as const;

export function OutcomeTag({ status }: { status: OutcomeStatus }) {
  const meta = OUTCOME[status];
  return (
    <span className={`chip ${meta.cls}`} data-tip={OUTCOME_TIP[status]}>
      {meta.label}
    </span>
  );
}

/**
 * Honest feed state: says exactly why there is no data and offers a forced
 * retry (rate-limited by the API) when that could help.
 */
export function FeedBanner() {
  const { data, error, retry, retrying } = useDashboard();
  const { timeZone } = usePrefs();
  if (!error && (!data || data.dataAvailable || data.marketStatus === 'CLOSED'))
    return null;

  const title = error
    ? 'The market feed is unreachable'
    : data?.liveDataEnabled
      ? 'Waiting on the data providers'
      : 'Live market data is not configured';
  const body = error
    ? error
    : data?.liveDataEnabled
      ? 'The providers have not returned usable data yet. The background job retries every 10 minutes; nothing simulated is shown in the meantime.'
      : 'Set LIVE_DATA_ENABLED=true and add the Twelve Data key to backend/.env, then restart the API.';

  return (
    <div className="alert" role="status">
      <Icon name="info" size={15} />
      <div>
        <strong>{title}</strong>
        <div>{body}</div>
        {data && !error && (
          <div className="faint" style={{ marginTop: 2, fontSize: 15 }}>
            Checked {time(data.generatedAt, timeZone)} {tzLabel(timeZone)}
          </div>
        )}
      </div>
      <button
        className="btn btn-secondary btn-sm alert-action"
        onClick={() => void retry()}
        disabled={retrying}
      >
        {retrying ? <Spinner size={13} /> : <Icon name="refresh" size={13} />}
        {retrying ? 'Retrying…' : 'Retry now'}
      </button>
    </div>
  );
}
