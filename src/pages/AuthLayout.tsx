import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { BrandGlyph } from '../components/ui/Brand';
import { SessionDial, liveSession, utcHour } from '../components/SessionDial';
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
  const others = CITIES.filter((c) => c.city !== (live?.name === 'Asia' ? 'Tokyo' : live?.name));
  return (
    <>
      <div className="au-dial-row">
        <SessionDial
          size={300}
          label={live ? `${live.name === 'Asia' ? 'Tokyo' : live.name} is live` : 'Between sessions'}
        />
        <h1>
          Welcome back. <span>Your call is waiting.</span>
        </h1>
      </div>
      <div className="au-chips">
        {others.slice(0, 2).map((c) => (
          <div key={c.city} className="au-chip">
            <span className="au-chip-time">{cityTime(now, c.tz)}</span>
            <span>
              {c.city}{' '}
              {h >= c.end || h < c.start - 1
                ? h >= c.end
                  ? 'has clocked off'
                  : 'is fast asleep'
                : 'opens soon'}
            </span>
          </div>
        ))}
      </div>
    </>
  );
}

/** Sign-up panel: what a day with FXSignal looks like. */
function DayPanel() {
  return (
    <>
      <h1 className="au-big">
        Your first call lands <span>before London opens.</span>
      </h1>
      <div className="au-steps">
        <div className="au-step">
          <span>06:45</span>
          <strong>The plan lands</strong>
        </div>
        <div className="au-step">
          <span>09:12</span>
          <strong>You get a nudge</strong>
        </div>
        <div className="au-step pop">
          <span>11:40</span>
          <strong>We keep score</strong>
        </div>
      </div>
    </>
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
    <div className="au">
      <section className="au-panel" aria-label={variant === 'login' ? 'Market right now' : 'What you get'}>
        <Link to="/" className="sx-brand" aria-label="FXSignal home">
          <BrandGlyph className="sx-glyph" /> FXSignal
        </Link>
        {variant === 'login' ? <MarketPanel /> : <DayPanel />}
      </section>
      <main className="au-main">
        <div className="au-form">
          <div className="au-head">
            <h2>{title}</h2>
            <p>{subtitle}</p>
          </div>
          {children}
          <div className="au-switch">{footer}</div>
          <p className="au-foot">
            Market context for research and education. Not financial advice.
          </p>
        </div>
      </main>
    </div>
  );
}
