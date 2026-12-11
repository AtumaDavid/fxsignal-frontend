import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Icon } from '../../components/Icon';
import { Empty } from '../../components/ui/Empty';
import { stocksApi } from '../../lib/api';
import { relative, useNow } from '../../lib/format';
import type { NgxHorizon, StockIdea, StockPicks } from '../../lib/types';
import { naira } from './Ngx';

// Nigerian stock ideas for Pro users: the latest AI picks per horizon, kept
// short. A handful of buy ideas as one-line rows (tap for the full reasoning),
// a single line for the stocks to stay away from, and how the last batch did.

const TABS: [NgxHorizon, string][] = [
  ['WEEK', 'This week'],
  ['MONTH', 'This month'],
  ['QUARTER', 'This quarter'],
  ['LONG', 'Long term'],
];

const OTHER: Record<StockIdea['action'], string> = {
  BUY: 'Buy',
  HOLD: 'Hold',
  SELL: 'Sell',
  AVOID: 'Avoid',
};

function pct(v: number | null | undefined) {
  if (v == null || !Number.isFinite(v)) return '—';
  return `${v > 0 ? '+' : ''}${v.toFixed(1)}%`;
}

/** The first sentence, for the one-line summary. */
function firstSentence(text: string) {
  const m = text.match(/^.+?[.!?](\s|$)/);
  return (m ? m[0] : text).trim();
}

function upside(p: StockIdea) {
  return p.target === null ? null : ((p.target - p.entryPrice) / p.entryPrice) * 100;
}

