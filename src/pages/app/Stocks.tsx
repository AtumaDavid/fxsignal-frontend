import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Icon } from '../../components/Icon';
import { Empty } from '../../components/ui/Empty';
import { stocksApi } from '../../lib/api';
import { relative, useNow } from '../../lib/format';
import type { NgxHorizon, StockIdea, StockPicks } from '../../lib/types';
import { naira } from './Ngx';
import { cx } from '../../components/ui/tw';
import { page, tab } from '../../components/ui/page';
import { Meter, PickLevels, PickLists, pickWhy } from '../../components/PickParts';

/** Idea row: five columns on desktop; name + chevron, figures, reason stacked on phones. */
const row =
  'grid w-full grid-cols-[minmax(150px,210px)_minmax(0,1fr)_auto_90px_20px] items-center gap-[18px] border-0 bg-transparent px-5 py-4 text-left text-ink max-[760px]:grid-cols-[minmax(0,1fr)_20px] max-[760px]:gap-x-3 max-[760px]:gap-y-2 max-[760px]:px-4 max-[760px]:py-3.5';
const ideaName = 'flex min-w-0 flex-col gap-0.5 max-[760px]:col-start-1 max-[760px]:row-start-1';
const ideaSym = 'font-mono text-[17px] font-semibold tracking-[-0.02em] text-ink';
const ideaCo = 'truncate text-[11.5px] text-ink-3';
const ideaWhy =
  'line-clamp-2 text-[12.5px] leading-[1.45] text-ink-2 max-[760px]:col-span-full max-[760px]:row-start-3';
const ideaNums =
  'flex items-center gap-2.5 whitespace-nowrap font-mono text-[13px] font-semibold text-ink max-[760px]:col-span-full max-[760px]:row-start-2';
