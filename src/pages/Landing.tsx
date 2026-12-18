import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Icon } from '../components/Icon';
import { SignalTicket } from '../components/SignalTicket';
import { SessionDial, utcHour } from '../components/SessionDial';
import { Wordmark } from '../components/ui/Brand';
import { btn, container, cx, dialDark, eyebrow, ruleUnder } from '../components/ui/tw';
import { getPublicTrackRecord } from '../lib/api';
import { useAuth } from '../lib/auth';
import { duration, signedPips, useNow } from '../lib/format';
import type { Prediction, PublicTrackRecord } from '../lib/types';

const NAV = [
  { href: '/track-record', label: 'Track record' },
  { href: '/#method', label: 'Method' },
  { href: '/#anatomy', label: 'The signal' },
  { href: '/#pricing', label: 'Pricing' },
  { href: '/#faq', label: 'FAQ' },
];

/** Illustrative tickets for the product frame — clearly labelled as such. */
function useExampleSignals(): Prediction[] {
  return useMemo(() => {
    const now = Date.now();
    const windowStart = Math.floor(now / 21_600_000) * 21_600_000;
    const base = {
      windowKey: 'example',
      engine: 'RULE_BASED' as const,
      modelName: null,
      rationale: '',
      factors: [],
      session: 'London',
      playbook: null,
      validFrom: new Date(windowStart).toISOString(),
      expiresAt: new Date(windowStart + 21_600_000).toISOString(),
      createdAt: new Date(windowStart).toISOString(),
      outcome: null,
    };
    return [
      {
        ...base,
        id: 'ex-1',
        pairCode: 'EUR/USD',
        direction: 'SHORT',
        confidence: 64,
        entryLow: 1.1249,
        entryHigh: 1.1261,
        targetPrice: 1.12,
        invalidationPrice: 1.128,
        stopPips: 25,
        targetPips: 55,
        riskReward: 2.2,
        atrPips: 18.4,
        timeframeBias: [
          { timeframe: 'DAILY', bias: 'BEARISH', score: -74 },
          { timeframe: 'H4', bias: 'BEARISH', score: -71 },
          { timeframe: 'H1', bias: 'BEARISH', score: -54 },
          { timeframe: 'M15', bias: 'BEARISH', score: -38 },
        ],
      },
      {
        ...base,
        id: 'ex-2',
        pairCode: 'USD/JPY',
        direction: 'LONG',
        engine: 'DEEPSEEK',
        confidence: 58,
        entryLow: 157.74,
        entryHigh: 157.88,
        targetPrice: 158.43,
        invalidationPrice: 157.53,
        stopPips: 28,
        targetPips: 62,
        riskReward: 2.21,
        atrPips: 21.7,
        timeframeBias: [
          { timeframe: 'DAILY', bias: 'BULLISH', score: 36 },
          { timeframe: 'H4', bias: 'BULLISH', score: 48 },
          { timeframe: 'H1', bias: 'BULLISH', score: 37 },
          { timeframe: 'M15', bias: 'BULLISH', score: 44 },
        ],
      },
    ];
  }, []);
}

/* ---------------------------------------------------------------------------
   Header
   ------------------------------------------------------------------------ */

/** Thin blue strip above the nav: the one line worth saying site-wide. */
function AnnouncementBar() {
  return (
    <div className="bg-amber text-white">
      <div className={cx(container, 'flex h-10 items-center justify-center gap-3 text-[13px]')}>
        <span className="hidden font-mono text-[10.5px] font-bold uppercase tracking-[0.16em] sm:inline">
          Public record
        </span>
        <span className="hidden h-3.5 w-px bg-white/40 sm:inline-block" />
        <Link
          to="/track-record"
          className="inline-flex items-center gap-2 font-medium text-white hover:text-white hover:underline"
        >
          <span className="truncate">
            <span className="sm:hidden">Every call is scored in public</span>
            <span className="hidden sm:inline">Every call, hit or miss, is scored against the price path</span>
          </span>
          <Icon name="arrowRight" size={14} />
        </Link>
      </div>
    </div>
  );
}

/**
 * The public pages' graphite header band: brand, section links and sign-in
 * on top, then whatever hero the page passes in.
 */
