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
import { cx } from './ui/tw';

/** Session colours on the map (bands) and the mobile list (swatches). */
const BAND: Record<string, string> = {
  asia: 'bg-ink-2 text-paper',
  london: 'bg-cobalt text-white',
  new: 'bg-cobalt-bright text-white',
  no: 'border-r-0 bg-paper-3 text-ink-3',
};
const SWATCH: Record<string, string> = {
  asia: 'bg-ink-2',
  london: 'bg-cobalt',
  new: 'bg-cobalt-bright',
  no: 'bg-paper-3',
};
const key = (name: string) => name.split(' ')[0].toLowerCase();
const smapGrid = 'grid grid-cols-[56px_minmax(0,1fr)] items-center gap-3';
const smapAxis = 'font-mono text-[10.5px] font-bold uppercase tracking-[0.08em] text-ink-3';
const smapScale = 'relative h-5 font-mono text-[10.5px] text-ink-4 [&>span]:absolute [&>span]:-translate-x-1/2 [&>span]:whitespace-nowrap [&>span:first-child]:translate-x-0';
const tile = 'grid min-w-0 gap-[3px] bg-paper-2 px-3.5 py-3 max-[760px]:p-3.5';
const tileLabel = 'font-mono text-[10px] font-semibold uppercase tracking-[0.1em] text-ink-3';
const tileValue = 'font-mono text-[20px] font-semibold leading-[1.15] tracking-[-0.03em] tabular-nums text-ink max-[760px]:text-[22px]';
const tileNote = 'text-[11.5px] not-italic text-ink-3';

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
    <section className="card">
      <div className="card-row-head [&_p]:max-w-[68ch] max-[760px]:[&_p]:hidden">
        <div>
          <h2>Session map</h2>
          <p>
            Today in UTC
            {showLocal ? ` with ${tzLabel('local')} below` : ''}, signals at
            Asia {utcHourAs(0, showLocal ? 'local' : 'utc')}, London{' '}
            {utcHourAs(7, showLocal ? 'local' : 'utc')}, New York{' '}
            {utcHourAs(12, showLocal ? 'local' : 'utc')}
            {showLocal ? ` ${tzLabel('local')}` : ' UTC'}, none after{' '}
            {utcHourAs(17, showLocal ? 'local' : 'utc')}
          </p>
        </div>
        <div
          className="flex items-center gap-3.5 font-mono text-[10.5px] font-semibold uppercase tracking-[0.06em] text-ink-3 max-[760px]:hidden"
          aria-hidden="true"
        >
          <span className="inline-flex items-center gap-1.5"><i className="inline-block h-[9px] w-3.5 bg-cobalt" /> Session</span>
          <span className="inline-flex items-center gap-1.5"><i className="inline-block h-[9px] w-3.5 bg-ink" /> Killzone</span>
        </div>
      </div>
      <div className="flex flex-col gap-1.5 overflow-x-auto max-[760px]:hidden">
        <div className={cx(smapGrid, 'min-w-[640px]')}>
          <span />
          <div
            className="relative h-[146px] bg-paper-2 shadow-[inset_0_0_0_1px_rgba(17,19,24,0.05)]"
            role="img"
            aria-label={`Trading sessions and killzones across the UTC day${session ? `; now ${session.name}` : ''}`}
          >
            {SESSIONS.map((s) => (
              <div
                key={s.name}
                data-tip={bandTitle(s)}
                className={cx(
                  'absolute top-0 h-[66px] overflow-hidden text-ellipsis whitespace-nowrap border-r-[3px] border-sheet px-3 py-3 font-mono text-[11px] font-bold uppercase tracking-[0.04em]',
                  live(s) ? 'bg-amber text-white' : BAND[key(s.name)],
                  !marketOpen && 'opacity-45'
                )}
                style={{ left: pct(s.start), width: pct(s.end - s.start) }}
              >
                {s.name}
              </div>
            ))}
            {KILLZONES.map((k) => (
              <div
                key={k.name}
                data-tip={bandTitle(k)}
                className={cx(
                  'absolute top-[74px] flex h-[30px] items-center overflow-hidden text-ellipsis whitespace-nowrap bg-ink px-[9px] font-mono text-[10px] font-bold tracking-[0.04em] text-sky',
                  live(k) && 'shadow-[0_0_0_2px_var(--color-amber)]',
                  !marketOpen && 'opacity-45'
                )}
                style={{ left: pct(k.start), width: pct(k.end - k.start) }}
              >
                {k.name}
              </div>
            ))}
            <div className="absolute inset-y-0 z-[2] w-0" style={{ left: pct(hour) }}>
              <span className="absolute -left-px -top-1.5 h-[138px] w-0.5 bg-ink before:absolute before:-left-[3px] before:-top-[3px] before:size-2 before:rounded-full before:bg-amber before:shadow-[0_0_0_2px_var(--color-ink)] before:content-['']" />
              <span
                className={cx(
                  'absolute left-0 top-[112px] whitespace-nowrap bg-ink px-2 py-[3px] font-mono text-[10px] font-semibold tracking-[0.04em] text-paper',
                  hour > 21 ? '-translate-x-full' : hour < 2 ? 'translate-x-0' : '-translate-x-1/2'
                )}
              >
                {marketOpen ? `Now, ${session?.name ?? 'quiet'}` : 'Market closed'}
              </span>
            </div>
          </div>
        </div>
        <div className="flex min-w-[640px] flex-col gap-1.5">
          <div className={smapGrid}>
            <span className={smapAxis}>UTC</span>
            <div className={smapScale}>
              {SCALE.slice(0, -1).map((h) => (
                <span key={h} style={{ left: pct(h) }}>
                  {utcHourAs(h, 'utc')}
                </span>
              ))}
            </div>
          </div>
          {label && (
            <div className={smapGrid}>
              <span className={smapAxis}>{label}</span>
              <div className={smapScale}>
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
      <div className="hidden flex-col gap-1 max-[760px]:flex" aria-label="Today's sessions in your time">
        {SESSIONS.map((s) => {
          const tz = showLocal ? 'local' : 'utc';
          return (
            <div
              key={s.name}
              className={cx(
                'grid grid-cols-[14px_minmax(0,1fr)_auto] items-center gap-3 px-3 py-2.5 text-[13.5px]',
                live(s) ? 'bg-amber-tint text-ink' : 'text-ink-2'
              )}
            >
              <i className={cx('size-3.5', live(s) ? 'bg-amber' : SWATCH[key(s.name)])} />
              <strong className="font-semibold text-ink">
                {s.name}
                {live(s) ? ', now' : ''}
              </strong>
              <span className="num text-[12.5px] text-ink-3">
                {utcHourAs(s.start, tz)}–{utcHourAs(s.end % 24, tz)}
              </span>
            </div>
          );
        })}
        <p className="px-3 pt-1.5 text-[12px] text-ink-3">
          Killzones:{' '}
          {KILLZONES.map(
            (k) =>
              `${k.name.replace(' KZ', '')} ${utcHourAs(k.start, showLocal ? 'local' : 'utc')}–${utcHourAs(k.end, showLocal ? 'local' : 'utc')}`
          ).join(', ')}
        </p>
      </div>
      {marketOpen ? (
        <div className="grid grid-cols-[repeat(auto-fit,minmax(200px,1fr))] gap-2.5 max-[760px]:grid-cols-2">
          <div className={tile}>
            <span className={tileLabel}>{killzone ? `${killzone.name} ends in` : 'Next killzone in'}</span>
            <strong className={tileValue}>
              {killzone
                ? duration((killzone.end - hour) * 3_600_000)
                : nextKz
                  ? duration(nextKz.inHours * 3_600_000)
                  : '—'}
            </strong>
            <em className={tileNote}>
              {killzone
                ? `${session?.name ?? ''} session, highest-volume hours`
                : nextKz && nextKzStart
                  ? `${nextKz.name}, ${time(nextKzStart, timeZone)} ${tzLabel(timeZone)}`
                  : ''}
            </em>
          </div>
          <div className={tile}>
            <span className={tileLabel}>Next signal window in</span>
            <strong className={tileValue}>{duration(nextWindowMs)}</strong>
            <em className={tileNote}>
              Opens {time(new Date(now + nextWindowMs), timeZone)} {tzLabel(timeZone)}
            </em>
          </div>
        </div>
      ) : (
        <p className="text-[12.5px] leading-[1.5] text-ink-3">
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
    <span className="inline-flex items-end gap-0.5" title={`${impact.toLowerCase()} impact`}>
      {[6, 9, 12].map((h, i) => (
        <i
          key={h}
          className={cx(
            'w-[3px]',
            level === 3 ? 'bg-vermilion' : i < level ? 'bg-ink-2' : 'bg-[var(--surface-3)]'
          )}
          style={{ height: h }}
        />
      ))}
      <span className="sr-only">{impact.toLowerCase()} impact</span>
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
    .join(', ');
  const imp = event.impact.toLowerCase();
  return (
    <div className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 px-0.5 py-3 text-ink max-[760px]:grid-cols-[auto_minmax(0,1fr)] [&+&]:border-t [&+&]:border-line">
      <span className="chip chip-plum text-[11px]">{event.currency}</span>
      <span className="flex min-w-0 flex-col gap-0.5">
        <strong className="text-[14px] font-semibold leading-[1.3] text-ink">{event.title}</strong>
        <span className="text-[12.5px] leading-[1.4] text-ink-3">{detail || 'No consensus published'}</span>
      </span>
      <span className="flex flex-col items-end gap-[3px] text-right max-[760px]:col-start-2 max-[760px]:flex-row max-[760px]:flex-wrap max-[760px]:items-center max-[760px]:justify-start">
        <span className={`chip chip-impact-${imp} text-[11px]`}>{imp} impact</span>
        <span className="whitespace-nowrap font-mono text-[11px] text-ink-3">
          <b className="num font-semibold text-ink">
            {showDay ? `${dayDate(event.eventDate, timeZone)} ` : ''}
            {time(event.eventDate, timeZone)}
          </b>{' '}
          {relative(event.eventDate, now)}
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
