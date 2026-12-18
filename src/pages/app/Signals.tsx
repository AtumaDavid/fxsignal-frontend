import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { FeedBanner } from '../../components/Market';
import { GuardrailBanner } from '../../components/Guardrails';
import { NewsBanner } from '../../components/NewsBanner';
import { Icon } from '../../components/Icon';
import { isTradeable } from '../../components/PlanParts';
import { Empty } from '../../components/ui/Empty';
import { page } from '../../components/ui/page';
import { cx } from '../../components/ui/tw';
import { useDashboard } from '../../lib/dashboard';
import {
  callLabel,
  dayDate,
  directionTone,
  duration,
  price,
  signedPips,
  time,
  tzLabel,
  useNow,
} from '../../lib/format';
import { nextStep } from '../../lib/nextStep';
import { usePrefs } from '../../lib/prefs';
import type { Prediction } from '../../lib/types';
import { lastPrice } from './Overview';

/** One line of status: live pips once filled, the outcome once closed, else the next step. */
function status(p: Prediction): { text: string; tone: 'up' | 'down' | 'live' | 'plain' } {
  const live = p.live;
  if (live?.state === 'target') return { text: 'Closed in profit', tone: 'up' };
  if (live?.state === 'stopped') return { text: 'Stopped out', tone: 'down' };
  if (live?.state === 'running' && live.pips !== null)
    return {
      text: `Running ${signedPips(live.pips)}p`,
      tone: live.pips > 0 ? 'up' : live.pips < 0 ? 'down' : 'live',
    };
  return { text: nextStep(p).title, tone: 'plain' };
}

const STATUS_TONE = {
  up: 'text-cobalt-deep',
  down: 'text-vermilion-deep',
  live: 'text-amber-deep',
  plain: 'text-ink',
};

/** Running trades first, then signals still waiting, then stand-asides. */
function rank(p: Prediction) {
  if (p.live?.state === 'running') return 0;
  if (isTradeable(p)) return 1;
  return 2;
}

/** Stop-to-target progress, −100 at the stop and +100 at the final target. */
function ProgressBar({ value }: { value: number }) {
  const v = Math.max(-100, Math.min(100, value));
  return (
    <span className="relative block h-1.5 w-full bg-paper-3" aria-hidden="true">
      <span className="absolute inset-y-[-3px] left-1/2 w-px bg-ink-4" />
      <span
        className={cx('absolute inset-y-0', v >= 0 ? 'left-1/2 bg-cobalt' : 'right-1/2 bg-vermilion')}
        style={{ width: `${Math.abs(v) / 2}%` }}
      />
    </span>
  );
}

const fig = 'flex min-w-0 flex-col gap-0.5';
const figLabel = 'font-mono text-[10px] font-semibold uppercase tracking-[0.08em] text-ink-3';
const figValue = 'num font-mono text-[13.5px] font-semibold text-ink';