export function SiteHeader({
  active,
  children,
}: {
  active?: string;
  children?: ReactNode;
}) {
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  return (
    <header className="relative bg-plum text-white">
      <AnnouncementBar />
      <nav
        aria-label="Main"
        className="sticky top-0 z-50 border-b border-white/10 bg-plum/95 backdrop-blur"
      >
        <div className={cx(container, 'flex h-[68px] items-center gap-4 sm:h-[76px] lg:gap-8')}>
          <Link to="/" aria-label="FXSignal home" className="inline-flex">
            <Wordmark />
          </Link>
          <div className="hidden flex-1 items-center justify-center gap-1 lg:flex">
            {NAV.map((item) => (
              <a
                key={item.href}
                href={item.href}
                className={cx(
                  'relative px-3.5 py-2 text-[14px] font-medium transition-colors hover:text-white',
                  "after:absolute after:inset-x-3.5 after:-bottom-[26px] after:h-[3px] after:bg-amber after:transition-opacity after:content-['']",
                  active === item.href
                    ? 'text-white after:opacity-100'
                    : 'text-on-dark-2 after:opacity-0 hover:after:opacity-100'
                )}
              >
                {item.label}
              </a>
            ))}
          </div>
          <div className="ml-auto flex items-center gap-2 lg:ml-0">
            {user ? (
              <Link to="/app" className={cx(btn.md, btn.accent)}>
                Open dashboard
              </Link>
            ) : (
              <>
                <Link
                  to="/login"
                  className="hidden h-11 items-center px-4 text-[14px] font-semibold text-on-dark-2 hover:text-white sm:inline-flex"
                >
                  Sign in
                </Link>
                <Link to="/register" className={cx(btn.md, btn.accent, 'px-4 sm:px-5')}>
                  <span className="sm:hidden">Sign up</span>
                  <span className="hidden sm:inline">Create free account</span>
                </Link>
              </>
            )}
            <button
              className="grid size-11 place-items-center border border-white/20 text-white hover:bg-white/10 lg:hidden"
              aria-label={open ? 'Close menu' : 'Open menu'}
              aria-expanded={open}
              onClick={() => setOpen((v) => !v)}
            >
              <Icon name={open ? 'close' : 'menu'} size={20} />
            </button>
          </div>
        </div>
        {open && (
          <div className="border-t border-white/10 bg-plum-deep lg:hidden">
            <div className={cx(container, 'flex flex-col py-2')}>
              {NAV.map((item) => (
                <a
                  key={item.href}
                  href={item.href}
                  onClick={() => setOpen(false)}
                  className="flex h-12 items-center justify-between border-b border-white/10 text-[15px] font-medium text-on-dark-2 last:border-0 hover:text-white"
                >
                  {item.label}
                  <Icon name="arrowRight" size={16} />
                </a>
              ))}
              {!user && (
                <Link
                  to="/login"
                  className="flex h-12 items-center text-[15px] font-semibold text-sky hover:text-sky"
                >
                  Sign in
                </Link>
              )}
            </div>
          </div>
        )}
      </nav>
      {children}
    </header>
  );
}

/** Kept for older imports: the header band with no hero. */
export function Nav() {
  return <SiteHeader />;
}

/* ---------------------------------------------------------------------------
   Hero
   ------------------------------------------------------------------------ */

