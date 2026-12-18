import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Icon } from '../components/Icon';
import { Wordmark } from '../components/ui/Brand';
import { SessionDial, liveSession, utcHour } from '../components/SessionDial';
import { cx, dialDark, eyebrow } from '../components/ui/tw';
import { useNow } from '../lib/format';

const CITIES = [
  { city: 'Tokyo', tz: 'Asia/Tokyo', start: 0, end: 7 },
  { city: 'London', tz: 'Europe/London', start: 7, end: 12 },
  { city: 'New York', tz: 'America/New_York', start: 12, end: 17 },
];

function cityTime(now: number, tz: string) {
  return new Intl.DateTimeFormat('en-GB', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
    timeZone: tz,
  }).format(now);
}

/** Sign-in panel: the live session on the dial, and the other two cities. */
function MarketPanel() {
  const now = useNow(30_000);
  const live = liveSession(now);
  const h = utcHour(now);
  const liveCity = live?.name === 'Asia' ? 'Tokyo' : live?.name;
  const others = CITIES.filter((c) => c.city !== liveCity);
  return (
    <div className="flex flex-col gap-12">
      <h1 className="max-w-[16ch] text-[38px] leading-[1.1] tracking-[-0.025em] text-white xl:text-[46px]">
        Welcome back. <span className="text-sky">Your call is waiting.</span>
      </h1>
      <div className="flex flex-wrap items-center gap-10">
        <div className={cx('relative', dialDark)}>
          <div aria-hidden="true" className="absolute -left-4 -top-4 h-1/2 w-1/2 bg-amber" />
          <div className="relative bg-plum-deep p-6">
            <SessionDial
              size={220}
              ring="#08090b"
              label={live ? `${liveCity} is live` : 'Between sessions'}
            />
          </div>
        </div>
        <div className="min-w-[200px] flex-1 divide-y divide-white/10 border-y border-white/10">
          {others.slice(0, 2).map((c) => (
            <div key={c.city} className="flex items-center justify-between gap-4 py-4">
              <span className="text-[14px] text-on-dark-2">
                <strong className="block font-semibold text-white">{c.city}</strong>
                {h >= c.end || h < c.start - 1
                  ? h >= c.end
                    ? 'Has clocked off'
                    : 'Fast asleep'
                  : 'Opens soon'}
              </span>
              <span className="font-mono text-[22px] font-semibold tabular-nums text-white">
                {cityTime(now, c.tz)}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

/** Sign-up panel: what a day with FXSignal looks like. */
function DayPanel() {
  const steps = [
    ['06:45', 'The plan lands', 'Direction, zone, stop and targets for each pair.'],
    ['09:12', 'You get a nudge', 'Price reaches the zone and a 15-minute close confirms.'],
    ['11:40', 'We keep score', 'Target or stop, the result goes on the public record.'],
  ];
  return (
    <div className="flex flex-col gap-12">
      <h1 className="max-w-[16ch] text-[38px] leading-[1.1] tracking-[-0.025em] text-white xl:text-[46px]">
        Your first call lands <span className="text-sky">before London opens.</span>
      </h1>
      <ol className="border-l border-white/15">
        {steps.map(([time, title, copy], i) => (
          <li key={time} className="relative pb-8 pl-8 last:pb-0">
            <span
              aria-hidden="true"
              className={cx(
                'absolute -left-[5px] top-1.5 size-[9px]',
                i === steps.length - 1 ? 'bg-amber' : 'bg-white/40'
              )}
            />
            <span className="font-mono text-[12px] font-semibold tracking-[0.08em] text-sky">{time}</span>
            <strong className="mt-1 block text-[17px] font-semibold text-white">{title}</strong>
            <p className="mt-1 text-[14px] leading-[1.55] text-on-dark-3">{copy}</p>
          </li>
        ))}
      </ol>
    </div>
  );
}

export function AuthLayout({
  title,
  subtitle,
  children,
  footer,
  variant = 'login',
}: {
  title: string;
  subtitle: ReactNode;
  children: ReactNode;
  footer: ReactNode;
  variant?: 'login' | 'signup';
}) {
  return (
    <div className="grid min-h-screen bg-white lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)]">
      <section
        aria-label={variant === 'login' ? 'Market right now' : 'What you get'}
        className="relative hidden overflow-hidden bg-plum px-12 py-12 text-white lg:flex lg:flex-col xl:px-20"
      >
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-[linear-gradient(rgba(255,255,255,0.035)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,0.035)_1px,transparent_1px)] bg-[size:56px_56px]"
        />
        <div aria-hidden="true" className="absolute inset-x-0 top-0 h-1 bg-amber" />
        <Link to="/" aria-label="FXSignal home" className="relative inline-flex self-start">
          <Wordmark />
        </Link>
        <div className="relative my-auto py-16">
          {variant === 'login' ? <MarketPanel /> : <DayPanel />}
        </div>
        <p className="relative flex items-center gap-2 text-[12.5px] text-on-dark-3">
          <Icon name="shield" size={14} />
          Every call is scored in public, hits and misses alike.
        </p>
      </section>

      <main className="flex flex-col">
        <div className="flex h-[76px] items-center justify-between border-b border-line px-6 sm:px-10">
          <Link to="/" aria-label="FXSignal home" className="inline-flex lg:hidden">
            <Wordmark tone="light" tagline={false} />
          </Link>
          <Link
            to="/"
            className="ml-auto inline-flex items-center gap-2 text-[13.5px] font-medium text-ink-3 hover:text-ink"
          >
            <Icon name="arrowLeft" size={14} /> Back to site
          </Link>
        </div>
        <div className="flex flex-1 items-center justify-center px-6 py-14 sm:px-10">
          <div className="w-full max-w-[420px]">
            <span className={cx(eyebrow, 'text-cobalt')}>
              {variant === 'login' ? 'Member access' : 'Free account'}
            </span>
            <h2 className="mt-3 text-[32px] leading-[1.15] tracking-[-0.02em] text-ink">{title}</h2>
            <p className="mt-3 text-[15.5px] leading-[1.6] text-ink-3">{subtitle}</p>
            <div className="mt-9">{children}</div>
            <div className="mt-8 border-t border-line pt-6 text-[14.5px] text-ink-3">{footer}</div>
          </div>
        </div>
        <p className="border-t border-line px-6 py-5 text-center text-[12.5px] text-ink-4 sm:px-10">
          Market context for research and education. Not financial advice.
        </p>
      </main>
    </div>
  );
}
