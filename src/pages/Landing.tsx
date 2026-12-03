import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Icon } from '../components/Icon';
import { SignalTicket } from '../components/SignalTicket';
import { SessionDial, utcHour } from '../components/SessionDial';
import { BrandGlyph } from '../components/ui/Brand';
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

/**
 * The public pages' plum header band: brand, section links and sign-in on
 * top, then whatever hero the page passes in.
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
    <header className="sx-band">
      <nav className="sx-nav" aria-label="Main">
        <Link to="/" className="sx-brand" aria-label="FXSignal home">
          <BrandGlyph className="sx-glyph" /> FXSignal
        </Link>
        <div className="sx-links">
          {NAV.map((item) => (
            <a
              key={item.href}
              href={item.href}
              className={active === item.href ? 'active' : undefined}
            >
              {item.label}
            </a>
          ))}
        </div>
        <div className="sx-actions">
          {user ? (
            <Link to="/app" className="btn btn-primary">
              Open dashboard
            </Link>
          ) : (
            <>
              <Link to="/login" className="btn sx-btn-glass hide-sm">
                Sign in
              </Link>
              <Link to="/register" className="btn btn-primary">
                Create free account
              </Link>
            </>
          )}
          <button
            className="sx-burger"
            aria-label={open ? 'Close menu' : 'Open menu'}
            aria-expanded={open}
            onClick={() => setOpen((v) => !v)}
          >
            <Icon name={open ? 'close' : 'menu'} size={20} />
          </button>
        </div>
      </nav>
      {open && (
        <div className="sx-mobile">
          {NAV.map((item) => (
            <a key={item.href} href={item.href} onClick={() => setOpen(false)}>
              {item.label}
            </a>
          ))}
          {!user && <Link to="/login">Sign in</Link>}
        </div>
      )}
      {children}
    </header>
  );
}

/** Kept for older imports: the header band with no hero. */
export function Nav() {
  return <SiteHeader />;
}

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

function SessionChips() {
  const now = useNow(30_000);
  const h = utcHour(now);
  return (
    <div className="sx-cities">
      {CITY_SESSIONS.map((s) => {
        const live = h >= s.start && h < s.end;
        const until = ((s.start - h + 24) % 24) * 3_600_000;
        const status = live
          ? h - s.start < 2
            ? 'is live — the open'
            : 'is live — late session'
          : h < s.start
            ? `opens its window in ${duration(until)}`
            : 'has clocked off';
        return (
          <div key={s.city} className={`sx-city${live ? ' live' : ''}`}>
            <span className="sx-city-time">{cityTime(now, s.tz)}</span>
            <span className="sx-city-copy">
              <span>{s.city}</span>
              <strong>{status}</strong>
            </span>
          </div>
        );
      })}
    </div>
  );
}

function Hero() {
  return (
    <SiteHeader>
      <div className="sx-hero">
        <div className="sx-hero-copy">
          <span className="sx-kicker">
            EUR/USD · USD/JPY · London, New York &amp; Asia sessions
          </span>
          <h1>
            Intraday FX reads, with the levels written down and{' '}
            <span>the results kept.</span>
          </h1>
          <p>
            FXSignal takes its direction from the daily and 4-hour charts,
            executes on the 1-hour and confirms on the 15-minute, then publishes
            one call per window on two major pairs: direction, entry zone, stop,
            three targets and the reasoning. When the window closes, the call is
            replayed against the price path and goes into a public track record,
            hits and misses alike.
          </p>
          <div className="sx-ctas">
            <Link to="/register" className="btn btn-primary btn-xl">
              Create a free account
            </Link>
            <a href="#method" className="btn sx-btn-glass btn-xl">
              How signals are made
            </a>
          </div>
          <span className="sx-hero-meta">
            Free plan includes every signal. No card required.
          </span>
        </div>
        <div className="sx-hero-dial">
          <SessionDial size={340} />
        </div>
      </div>
      <SessionChips />
    </SiteHeader>
  );
}

function Facts() {
  const facts = [
    ['2 pairs', 'EUR/USD and USD/JPY, nothing else', 'The deepest FX markets, three central banks.'],
    ['D · H4 · H1 · M15', 'Context, execution, confirmation', 'Each timeframe has one job.'],
    ['3 session windows', 'Asia 00 · London 07 · New York 12 UTC', 'Nothing from 17:00 UTC or at weekends.'],
    ['Every call scored', 'Replayed against M15 candles', 'Hits and misses alike, kept forever.'],
  ];
  return (
    <div className="sx-facts">
      {facts.map(([title, line, note]) => (
        <div className="sx-fact" key={title}>
          <strong>{title}</strong>
          <span>{line}</span>
          <em>{note}</em>
        </div>
      ))}
    </div>
  );
}

function Preview() {
  const examples = useExampleSignals();
  return (
    <section className="sx-preview" aria-label="Overview, current window">
      <div className="sx-preview-head">
        <h2>Overview · current window</h2>
        <span className="chip chip-outline">illustrative data</span>
      </div>
      <div className="sx-preview-cards">
        <SignalTicket prediction={examples[0]} last={1.12537} />
        <SignalTicket prediction={examples[1]} last={157.862} />
      </div>
    </section>
  );
}