const CITY_SESSIONS = [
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

/** Decorative chart grid and price path behind the hero copy. */
function HeroBackdrop() {
  return (
    <svg
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 h-full w-full"
      preserveAspectRatio="none"
      viewBox="0 0 1200 600"
    >
      <defs>
        <pattern id="hero-grid" width="60" height="60" patternUnits="userSpaceOnUse">
          <path d="M60 0H0V60" fill="none" stroke="rgba(255,255,255,0.05)" strokeWidth="1" />
        </pattern>
        <linearGradient id="hero-fade" x1="0" x2="1">
          <stop offset="0" stopColor="#0f1115" stopOpacity="1" />
          <stop offset="0.55" stopColor="#0f1115" stopOpacity="0.6" />
          <stop offset="1" stopColor="#0f1115" stopOpacity="0" />
        </linearGradient>
      </defs>
      <rect width="1200" height="600" fill="url(#hero-grid)" />
      <polyline
        fill="none"
        stroke="rgba(74,114,255,0.55)"
        strokeWidth="2"
        points="0,470 80,455 140,480 210,430 280,445 350,380 410,400 480,340 560,365 620,300 700,320 760,250 840,280 900,210 980,235 1060,160 1120,185 1200,120"
      />
      <polyline
        fill="none"
        stroke="rgba(138,166,255,0.16)"
        strokeWidth="1.5"
        points="0,520 90,505 170,515 240,480 330,495 400,450 470,470 560,420 640,440 720,390 800,410 880,350 960,370 1040,320 1120,335 1200,280"
      />
      <rect width="1200" height="600" fill="url(#hero-fade)" />
    </svg>
  );
}

function SessionStrip() {
  const now = useNow(30_000);
  const h = utcHour(now);
  return (
    <div className="relative border-t border-white/10 bg-plum-deep/60">
      <div className={cx(container, 'grid grid-cols-1 divide-y divide-white/10 sm:grid-cols-3 sm:divide-x sm:divide-y-0')}>
        {CITY_SESSIONS.map((s) => {
          const live = h >= s.start && h < s.end;
          const until = ((s.start - h + 24) % 24) * 3_600_000;
          const status = live
            ? h - s.start < 2
              ? 'Live — the open'
              : 'Live — late session'
            : h < s.start
              ? `Opens in ${duration(until)}`
              : 'Clocked off';
          return (
            <div
              key={s.city}
              className="flex items-center gap-4 py-5 sm:px-6 sm:first:pl-0"
            >
              <span
                className={cx(
                  'font-mono text-[26px] font-semibold tracking-[-0.03em] tabular-nums',
                  live ? 'text-sky' : 'text-white'
                )}
              >
                {cityTime(now, s.tz)}
              </span>
              <span className="flex flex-col">
                <span className="text-[14px] font-semibold text-white">{s.city}</span>
                <span className="flex items-center gap-2 text-[12.5px] text-on-dark-3">
                  {live && <span className="size-1.5 rounded-full bg-amber" />}
                  {status}
                </span>
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function Hero() {
  return (
    <SiteHeader>
      <div className="relative overflow-hidden">
        <HeroBackdrop />
        <div
          className={cx(
            container,
            'relative grid items-center gap-14 py-16 md:py-24 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]'
          )}
        >
          <div>
            <span className={cx(eyebrow, 'inline-flex items-center gap-3 text-sky')}>
              <span className="h-px w-8 bg-amber" />
              EUR/USD · USD/JPY · Every session
            </span>
            <h1 className="mt-6 max-w-[15ch] text-[40px] font-semibold leading-[1.08] tracking-[-0.025em] text-white sm:text-[52px] lg:text-[60px]">
              Intraday FX reads with the levels written down and{' '}
              <span className="text-sky">the results kept.</span>
            </h1>
            <p className="mt-6 max-w-[58ch] text-[17px] leading-[1.65] text-on-dark-2">
              FXSignal takes direction from the daily and 4-hour charts, executes
              on the 1-hour and confirms on the 15-minute, then publishes one
              call per window: direction, entry zone, stop, three targets and the
              reasoning. When the window closes, the call is replayed against the
              price path and goes into a public track record.
            </p>
            <div className="mt-9 flex flex-wrap gap-3">
              <Link to="/register" className={cx(btn.lg, btn.accent)}>
                Create a free account
                <Icon name="arrowRight" size={16} />
              </Link>
              <a href="#method" className={cx(btn.lg, btn.ghostDark)}>
                How signals are made
              </a>
            </div>
            <p className="mt-5 text-[13px] text-on-dark-3">
              Free plan includes every signal. No card required.
            </p>
          </div>
          <div className="relative mx-auto hidden md:block">
            {/* Offset blue block behind the dial — the brand's framing device. */}
            <div className="absolute -right-5 -top-5 h-[62%] w-[62%] bg-amber" aria-hidden="true" />
            <div className={cx('relative border border-white/10 bg-plum-deep p-8', dialDark)}>
              <SessionDial size={320} ring="#08090b" />
              <div className="mt-6 flex items-center justify-between border-t border-white/10 pt-4">
                <span className={cx(eyebrow, 'text-on-dark-3')}>Session clock · UTC</span>
                <span className="inline-flex items-center gap-2 font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-sky">
                  <span className="size-1.5 animate-ledger-live rounded-full bg-amber" />
                  Live
                </span>
              </div>
            </div>
          </div>
        </div>
        <SessionStrip />
      </div>
    </SiteHeader>
  );
}

/* ---------------------------------------------------------------------------
   Sections
   ------------------------------------------------------------------------ */

function SectionHead({
  kicker,
  title,
  copy,
  dark,
  center,
  action,
}: {
  kicker?: string;
  title: ReactNode;
  copy?: string;
  dark?: boolean;
  center?: boolean;
  action?: ReactNode;
}) {
  return (
    <div
      className={cx(
        'mb-12 flex flex-col gap-6 md:flex-row md:items-end md:justify-between',
        center && 'items-center text-center md:flex-col md:items-center'
      )}
    >
      <div className={cx('max-w-[720px]', center && 'mx-auto')}>
        {kicker && (
          <span className={cx(eyebrow, 'mb-4 block', dark ? 'text-sky' : 'text-cobalt')}>
            {kicker}
          </span>
        )}
        <h2
          className={cx(
            ruleUnder,
            'text-[30px] leading-[1.15] tracking-[-0.02em] sm:text-[38px]',
            center && 'after:left-1/2 after:-translate-x-1/2',
            dark ? 'text-white' : 'text-ink'
          )}
        >
          {title}
        </h2>
        {copy && (
          <p
            className={cx(
              'mt-5 text-[16.5px] leading-[1.65]',
              dark ? 'text-on-dark-2' : 'text-ink-3'
            )}
          >
            {copy}
          </p>
        )}
      </div>
      {action}
    </div>
  );
}

function Coverage() {
  const examples = useExampleSignals();
  const windows = [
    ['Asia', '00:00', '07:00'],
    ['London', '07:00', '12:00'],
    ['New York', '12:00', '17:00'],
  ];
  return (
    <section className="bg-white py-20 md:py-28" aria-label="What is covered">
      <div className={container}>
        <SectionHead
          kicker="Coverage"
          title={
            <>
              Two pairs. Three windows. <span className="text-cobalt">Nothing else.</span>
            </>
          }
          copy="Each pair is read on four timeframes, and every call is replayed against 15-minute candles afterwards. Hits and misses are both kept."
          action={
            <span className="inline-flex h-8 items-center border border-line-strong px-3 font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-ink-3">
              Illustrative data
            </span>
          }
        />
        <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_320px]">
          <div className="border-t-[3px] border-cobalt bg-paper p-1">
            <SignalTicket prediction={examples[0]} last={1.12537} />
          </div>
          <div className="border-t-[3px] border-cobalt bg-paper p-1">
            <SignalTicket prediction={examples[1]} last={157.862} />
          </div>
          <div className="border-t-[3px] border-amber bg-plum p-7 text-white">
            <span className={cx(eyebrow, 'text-sky')}>Signal windows · UTC</span>
            <table className="mt-5 w-full text-left">
              <caption className="sr-only">One call per pair in each window, in UTC</caption>
              <thead>
                <tr className="border-b border-white/15 font-mono text-[10.5px] uppercase tracking-[0.14em] text-on-dark-3">
                  <th scope="col" className="pb-3 font-semibold">Window</th>
                  <th scope="col" className="pb-3 text-right font-semibold">Opens</th>
                  <th scope="col" className="pb-3 text-right font-semibold">Closes</th>
                </tr>
              </thead>
              <tbody>
                {windows.map(([name, from, to]) => (
                  <tr key={name} className="border-b border-white/10 last:border-0">
                    <th scope="row" className="py-4 text-[15px] font-semibold">{name}</th>
                    <td className="py-4 text-right font-mono text-[15px] tabular-nums text-on-dark-2">{from}</td>
                    <td className="py-4 text-right font-mono text-[15px] tabular-nums text-on-dark-2">{to}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="mt-6 border-t border-white/15 pt-5 text-[13.5px] leading-[1.6] text-on-dark-3">
              One call per pair in each window, with no entries into high-impact news.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}

function Method() {
  const moments = [
    {
      time: '07:00',
      title: 'The charts are read',
      copy: 'EMA 20/50/200, RSI, ATR and swing structure. The daily and 4-hour set the direction, and the 1-hour must not oppose it.',
      level: 'EUR/USD short',
    },
    {
      time: '07:00',
      title: 'The levels are written down',
      copy: 'Entry zone and stop come from 1-hour volatility and structure. The target sits at least twice the risk away after spread and slippage.',
      level: 'Zone 1.12490–610 · stop 1.12800',
    },
    {
      time: '07:45',
      title: 'A 15-minute close confirms it',
      copy: 'Price reaching the zone is not enough. A candle has to close in the trade’s direction, or no trade is counted.',
      level: 'Filled at 1.12537',
    },
    {
      time: 'Later',
      title: 'It is scored, win or lose',
      copy: 'The trade is followed until its target or stop trades. If both sit inside one candle, the stop counts first.',
      level: 'Result kept in pips and R',
    },
  ];
  return (
    <section id="method" className="scroll-mt-20 bg-paper py-20 md:py-28">
      <div className={container}>
        <SectionHead
          kicker="Method"
          title="Follow one call from the chart to the record."
          copy="The prices below are an example. The methodology page sets out every rule, including how results are counted."
        />
        <ol className="grid border-l border-t border-line-strong sm:grid-cols-2 lg:grid-cols-4">
          {moments.map((m, i) => (
            <li
              key={m.title}
              className="group relative flex flex-col border-b border-r border-line-strong bg-white p-7 transition-colors hover:bg-plum"
            >
              <span className="absolute inset-x-0 top-0 h-[3px] bg-amber opacity-0 transition-opacity group-hover:opacity-100" />
              <div className="flex items-baseline justify-between">
                <span className="font-mono text-[40px] font-semibold leading-none tracking-[-0.04em] text-paper-3 transition-colors group-hover:text-white/15">
                  0{i + 1}
                </span>
                <time className="font-mono text-[12px] font-semibold tracking-[0.08em] text-cobalt transition-colors group-hover:text-sky">
                  {m.time}
                </time>
              </div>
              <h3 className="mt-8 text-[19px] leading-[1.3] text-ink transition-colors group-hover:text-white">
                {m.title}
              </h3>
              <p className="mt-3 flex-1 text-[14.5px] leading-[1.65] text-ink-3 transition-colors group-hover:text-on-dark-2">
                {m.copy}
              </p>
              <span className="mt-6 border-t border-line pt-4 font-mono text-[12px] text-ink-2 transition-colors group-hover:border-white/15 group-hover:text-sky">
                {m.level}
              </span>
            </li>
          ))}
        </ol>
        <div className="mt-8">
          <Link
            to="/register"
            className="inline-flex items-center gap-2 text-[14.5px] font-semibold text-cobalt hover:text-cobalt-deep"
          >
            Read the full methodology after sign-up <Icon name="arrowRight" size={16} />
          </Link>
        </div>
      </div>
    </section>
  );
}

function Anatomy() {
  const examples = useExampleSignals();
  const notes = [
    ['A plain next step', 'Every card says what to do now, with the prices you need: wait for the entry, hold, take profit, exit or skip.'],
    ['Levels on one line', 'Stop, entry zone and target, drawn in the trade’s direction with the last price marked.'],
    ['Risk you can size', 'Your lot size on every card, from your balance and risk %, allowing for spread, slippage and commission.'],
    ['Reasoning on demand', 'Open the plan for the chart, the timeframe votes and why the call was made.'],
    ['News, explained', 'The calendar says which entries each release pauses and what it measures, in plain English.'],
  ];
  return (
    <section id="anatomy" className="scroll-mt-20 bg-plum text-white">
      <div className="grid lg:grid-cols-2">
        <div className="px-5 py-20 sm:px-8 md:py-28 lg:pl-[max(2rem,calc((100vw-1240px)/2+2rem))] lg:pr-16">
          <SectionHead
            dark
            kicker="The signal"
            title={
              <>
                Everything you need to <span className="text-sky">agree or disagree.</span>
              </>
            }
          />
          <dl className="divide-y divide-white/10 border-y border-white/10">
            {notes.map(([title, copy], i) => (
              <div key={title} className="grid grid-cols-[48px_minmax(0,1fr)] gap-x-4 py-5">
                <span className="font-mono text-[12px] font-semibold text-sky">0{i + 1}</span>
                <div>
                  <dt className="text-[16px] font-semibold text-white">{title}</dt>
                  <dd className="mt-1.5 text-[14.5px] leading-[1.6] text-on-dark-2">{copy}</dd>
                </div>
              </div>
            ))}
          </dl>
        </div>
        <div className="relative flex items-center justify-center overflow-hidden bg-plum-700 px-5 py-20 sm:px-10">
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-[linear-gradient(rgba(255,255,255,0.04)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,0.04)_1px,transparent_1px)] bg-[size:48px_48px]"
          />
          <div className="relative w-full max-w-[460px]">
            <div className="absolute -bottom-4 -left-4 h-1/2 w-1/2 bg-amber" aria-hidden="true" />
            <div className="relative border-t-[3px] border-amber bg-paper p-1 text-ink shadow-pop">
              <SignalTicket prediction={examples[0]} last={1.12537} />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

function Weekend() {
  const scenarios = [
    { name: 'Bull', copy: 'H1 closes and holds above 1.1280, breaking the intraday bear structure', target: '1.13310', tone: 'border-cobalt', label: 'text-cobalt' },
    { name: 'Base', copy: 'Rejection in the 1.1267–1.1280 band, then a grind back toward the swing low', target: '1.12160', tone: 'border-ink-3', label: 'text-ink-2' },
    { name: 'Bear', copy: 'Daily close below 1.1216 with H1 holding lower highs', target: '1.11800', tone: 'border-vermilion', label: 'text-vermilion' },
  ];
  const includes = [
    'Bias and conviction from monthly down to H1',
    'Support and resistance worth marking, with distance from price',
    'Bull, base and bear scenarios, each with a trigger and a target',
    'The week’s scheduled catalysts for USD, EUR and JPY',
    'The carry bias, tracked live as research',
    'A plan: which sessions to work and what invalidates the week',
  ];
  return (
    <section className="bg-white py-20 md:py-28">
      <div className={cx(container, 'grid gap-14 lg:grid-cols-2')}>
        <div>
          <SectionHead
            kicker="Week ahead"
            title="When the market closes, the preparation starts."
            copy="From Friday’s close to Sunday’s open there are no intraday calls. Each pair gets a week-ahead outlook built from the higher timeframes and the economic calendar."
          />
          <ul className="grid gap-px border border-line bg-line sm:grid-cols-2">
            {includes.map((item) => (
              <li key={item} className="flex gap-3 bg-white p-5 text-[14.5px] leading-[1.55] text-ink-2">
                <span className="mt-0.5 grid size-5 flex-none place-items-center bg-cobalt text-white">
                  <Icon name="check" size={12} />
                </span>
                {item}
              </li>
            ))}
          </ul>
        </div>
        <div className="lg:pt-[72px]">
          <span className={cx(eyebrow, 'text-ink-4')}>Example scenarios · EUR/USD</span>
          <div className="mt-5 grid gap-4">
            {scenarios.map((s) => (
              <div
                key={s.name}
                className={cx('grid grid-cols-[minmax(0,1fr)_auto] items-center gap-6 border border-l-4 border-line bg-paper p-6', s.tone)}
              >
                <div>
                  <strong className={cx('font-mono text-[12px] font-bold uppercase tracking-[0.14em]', s.label)}>
                    {s.name} case
                  </strong>
                  <p className="mt-2 text-[15px] leading-[1.55] text-ink-2">{s.copy}</p>
                </div>
                <div className="text-right">
                  <span className={cx(eyebrow, 'block text-ink-4')}>Target</span>
                  <b className="mt-1 block font-mono text-[20px] font-semibold tabular-nums text-ink">{s.target}</b>
                </div>
              </div>
            ))}
          </div>
          <p className="mt-4 text-[12.5px] text-ink-4">Illustrative.</p>
        </div>
      </div>
    </section>
  );
}

function Scoreboard() {
  const [data, setData] = useState<PublicTrackRecord | null>(null);
  useEffect(() => {
    const ctrl = new AbortController();
    getPublicTrackRecord(365, ctrl.signal)
      .then(setData)
      .catch(() => undefined);
    return () => ctrl.abort();
  }, []);
  const t = data?.totals;
  const r = data?.rStats;
  const tiles = [
    {
      label: 'Hit rate',
      value: t?.hitRate !== null && t?.hitRate !== undefined ? `${t.hitRate.toFixed(1)}%` : '—',
      note: t ? `${t.hits} target${t.hits === 1 ? '' : 's'}, ${t.misses} stop${t.misses === 1 ? '' : 's'}` : 'Loading…',
    },
    {
      label: 'Net pips',
      value: t ? signedPips(t.netPips) : '—',
      note: 'Scored trades, both pairs',
    },
    {
      label: 'Signals published',
      value: t ? String(t.signals) : '—',
      note: t ? `${t.neutral} were stand-asides` : '',
    },
    {
      label: 'Average per trade',
      value:
        r?.avgR !== null && r?.avgR !== undefined
          ? `${r.avgR >= 0 ? '+' : '−'}${Math.abs(r.avgR).toFixed(2)}R`
          : '—',
      note: 'Before spread and commission',
    },
  ];
  return (
    <section className="border-y border-line bg-paper py-20 md:py-24" aria-label="Track record so far">
      <div className={container}>
        <SectionHead
          kicker="Last 365 days"
          title="The scoreboard stays up, hits and misses alike."
          action={
            <Link to="/track-record" className={cx(btn.md, btn.outline)}>
              See the track record <Icon name="arrowRight" size={16} />
            </Link>
          }
        />
        <div className="grid border-l border-t border-line-strong bg-white sm:grid-cols-2 lg:grid-cols-4">
          {tiles.map((tile) => (
            <div key={tile.label} className="border-b border-r border-line-strong p-7">
              <span className={cx(eyebrow, 'text-ink-4')}>{tile.label}</span>
              <strong className="mt-4 block font-mono text-[38px] font-semibold leading-none tracking-[-0.03em] tabular-nums text-ink">
                {tile.value}
              </strong>
              <em className="mt-3 block text-[13px] not-italic text-ink-3">{tile.note}</em>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

function Pricing() {
  const plans = [
    {
      name: 'Free',
      price: '$0',
      cadence: 'forever',
      blurb: 'The full signal feed on both pairs.',
      features: [
        'Every intraday signal, both pairs',
        'Weekend week-ahead outlook',
        'Economic calendar with plain-English explainers',
        'Live updates and alerts (in-app, email, push, Telegram)',
        '7-day signal history',
        'Personal trade journal',
      ],
      cta: 'Start free',
      dark: false,
    },
    {
      name: 'Pro',
      price: '$19',
      cadence: 'per month',
      blurb: 'For traders who want to judge the engine on its record.',
      features: [
        'Everything in Free',
        '365-day signal history',
        'Performance by pair and session',
        'Up to 200 history rows per query',
      ],
      cta: 'Start with Pro',
      dark: true,
    },
  ];
  return (
    <section id="pricing" className="scroll-mt-20 bg-white py-20 md:py-28">
      <div className={container}>
        <SectionHead
          center
          kicker="Pricing"
          title="Every signal is free. Pro is for the record."
          copy="Upgrade or move back to Free at any time from your account."
        />
        <div className="mx-auto grid max-w-[920px] gap-6 md:grid-cols-2">
          {plans.map((plan) => (
            <section
              key={plan.name}
              className={cx(
                'flex flex-col border-t-[3px] p-9',
                plan.dark ? 'border-amber bg-plum text-white' : 'border-ink border-x border-b border-x-line border-b-line bg-white'
              )}
            >
              <div className="flex items-center justify-between">
                <span className={cx(eyebrow, plan.dark ? 'text-sky' : 'text-ink-3')}>{plan.name}</span>
                {plan.dark && (
                  <span className="bg-amber px-2 py-1 font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-white">
                    Recommended
                  </span>
                )}
              </div>
              <div className="mt-6 flex items-baseline gap-2">
                <strong className="text-[52px] font-semibold leading-none tracking-[-0.03em]">{plan.price}</strong>
                <span className={cx('text-[14px]', plan.dark ? 'text-on-dark-3' : 'text-ink-4')}>{plan.cadence}</span>
              </div>
              <p className={cx('mt-4 text-[15px]', plan.dark ? 'text-on-dark-2' : 'text-ink-3')}>{plan.blurb}</p>
              <ul className={cx('mt-7 flex-1 space-y-3.5 border-t pt-7', plan.dark ? 'border-white/15' : 'border-line')}>
                {plan.features.map((feature) => (
                  <li key={feature} className="flex gap-3 text-[14.5px] leading-[1.5]">
                    <span
                      className={cx(
                        'mt-0.5 grid size-5 flex-none place-items-center',
                        plan.dark ? 'bg-amber text-white' : 'bg-cobalt-tint text-cobalt-deep'
                      )}
                    >
                      <Icon name="check" size={12} />
                    </span>
                    <span className={plan.dark ? 'text-on-dark' : 'text-ink-2'}>{feature}</span>
                  </li>
                ))}
              </ul>
              <Link
                to="/register"
                className={cx(btn.lg, 'mt-9 w-full', plan.dark ? btn.accent : btn.solid)}
              >
                {plan.cta}
              </Link>
            </section>
          ))}
        </div>
      </div>
    </section>
  );
}

function Faq() {
  const faqs = [
    ['Is this financial advice?', 'No. FXSignal is market context for research and education. It does not know your account, does not place trades and does not recommend buying or selling anything.'],
    ['Why only two pairs?', 'EUR/USD and USD/JPY are the deepest FX markets and are driven by three central banks whose calendars are easy to follow. A small watchlist keeps every call checkable.'],
    ['How is the hit rate calculated?', 'Only trades that actually filled are scored. Reaching the target first is a hit, reaching the stop first is a miss, and a candle that touches both counts as a miss. After TP1 the stop moves to entry, so a trade can also end at breakeven; breakevens and early exits count in pips but not in the hit rate. Neutral calls and unfilled entries are listed but not scored. The track record also shows every result in R (pips divided by that trade’s stop), so both pairs count alike.'],
    ['Where does the data come from?', 'Live prices come from Twelve Data, the economic calendar from ForexFactory, and interest rates from the US Federal Reserve’s FRED database. The research behind the rules was tested on Dukascopy bid/ask history. If a provider is down, no signal is published for that window rather than an invented one.'],
    ['Do the signals make money?', 'That is not proven, and we would rather say so. Tested over 2018–2026 with real spreads, the intraday rules came out around break-even, and costs decide the rest. Every call is kept in the public track record so you can judge it yourself, and research we are still testing (like the carry bias) is labelled as such.'],
    ['What does “Model-reviewed” mean?', 'The rule engine always runs. When enabled, a language model reviews its output with the same indicator data, may adjust it, and writes the session playbook. Its levels go through the same limits.'],
    ['What happens on weekends?', 'Spot FX closes Friday 22:00 UTC and reopens Sunday 22:00 UTC. Over the weekend each pair gets a week-ahead outlook instead of intraday signals.'],
  ];
  return (
    <section id="faq" className="scroll-mt-20 bg-paper py-20 md:py-28">
      <div className={cx(container, 'grid gap-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]')}>
        <div>
          <SectionHead kicker="FAQ" title="Questions, answered plainly." />
          <p className="-mt-6 text-[15px] leading-[1.6] text-ink-3">
            Still unsure? The methodology page inside the app documents every rule.
          </p>
        </div>
        <div className="border-t border-line-strong">
          {faqs.map(([q, a], index) => (
            <details key={q} open={index === 0} className="group border-b border-line-strong">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-6 py-6 text-[17px] font-semibold text-ink [&::-webkit-details-marker]:hidden">
                <span>{q}</span>
                <span className="grid size-9 flex-none place-items-center border border-line-strong text-ink-2 transition-colors group-open:rotate-45 group-open:border-plum group-open:bg-plum group-open:text-white">
                  <Icon name="plus" size={16} />
                </span>
              </summary>
              <p className="max-w-[68ch] pb-7 pr-14 text-[15px] leading-[1.7] text-ink-3">{a}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}

function ClosingCta() {
  const perks = ['Every signal, both pairs', 'The weekend outlook', 'Alerts by email, push or Telegram'];
  return (
    <section className="bg-plum-700 text-white">
      <div className={cx(container, 'grid lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]')}>
        <div className="py-16 md:py-20 lg:pr-16">
          <span className={cx(eyebrow, 'text-sky')}>Get started</span>
          <h2 className="mt-4 max-w-[20ch] text-[30px] leading-[1.15] text-white sm:text-[38px]">
            See the next window’s call before the London open.
          </h2>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link to="/register" className={cx(btn.lg, btn.accent)}>
              Create a free account <Icon name="arrowRight" size={16} />
            </Link>
            <Link to="/login" className={cx(btn.lg, btn.ghostDark)}>
              Sign in
            </Link>
          </div>
        </div>
        <div className="-mx-5 flex flex-col justify-center bg-amber px-8 py-12 text-white sm:-mx-8 lg:mx-0 lg:px-12">
          <span className={cx(eyebrow, 'text-white/75')}>Free plan includes</span>
          <ul className="mt-5 divide-y divide-white/20 border-y border-white/20">
            {perks.map((perk) => (
              <li key={perk} className="flex items-center gap-3 py-3.5 text-[15.5px] font-semibold">
                <span className="grid size-5 flex-none place-items-center bg-white text-amber">
                  <Icon name="check" size={12} />
                </span>
                {perk}
              </li>
            ))}
          </ul>
          <p className="mt-4 text-[13px] text-white/75">No card required.</p>
        </div>
      </div>
    </section>
  );
}

export function SiteFooter() {
  const columns = [
    {
      title: 'Product',
      links: [
        { to: '/track-record', label: 'Track record' },
        { to: '/#method', label: 'Method' },
        { to: '/#pricing', label: 'Pricing' },
      ],
    },
    {
      title: 'Account',
      links: [
        { to: '/register', label: 'Create account' },
        { to: '/login', label: 'Sign in' },
        { to: '/#faq', label: 'FAQ' },
      ],
    },
  ];
  return (
    <footer className="bg-plum-deep text-on-dark-2">
      <div className={cx(container, 'grid gap-12 py-16 md:grid-cols-[minmax(0,1.4fr)_repeat(2,minmax(0,0.5fr))]')}>
        <div>
          <Link to="/" aria-label="FXSignal home" className="inline-flex">
            <Wordmark />
          </Link>
          <p className="mt-6 max-w-[52ch] text-[13.5px] leading-[1.7] text-on-dark-3">
            Trading foreign exchange on margin carries a high level of risk and
            may not be suitable for all investors. FXSignal publishes algorithmic
            market analysis for research and education only. It is not
            investment advice, past results do not guarantee future results,
            and you are solely responsible for your trading decisions.
          </p>
        </div>
        {columns.map((col) => (
          <nav key={col.title} aria-label={col.title}>
            <span className={cx(eyebrow, 'text-sky')}>{col.title}</span>
            <ul className="mt-5 space-y-3">
              {col.links.map((l) => (
                <li key={l.label}>
                  {l.to.startsWith('/#') ? (
                    <a href={l.to} className="text-[14px] text-on-dark-2 hover:text-white">{l.label}</a>
                  ) : (
                    <Link to={l.to} className="text-[14px] text-on-dark-2 hover:text-white">{l.label}</Link>
                  )}
                </li>
              ))}
            </ul>
          </nav>
        ))}
      </div>
      <div className="border-t border-white/10">
        <div className={cx(container, 'flex flex-col gap-2 py-6 text-[12.5px] text-on-dark-3 sm:flex-row sm:justify-between')}>
          <span>© {new Date().getFullYear()} FXSignal. All rights reserved.</span>
          <span>Market context for research and education. Not financial advice.</span>
        </div>
      </div>
    </footer>
  );
}

export default function Landing() {
  return (
    <div className="min-h-screen bg-paper">
      <Hero />
      <main>
        <Coverage />
        <Method />
        <Anatomy />
        <Weekend />
        <Scoreboard />
        <Pricing />
        <Faq />
        <ClosingCta />
      </main>
      <SiteFooter />
    </div>
  );
}