function IdeaRow({ p, open, onToggle }: { p: StockIdea; open: boolean; onToggle: () => void }) {
  const up = upside(p);
  const r = p.result;
  return (
    <li className={`sk-idea${open ? ' open' : ''}`}>
      <button type="button" className="sk-idea-row" aria-expanded={open} onClick={onToggle}>
        <span className="sk-idea-name">
          <strong>{p.symbol}</strong>
          <span>{p.name}</span>
        </span>
        <span className="sk-idea-why">{firstSentence(p.rationale)}</span>
        <span className="sk-idea-nums">
          <span className="num">{naira(p.entryPrice)}</span>
          {up !== null && <span className="chip chip-plum num">{pct(up)} target</span>}
        </span>
        <span className="sk-conv" data-tip={`Conviction ${p.conviction} of 100`}>
          <span className="pk-meter" aria-hidden="true">
            <span style={{ width: `${p.conviction}%` }} />
          </span>
        </span>
        <Icon name="chevron" size={18} className="sk-chev" />
      </button>

      {open && (
        <div className="sk-detail">
          <div className="pk-levels">
            <div>
              <span>Buy around</span>
              <strong className="num">{naira(p.entryPrice)}</strong>
            </div>
            <div className="pk-target">
              <span>Target</span>
              <strong className="num">{p.target === null ? '—' : naira(p.target)}</strong>
              {up !== null && <em className="num">{pct(up)}</em>}
            </div>
            <div className="pk-stop">
              <span>Exit if it falls to</span>
              <strong className="num">{p.stop === null ? '—' : naira(p.stop)}</strong>
              {p.stop !== null && <em className="num">{pct(((p.stop - p.entryPrice) / p.entryPrice) * 100)}</em>}
            </div>
          </div>
          {r.returnPct !== null && (
            <p className="sk-since">
              Since the idea: <strong className={`num ${r.returnPct >= 0 ? 'up' : 'down'}`}>{pct(r.returnPct)}</strong>
              {r.outcome === 'TARGET' && <span className="chip chip-up">Target hit</span>}
              {r.outcome === 'STOP' && <span className="chip chip-down">Exit level hit</span>}
            </p>
          )}
          <p className="pk-why">{p.rationale}</p>
          {(p.catalysts.length > 0 || p.risks.length > 0) && (
            <div className="pk-lists">
              {p.catalysts.length > 0 && (
                <div>
                  <span className="pk-list-label">Why it could rise</span>
                  <ul>
                    {p.catalysts.map((c) => (
                      <li key={c}>{c}</li>
                    ))}
                  </ul>
                </div>
              )}
              {p.risks.length > 0 && (
                <div className="pk-risks">
                  <span className="pk-list-label">What could go wrong</span>
                  <ul>
                    {p.risks.map((c) => (
                      <li key={c}>{c}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </li>
  );
}

function Locked({ data }: { data: StockPicks }) {
  const count = data.run && 'buyCount' in data.run ? data.run.buyCount : 0;
  return (
    <section className="sk-locked">
      <ul className="sk-ideas sk-blur" aria-hidden="true">
        {['NGX', 'BANK', 'TELCO', 'OIL', 'FOOD'].map((s, i) => (
          <li key={s} className="sk-idea">
            <div className="sk-idea-row">
              <span className="sk-idea-name">
                <strong>{s}••</strong>
                <span>Listed company</span>
              </span>
              <span className="sk-idea-why">The reasoning for this idea is shown to Pro members.</span>
              <span className="sk-idea-nums">
                <span className="num">₦••.••</span>
              </span>
              <span className="sk-conv">
                <span className="pk-meter">
                  <span style={{ width: `${80 - i * 12}%` }} />
                </span>
              </span>
            </div>
          </li>
        ))}
      </ul>
      <div className="sk-lock-card">
        <span className="sk-lock-icon">
          <Icon name="lock" size={22} />
        </span>
        <h3>
          {count > 0
            ? `${count} buy idea${count === 1 ? '' : 's'} for ${data.label} ${count === 1 ? 'is' : 'are'} ready`
            : `Stock ideas for ${data.label}`}
        </h3>
        <p>
          Pro members get the AI’s Nigerian stock ideas each week, month and quarter: what to buy, where to take profit,
          where to get out, and why.
        </p>
        <Link to="/app/billing" className="btn btn-coral">
          Upgrade to Pro
        </Link>
      </div>
    </section>
  );
}

export default function Stocks() {
  const now = useNow(60_000);
  const [horizon, setHorizon] = useState<NgxHorizon>('WEEK');
  const [data, setData] = useState<StockPicks | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [open, setOpen] = useState<string | null>(null);

  useEffect(() => {
    const c = new AbortController();
    setData(null);
    setError(null);
    setOpen(null);
    stocksApi
      .picks(horizon, c.signal)
      .then(setData)
      .catch((err) => {
        if (!c.signal.aborted) setError(err instanceof Error ? err.message : 'Stock ideas are unavailable.');
      });
    return () => c.abort();
  }, [horizon]);

  const run = data && !data.locked && data.run && 'buys' in data.run ? data.run : null;
  const others = run?.others.filter((p) => p.action !== 'HOLD') ?? [];

  return (
    <div className="ngx sk">
      <header className="wa-head">
        <span className="wa-eyebrow">Nigerian stocks · Pro</span>
        <h1>Stock ideas</h1>
        <p>
          The AI reads NGX prices, company filings and business news, then picks a few stocks worth buying for each
          period.
        </p>
      </header>

      <div className="wa-tabs" role="tablist" aria-label="Period">
        {TABS.map(([key, label]) => (
          <button
            key={key}
            type="button"
            role="tab"
            aria-selected={horizon === key}
            className={horizon === key ? 'active' : ''}
            onClick={() => setHorizon(key)}
          >
            {label}
          </button>
        ))}
      </div>

      {error ? (
        <section className="card">
          <Empty icon="chart" title="Stock ideas unavailable">
            {error}
          </Empty>
        </section>
      ) : !data ? (
        <div className="stack">
          <div className="skeleton" style={{ height: 120, borderRadius: 28 }} />
          <div className="skeleton" style={{ height: 360, borderRadius: 28 }} />
        </div>
      ) : data.locked ? (
        <Locked data={data} />
      ) : !run ? (
        <section className="card">
          <Empty icon="chart" title={`No ideas for ${data.label} yet`}>
            New ideas arrive on Monday morning for the week, on the first trading day of each month, and at the start
            of each quarter.
          </Empty>
        </section>
      ) : (
        <>
          <section className="sk-summary">
            <div className="sk-summary-top">
              <span className="chip chip-white">{data.label}</span>
              <span>Updated {relative(run.createdAt, now)}</span>
            </div>
            {run.marketView && <p>{run.marketView}</p>}
            {data.previous && (
              <div className="sk-prev">
                Last batch ({data.previous.period}): buy ideas{' '}
                <strong className="num">{pct(data.previous.buyAvgReturn)}</strong> on average, All-Share{' '}
                <strong className="num">{pct(data.previous.asiReturn)}</strong>
              </div>
            )}
          </section>

          <section className="card sk-card">
            <div className="card-row-head">
              <div>
                <h3>What to buy</h3>
                <p>Strongest idea first. Tap one for the full reasoning, target and exit level.</p>
              </div>
            </div>
            {run.buys.length === 0 ? (
              <p className="faint">No buy ideas this time: the AI sees nothing worth buying for {data.label}.</p>
            ) : (
              <ul className="sk-ideas">
                {run.buys.map((p) => (
                  <IdeaRow
                    key={p.symbol}
                    p={p}
                    open={open === p.symbol}
                    onToggle={() => setOpen(open === p.symbol ? null : p.symbol)}
                  />
                ))}
              </ul>
            )}
          </section>

          {others.length > 0 && (
            <section className="card sk-card">
              <div className="card-row-head">
                <div>
                  <h3>Stay away from</h3>
                </div>
              </div>
              <ul className="sk-avoid">
                {others.map((p) => (
                  <li key={p.symbol}>
                    <span className="chip chip-down">{OTHER[p.action]}</span>
                    <strong>{p.symbol}</strong>
                    <span>{firstSentence(p.rationale)}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </>
      )}

      <p className="sk-disclaimer">
        These are AI-generated research ideas, not financial advice. Prices can fall as well as rise; only invest money
        you can afford to lose, and speak to a licensed stockbroker before you buy.
      </p>
    </div>
  );
}