function SignalRow({ p, last, earlier }: { p: Prediction; last: number | null; earlier?: boolean }) {
  const { timeZone } = usePrefs();
  const now = useNow();
  const s = status(p);
  const tradeable = isTradeable(p);
  const pair = p.pairCode;
  const progress = p.live?.state === 'running' ? p.live.progress : null;
  const expires = new Date(p.expiresAt).getTime();
  const sub = earlier
    ? `From the ${dayDate(p.validFrom, timeZone)} ${time(p.validFrom, timeZone)} window`
    : expires > now
      ? `${p.session} window, ${duration(expires - now)} left`
      : `${p.session} window, closed`;

  return (
    <Link
      to={`/app/plan/${p.id}`}
      className={cx(
        'group grid items-center gap-x-6 gap-y-3 border border-line border-l-[3px] bg-sheet px-5 py-4 text-ink no-underline transition-colors hover:border-line-strong hover:bg-paper-2',
        'grid-cols-[minmax(150px,200px)_minmax(0,1fr)_minmax(0,1.3fr)_minmax(110px,auto)_20px]',
        'max-[1100px]:grid-cols-[minmax(140px,180px)_minmax(0,1fr)_minmax(100px,auto)_20px]',
        'max-[640px]:grid-cols-[minmax(0,1fr)_auto] max-[640px]:px-4',
        p.live?.state === 'running'
          ? 'border-l-amber'
          : tradeable
            ? 'border-l-ink'
            : 'border-l-line-strong'
      )}
    >
      {/* Pair and call */}
      <span className="flex min-w-0 items-center gap-2.5">
        <strong className="font-mono text-[17px] font-semibold tracking-[-0.02em]">{pair}</strong>
        <span className={`tag tag-${directionTone(p.direction)}`}>{callLabel(p)}</span>
      </span>

      {/* Status */}
      <span className="flex min-w-0 flex-col gap-1 max-[640px]:col-span-full max-[640px]:row-start-2">
        <span className={cx('text-[14px] font-semibold leading-[1.3]', STATUS_TONE[s.tone])}>{s.text}</span>
        <span className="text-[12px] text-ink-3">{sub}</span>
        {progress !== null && (
          <span className="mt-1 block max-w-[240px]">
            <ProgressBar value={progress} />
          </span>
        )}
      </span>

      {/* Levels at a glance (hidden on tablet and phone; the plan page has them all) */}
      {tradeable ? (
        <span className="grid grid-cols-3 gap-4 max-[1100px]:hidden">
          <span className={fig}>
            <span className={figLabel}>Entry</span>
            <span className={figValue}>
              {price(pair, p.entryLow)}–{price(pair, p.entryHigh).slice(-3)}
            </span>
          </span>
          <span className={fig}>
            <span className={cx(figLabel, 'text-vermilion-deep')}>Stop</span>
            <span className={figValue}>{price(pair, p.live?.stopNow ?? p.invalidationPrice)}</span>
          </span>
          <span className={fig}>
            <span className={cx(figLabel, 'text-cobalt-deep')}>Target</span>
            <span className={figValue}>{price(pair, p.target3Price ?? p.targetPrice)}</span>
          </span>
        </span>
      ) : (
        <span className="text-[12.5px] text-ink-3 max-[1100px]:hidden">No levels: standing aside this window</span>
      )}

      {/* Last price */}
      <span className="flex flex-col items-end gap-0.5 text-right max-[640px]:col-start-2 max-[640px]:row-start-1">
        <span className={cx(figLabel, 'max-[640px]:hidden')}>Last</span>
        <span className="num font-mono text-[15px] font-semibold">{last === null ? '—' : price(pair, last)}</span>
      </span>

      <Icon
        name="arrowRight"
        size={18}
        className="text-ink-4 transition-transform group-hover:translate-x-0.5 group-hover:text-ink max-[640px]:hidden"
      />
    </Link>
  );
}

function Section({ title, note, count, children }: { title: string; note: string; count: number; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-2.5">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 className="font-display text-[22px] font-medium tracking-[-0.02em] text-ink">{title}</h2>
        <span className="text-[12.5px] text-ink-3">
          {note} · <span className="num font-semibold text-ink">{count}</span>
        </span>
      </div>
      <div className="flex flex-col gap-2">{children}</div>
    </section>
  );
}

export default function Signals() {
  const { data, loading } = useDashboard();
  const { timeZone } = usePrefs();
  const open = data?.marketStatus === 'OPEN';
  const current = [...(data?.predictions ?? [])].sort((a, b) => rank(a) - rank(b));
  const earlier = data?.openTrades ?? [];

  return (
    <div className="flex flex-col gap-6 max-[760px]:gap-[18px]">
      <header className={page.head}>
        <h1>Signals</h1>
        <p>
          Every signal in the current window and every trade still running. Open one for its levels, chart, position
          size and reasoning.
        </p>
      </header>

      <div className="stack">
        <FeedBanner />
        <GuardrailBanner />
        {open && <NewsBanner />}
      </div>

      {loading && !data ? (
        <div className="flex flex-col gap-2">
          {[0, 1].map((i) => (
            <div key={i} className="skeleton" style={{ height: 84 }} />
          ))}
        </div>
      ) : (
        <>
          {!open ? (
            <div className="panel">
              <Empty
                icon="layers"
                title="No intraday signals over the weekend"
                action={
                  <Link to="/app/outlook" className="btn btn-secondary">
                    Open the week-ahead outlook
                  </Link>
                }
              >
                Spot FX is closed from Friday 22:00 to Sunday 22:00 UTC. The first window of the week is published at
                the Sunday open.
              </Empty>
            </div>
          ) : current.length > 0 ? (
            <Section
              title="This window"
              note={
                data?.stats.nextRefresh
                  ? `Next signals at ${time(data.stats.nextRefresh, timeZone)} ${tzLabel(timeZone)}`
                  : 'Current session'
              }
              count={current.length}
            >
              {current.map((p) => (
                <SignalRow key={p.id} p={p} last={lastPrice(data, p.pairCode)} />
              ))}
            </Section>
          ) : (
            <div className="panel">
              <Empty icon="signal" title="No signal for this window yet">
                Nothing is published until real market data is available for the window.
              </Empty>
            </div>
          )}

          {earlier.length > 0 && (
            <Section
              title="Still running from earlier"
              note="Followed until target or stop, closed at the Friday close"
              count={earlier.length}
            >
              {earlier.map((p) => (
                <SignalRow key={p.id} p={p} last={p.live?.lastPrice ?? lastPrice(data, p.pairCode)} earlier />
              ))}
            </Section>
          )}
        </>
      )}
    </div>
  );
}