const conv = 'block max-[760px]:hidden';
const ideaList = 'm-0 flex list-none flex-col gap-2 p-0';
const card = 'card gap-3.5';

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
    <li className={cx('border', open ? 'border-line-heavy bg-sheet' : 'border-line bg-paper-2')}>
      <button
        type="button"
        className={cx(row, 'cursor-pointer [font:inherit]', !open && 'hover:bg-paper-3')}
        aria-expanded={open}
        onClick={onToggle}
      >
        <span className={ideaName}>
          <strong className={ideaSym}>{p.symbol}</strong>
          <span className={ideaCo}>{p.name}</span>
        </span>
        <span className={cx(ideaWhy, open && 'hidden')}>{firstSentence(p.rationale)}</span>
        <span className={ideaNums}>
          <span className="num">{naira(p.entryPrice)}</span>
          {up !== null && <span className="chip chip-plum num">{pct(up)} target</span>}
        </span>
        <span className={conv} data-tip={`Conviction ${p.conviction} of 100`}>
          <Meter value={p.conviction} />
        </span>
        <Icon
          name="chevron"
          size={18}
          className={cx(
            'text-ink-3 transition-transform duration-150 motion-reduce:transition-none max-[760px]:col-start-2 max-[760px]:row-start-1',
            open && 'rotate-180'
          )}
        />
      </button>

      {open && (
        <div className="flex flex-col gap-3.5 px-5 pb-5 pt-1 max-[760px]:px-4 max-[760px]:pb-4 max-[760px]:pt-0">
          <PickLevels
            levels={[
              { label: 'Buy around', value: naira(p.entryPrice) },
              {
                label: 'Target',
                value: p.target === null ? '—' : naira(p.target),
                note: up !== null && pct(up),
                tone: 'target',
              },
              {
                label: 'Exit if it falls to',
                value: p.stop === null ? '—' : naira(p.stop),
                note: p.stop !== null && pct(((p.stop - p.entryPrice) / p.entryPrice) * 100),
                tone: 'stop',
              },
            ]}
          />
          {r.returnPct !== null && (
            <div className="flex flex-col gap-0">
              <p className="m-0 flex flex-wrap items-center gap-2.5 text-[13px] text-ink-2">
                Since the idea: <strong className={`num ${r.returnPct >= 0 ? 'up' : 'down'}`}>{pct(r.returnPct)}</strong>
                {r.outcome === 'TARGET' && <span className="chip chip-up">Target hit</span>}
                {r.outcome === 'STOP' && <span className="chip chip-down">Exit level hit</span>}
              </p>
              {r.trail.length > 0 && (
                <div className="mt-2 flex gap-0 border border-line">
                  {r.trail.map((d) => (
                    <div
                      key={d.date}
                      className="flex flex-1 flex-col items-center gap-0.5 border-r border-line px-1.5 py-2 last:border-r-0"
                    >
                      <span className="font-mono text-[9px] uppercase tracking-[0.06em] text-ink-3">
                        {d.date.slice(5)}
                      </span>
                      <span className="num text-[11px] font-semibold text-ink">
                        {naira(d.close)}
                      </span>
                      <span className={`num text-[10px] font-semibold ${d.returnPct >= 0 ? 'up' : 'down'}`}>
                        {d.returnPct > 0 ? '+' : ''}{d.returnPct.toFixed(1)}%
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
          <p className={pickWhy}>{p.rationale}</p>
          <PickLists
            up={{ label: 'Why it could rise', items: p.catalysts }}
            down={{ label: 'What could go wrong', items: p.risks }}
          />
        </div>
      )}
    </li>
  );
}

function Locked({ data }: { data: StockPicks }) {
  const count = data.run && 'buyCount' in data.run ? data.run.buyCount : 0;
  return (
    <section className="relative min-h-[440px] overflow-hidden border border-line bg-sheet p-5 max-[760px]:min-h-[480px] max-[760px]:p-3">
      <ul className={cx(ideaList, 'pointer-events-none select-none opacity-70 blur-[5px]')} aria-hidden="true">
        {['NGX', 'BANK', 'TELCO', 'OIL', 'FOOD'].map((s, i) => (
          <li key={s} className="border border-line bg-paper-2">
            <div className={row}>
              <span className={ideaName}>
                <strong className={ideaSym}>{s}••</strong>
                <span className={ideaCo}>Listed company</span>
              </span>
              <span className={ideaWhy}>The reasoning for this idea is shown to Pro members.</span>
              <span className={ideaNums}>
                <span className="num">₦••.••</span>
              </span>
              <span className={conv}>
                <Meter value={80 - i * 12} />
              </span>
            </div>
          </li>
        ))}
      </ul>
      <div className="absolute left-1/2 top-1/2 flex w-[min(92%,520px)] -translate-x-1/2 -translate-y-1/2 flex-col items-center gap-2.5 border border-line bg-sheet p-7 text-center shadow-[var(--shadow-pop)] max-[760px]:p-[22px] [&_h3]:m-0 [&_h3]:font-display [&_h3]:text-[24px] [&_h3]:font-medium [&_h3]:tracking-[-0.02em] [&_h3]:text-ink [&_p]:m-0 [&_p]:mb-1.5 [&_p]:text-[13px] [&_p]:leading-[1.55] [&_p]:text-ink-2">
        <span className="grid size-12 place-items-center bg-cobalt-tint text-cobalt-deep">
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
        <Link to="/app/billing" className="btn btn-accent">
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
    <div className={page.stack}>
      <header className={page.head}>
        <h1>Stock ideas</h1>
        <p>
          The AI reads NGX prices, company filings and business news, then picks a few stocks worth buying for each
          period.
        </p>
      </header>

      <div className={page.tabs} role="tablist" aria-label="Period">
        {TABS.map(([key, label]) => (
          <button
            key={key}
            type="button"
            role="tab"
            aria-selected={horizon === key}
            className={tab(horizon === key)}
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
          <div className="skeleton" style={{ height: 120 }} />
          <div className="skeleton" style={{ height: 360 }} />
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
          <section className="relative flex flex-col gap-3 overflow-hidden bg-[linear-gradient(115deg,#111318_0%,#1a1d23_60%,#0f1115_100%)] px-6 py-5 text-paper max-[760px]:p-5">
            <div className="flex flex-wrap items-center gap-3 font-mono text-[10.5px] uppercase tracking-[0.06em] text-on-dark-3">
              <span className="chip chip-white">{data.label}</span>
              <span>Updated {relative(run.createdAt, now)}</span>
            </div>
            {run.marketView && (
              <p className="m-0 line-clamp-3 max-w-[1000px] text-[13.5px] leading-[1.6] text-on-dark-2">{run.marketView}</p>
            )}
            {data.previous && (
              <div className="font-mono text-[10.5px] text-on-dark-3 [&_strong]:text-paper">
                Last batch ({data.previous.period}): buy ideas{' '}
                <strong className="num">{pct(data.previous.buyAvgReturn)}</strong> on average, All-Share{' '}
                <strong className="num">{pct(data.previous.asiReturn)}</strong>
              </div>
            )}
          </section>

          <section className={card}>
            <div className="card-row-head">
              <div>
                <h3>What to buy</h3>
                <p>Strongest idea first. Tap one for the full reasoning, target and exit level.</p>
              </div>
            </div>
            {run.buys.length === 0 ? (
              <p className="faint">No buy ideas this time: the AI sees nothing worth buying for {data.label}.</p>
            ) : (
              <ul className={ideaList}>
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
            <section className={card}>
              <div className="card-row-head">
                <div>
                  <h3>Stay away from</h3>
                </div>
              </div>
              <ul className="m-0 flex list-none flex-col gap-2.5 p-0">
                {others.map((p) => (
                  <li
                    key={p.symbol}
                    className="grid grid-cols-[auto_auto_minmax(0,1fr)] items-center gap-3 text-[12.5px] text-ink-2 max-[760px]:grid-cols-[auto_minmax(0,1fr)]"
                  >
                    <span className="chip chip-down">{OTHER[p.action]}</span>
                    <strong className="font-mono text-ink">{p.symbol}</strong>
                    <span className="max-[760px]:col-span-full">{firstSentence(p.rationale)}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </>
      )}

      <p className="m-0 max-w-[900px] text-[11.5px] leading-[1.5] text-ink-3">
        These are AI-generated research ideas, not financial advice. Prices can fall as well as rise; only invest money
        you can afford to lose, and speak to a licensed stockbroker before you buy.
      </p>
    </div>
  );
}