function SectionHead({
  tag,
  title,
  copy,
  dark,
}: {
  tag: string;
  title: string;
  copy?: string;
  dark?: boolean;
}) {
  return (
    <div className={`sx-head${dark ? ' dark' : ''}`}>
      <span className="sx-tag">{tag}</span>
      <h2>{title}</h2>
      {copy && <p>{copy}</p>}
    </div>
  );
}

function Method() {
  const steps = [
    {
      n: '01',
      title: 'Read the structure',
      copy: 'EMA 20/50/200, RSI, ATR and swing structure on four timeframes, each with one job. The daily and 4-hour set the direction; the 1-hour must agree before anything is executed; the 15-minute only triggers the entry.',
      list: [
        'context · daily 55 / H4 45',
        'execution · H1 must not oppose',
        'trigger · M15 close confirms the entry',
      ],
    },
    {
      n: '02',
      title: 'Commit to levels',
      copy: 'The entry zone and stop come from H1 volatility and the last ten H1 bars of structure. The target is set at least twice the risk away after spread and slippage. No entries into high-impact news, and never the same USD bet on both pairs.',
      list: [
        'entry zone 8–28 pips (H1 ATR)',
        'stop beyond H1 structure, ≤ 60 pips',
        'target ≥ 2R after costs, always',
      ],
    },
    {
      n: '03',
      title: 'Score it honestly',
      copy: 'Each call is replayed candle by candle. No fill in its window means no trade; a filled trade is followed until its target or stop trades, even after newer signals appear. If stop and target share a candle, the stop counts first.',
      list: [
        'fills on a confirming M15 close',
        'followed to target or stop',
        'results in pips and R, kept forever',
      ],
    },
  ];
  return (
    <section className="sx-section" id="method">
      <SectionHead
        tag="Method"
        title="Three steps, every one of them inspectable."
        copy="No black box. Each signal shows the timeframe votes, the risk in pips and the reasoning, and the methodology page documents every rule, including how results are counted."
      />
      <div className="sx-steps">
        {steps.map((step, i) => (
          <article className={`sx-step${i === 1 ? ' coral' : ''}`} key={step.n}>
            <span className="sx-step-n">{step.n}</span>
            <h3>{step.title}</h3>
            <p>{step.copy}</p>
            <div className="sx-step-list">
              {step.list.map((item) => (
                <span key={item}>{item}</span>
              ))}
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}

function Anatomy() {
  const examples = useExampleSignals();
  const notes = [
    ['A plain next step', 'Every card says what to do now — wait for the entry, hold, take profit, exit or skip — with the prices you need.'],
    ['Levels on one line', 'Stop, entry zone and target, drawn in the trade’s direction with the last price marked, so you can see at a glance where price sits.'],
    ['Risk you can size', 'Your lot size on every card, from your balance and risk %. It allows for spread, slippage and your commission, so a stop-out costs what you chose and no more.'],
    ['Reasoning on demand', 'Open the plan for the chart, the timeframe votes (daily and H4 context, H1 execution, M15 confirmation) and why the call was made.'],
    ['News, explained', 'The calendar says which entries each release pauses and what it measures, in plain English. Opt in and you get a heads-up 30 minutes before big news.'],
  ];
  return (
    <section className="sx-anatomy" id="anatomy">
      <div className="sx-anatomy-copy">
        <SectionHead tag="The signal" title="Everything you need to agree or disagree." dark />
        <div className="sx-notes">
          {notes.map(([title, copy], index) => (
            <div className="sx-note" key={title}>
              <b>{String(index + 1).padStart(2, '0')}</b>
              <span>
                <strong>{title}</strong>
                <em>{copy}</em>
              </span>
            </div>
          ))}
        </div>
      </div>
      <div className="sx-anatomy-card">
        <SignalTicket prediction={examples[0]} last={1.12537} />
      </div>
    </section>
  );
}

function Weekend() {
  const scenarios = [
    { name: 'Bull', tone: 'bull', copy: 'H1 closes and holds above 1.1280, breaking the intraday bear structure', target: '1.13310' },
    { name: 'Base', tone: 'base', copy: 'Rejection in the 1.1267–1.1280 band, then a grind back toward the swing low', target: '1.12160' },
    { name: 'Bear', tone: 'bear', copy: 'Daily close below 1.1216 with H1 holding lower highs', target: '1.11800' },
  ];
  return (
    <section className="sx-section sx-split">
      <div className="sx-split-col">
        <SectionHead
          tag="Weekends"
          title="When the market closes, the preparation starts."
          copy="From Friday’s close to Sunday’s open there are no intraday calls. Instead, each pair gets a week-ahead outlook built from the higher timeframes and the economic calendar."
        />
        <div className="card">
          <span className="card-label">Each outlook includes</span>
          <ul className="dot-list">
            <li>Bias and conviction from monthly down to H1</li>
            <li>Support and resistance worth marking, with distance from price</li>
            <li>Bull, base and bear scenarios, each with a trigger and a target</li>
            <li>The week’s scheduled catalysts for USD, EUR and JPY</li>
            <li>The carry bias: which side earns the interest-rate gap, tracked live as research</li>
            <li>A plan: which sessions to work and what invalidates the week</li>
          </ul>
        </div>
      </div>
      <div className="sx-split-col sx-scenarios-col">
        <span className="sx-col-label">Example scenarios · EUR/USD</span>
        <div className="sx-scenarios">
          {scenarios.map((s) => (
            <div key={s.name} className={`sx-scenario ${s.tone}`}>
              <strong>{s.name}</strong>
              <p>{s.copy}</p>
              <span className="sx-scenario-target">
                <span>Target</span>
                <b>{s.target}</b>
              </span>
            </div>
          ))}
        </div>
        <span className="sx-fine">Illustrative.</span>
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
      note: t ? `${t.hits} target${t.hits === 1 ? '' : 's'} · ${t.misses} stop${t.misses === 1 ? '' : 's'}` : 'Loading…',
    },
    {
      label: 'Net pips',
      value: t ? signedPips(t.netPips) : '—',
      note: 'Scored trades, both pairs',
      mono: true,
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
      mono: true,
    },
  ];
  return (
    <section className="sx-score" aria-label="Track record so far">
      <div className="sx-score-head">
        <h2>The scoreboard stays up, hits and misses alike.</h2>
        <Link to="/track-record" className="btn btn-secondary">
          See the track record
        </Link>
      </div>
      <div className="sx-score-tiles">
        {tiles.map((tile) => (
          <div className="sx-stat" key={tile.label}>
            <span>{tile.label}</span>
            <strong className={tile.mono ? 'mono' : undefined}>{tile.value}</strong>
            <em>{tile.note}</em>
          </div>
        ))}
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
    <section className="sx-section" id="pricing">
      <SectionHead
        tag="Pricing"
        title="Every signal is free. Pro is for the record."
        copy="Upgrade or move back to Free at any time from your account."
      />
      <div className="sx-plans">
        {plans.map((plan) => (
          <section className={`sx-plan${plan.dark ? ' dark' : ''}`} key={plan.name}>
            <span className="sx-plan-name">{plan.name}</span>
            <div className="sx-plan-price">
              <strong>{plan.price}</strong>
              <span>{plan.cadence}</span>
            </div>
            <p>{plan.blurb}</p>
            <ul>
              {plan.features.map((feature) => (
                <li key={feature}>
                  <span className="sx-check">
                    <Icon name="check" size={14} />
                  </span>
                  {feature}
                </li>
              ))}
            </ul>
            <Link
              to="/register"
              className={`btn btn-xl sx-plan-cta${plan.dark ? ' btn-primary' : ' sx-btn-outline'}`}
            >
              {plan.cta}
            </Link>
          </section>
        ))}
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
    <section className="sx-section" id="faq">
      <SectionHead tag="FAQ" title="Questions" />
      <div className="sx-faq">
        {faqs.map(([q, a], index) => (
          <details key={q} open={index === 0}>
            <summary>
              <span>{q}</span>
              <span className="sx-faq-icon">
                <Icon name="plus" size={18} />
              </span>
            </summary>
            <p>{a}</p>
          </details>
        ))}
      </div>
    </section>
  );
}

export function SiteFooter() {
  return (
    <footer className="sx-footer">
      <div className="sx-footer-top">
        <Link to="/" className="sx-brand" aria-label="FXSignal home">
          <BrandGlyph className="sx-glyph" /> FXSignal
        </Link>
        <nav aria-label="Footer">
          <Link to="/track-record">Track record</Link>
          <a href="/#method">Method</a>
          <a href="/#pricing">Pricing</a>
          <a href="/#faq">FAQ</a>
          <Link to="/login">Sign in</Link>
        </nav>
      </div>
      <p>
        Trading foreign exchange on margin carries a high level of risk and may
        not be suitable for all investors. FXSignal publishes algorithmic market
        analysis for research and education only. It is not investment advice,
        past results do not guarantee future results, and you are solely
        responsible for your trading decisions.
      </p>
      <span>© {new Date().getFullYear()} FXSignal</span>
    </footer>
  );
}

export default function Landing() {
  return (
    <div className="sx">
      <Hero />
      <div className="sx-body">
        <Facts />
        <Preview />
      </div>
      <Method />
      <Anatomy />
      <Weekend />
      <Scoreboard />
      <Pricing />
      <Faq />
      <section className="sx-cta">
        <h2>See the next window’s call before the London open.</h2>
        <p>Free account, both pairs, the full method.</p>
        <div className="sx-ctas">
          <Link to="/register" className="btn btn-secondary btn-xl">
            Create a free account
          </Link>
          <Link to="/login" className="btn sx-btn-white btn-xl">
            Sign in
          </Link>
        </div>
      </section>
      <SiteFooter />
    </div>
  );
}
