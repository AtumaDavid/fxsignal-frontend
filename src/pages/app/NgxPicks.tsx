import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Icon } from '../../components/Icon';
import { Empty, Spinner } from '../../components/ui/Empty';
import { ngxApi } from '../../lib/api';
import { relative, useNow } from '../../lib/format';
import type { NgxHorizon, NgxPick, NgxPickRun, NgxPicksOverview } from '../../lib/types';
import { naira } from './Ngx';
import { page, tab, statusNote } from '../../components/ui/page';
import { cx } from '../../components/ui/tw';
import { Meter, PickLevels, PickLists, pickWhy } from '../../components/PickParts';

// AI stock picks (admin only). The model reads the stored NGX data, filings
// and news, and makes its own calls per horizon; each pick is then scored
// against the closes stored after it.

const TABS: [NgxHorizon, string][] = [
  ['WEEK', 'This week'],
  ['MONTH', 'This month'],
  ['QUARTER', 'This quarter'],
  ['LONG', 'Long term'],
];

const ACTION: Record<NgxPick['action'], { label: string; tone: string }> = {
  BUY: { label: 'Buy', tone: 'chip-plum' },
  HOLD: { label: 'Hold', tone: 'chip-up' },
  SELL: { label: 'Sell', tone: 'chip-down' },
  AVOID: { label: 'Avoid', tone: 'chip-flat' },
};

const OUTCOME: Record<NgxPick['result']['outcome'], string> = {
  TARGET: 'Target hit',
  STOP: 'Stopped',
  OPEN: 'Open',
  ENDED: 'Period ended',
};

function pct(v: number | null | undefined) {
  if (v == null || !Number.isFinite(v)) return '—';
  return `${v > 0 ? '+' : ''}${v.toFixed(2)}%`;
}

/** Distance of a level from the entry, as a signed %. */
function away(level: number | null, entry: number) {
  return level === null ? null : ((level - entry) / entry) * 100;
}

function PickCard({ p }: { p: NgxPick }) {
  const a = ACTION[p.action];
  const r = p.result;
  const scored = r.returnPct !== null;
  return (
    <article className="flex min-w-0 flex-col gap-4 border border-line bg-sheet p-6 text-ink shadow-[var(--shadow-sheet)] max-[760px]:px-[18px] max-[760px]:py-5">
      <header className="flex items-start justify-between gap-3">
        <Link
          to={`/admin/ngx/${encodeURIComponent(p.symbol)}`}
          className="group flex min-w-0 flex-col gap-0.5 text-ink no-underline"
        >
          <strong className="font-mono text-[22px] font-semibold leading-[1.05] tracking-[-0.02em] text-ink group-hover:underline group-hover:underline-offset-3">
            {p.symbol}
          </strong>
          <span className="truncate text-[12px] text-ink-3">{p.name}</span>
        </Link>
        <span className={`chip chip-lg ${a.tone}`}>{a.label}</span>
      </header>

      <div
        className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 font-mono text-[10.5px] uppercase tracking-[0.06em] text-ink-3"
        aria-label={`Conviction ${p.conviction} of 100`}
      >
        <span>Conviction</span>
        <Meter value={p.conviction} tone={p.action === 'BUY' || p.action === 'HOLD' ? 'up' : 'down'} />
        <strong className="num font-mono text-[12px] font-bold text-ink">{p.conviction}</strong>
      </div>

      <PickLevels
        levels={[
          { label: 'Entry', value: naira(p.entryPrice) },
          {
            label: 'Target',
            value: p.target === null ? '—' : naira(p.target),
            note: p.target !== null && pct(away(p.target, p.entryPrice)),
            tone: 'target',
          },
          {
            label: 'Stop',
            value: p.stop === null ? '—' : naira(p.stop),
            note: p.stop !== null && pct(away(p.stop, p.entryPrice)),
            tone: 'stop',
          },
        ]}
      />

      {scored && (
        <div className="flex flex-col gap-0 bg-paper-2">
          <div className="flex flex-wrap items-center gap-x-3.5 gap-y-2 px-3.5 py-3 text-[12.5px] text-ink-2">
            <span>
              Since the pick <strong className={`num ${(r.returnPct ?? 0) >= 0 ? 'up' : 'down'}`}>{pct(r.returnPct)}</strong>
            </span>
            <span className="faint">
              Index {pct(r.asiPct)}, last {naira(r.last)}
            </span>
            <span className={`chip ml-auto ${r.outcome === 'TARGET' ? 'chip-up' : r.outcome === 'STOP' ? 'chip-down' : 'chip-flat'}`}>
              {OUTCOME[r.outcome]}
            </span>
          </div>
          {r.trail.length > 0 && (
            <div className="flex gap-0 border-t border-line">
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
                  <span className={`num text-[10px] font-semibold ${d.changePct >= 0 ? 'up' : 'down'}`}>
                    {d.changePct > 0 ? '+' : ''}{d.changePct.toFixed(1)}%
                  </span>
                  <span className={`num text-[9px] ${d.returnPct >= 0 ? 'text-ink-2' : 'text-ink-3'}`}>
                    {d.returnPct > 0 ? '+' : ''}{d.returnPct.toFixed(1)}% total
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      <p className={pickWhy}>{p.rationale}</p>

      <PickLists
        up={{ label: 'Catalysts', items: p.catalysts }}
        down={{ label: 'Risks', items: p.risks }}
      />
    </article>
  );
}

function RunView({ run, now }: { run: NgxPickRun; now: number }) {
  const buys = run.picks.filter((p) => p.action === 'BUY');
  const scored = buys.filter((p) => p.result.returnPct !== null);
  const avg = scored.length ? scored.reduce((s, p) => s + (p.result.returnPct ?? 0), 0) / scored.length : null;
  const asi = run.picks.find((p) => p.result.asiPct !== null)?.result.asiPct ?? null;
  return (
    <>
      <section
        className={cx(
          'relative flex flex-col gap-4 overflow-hidden bg-[linear-gradient(115deg,#111318_0%,#1a1d23_60%,#0f1115_100%)] p-8 text-paper max-[760px]:px-5 max-[760px]:py-6',
          "before:absolute before:inset-x-0 before:top-0 before:h-[3px] before:bg-[linear-gradient(90deg,var(--color-amber)_0_84px,rgba(245,246,248,0.14)_84px)] before:content-['']"
        )}
      >
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="chip chip-white">{run.period}</span>
          <span className="font-mono text-[10.5px] uppercase tracking-[0.08em] text-on-dark-3">
            Made {relative(run.createdAt, now)}, prices of {run.priceDate ?? '—'}, {run.newsCount} news items read
          </span>
        </div>
        <h2 className="font-display text-[30px] font-medium leading-[1.08] tracking-[-0.025em] text-paper max-[760px]:text-[24px]">
          Market view for {run.label}
        </h2>
        <p className="m-0 max-w-[1100px] text-[14.5px] leading-[1.6] text-on-dark-2 max-[760px]:text-[13.5px]">
          {run.marketView}
        </p>
        <div className="mt-1 grid grid-cols-[repeat(auto-fit,minmax(150px,1fr))] gap-2 max-[760px]:grid-cols-2">
          {(
            [
              ['Picks', run.picks.length],
              ['Buy ideas', buys.length],
              ['Buys since', avg === null ? 'Not yet' : pct(avg)],
              ['All-Share since', asi === null ? 'Not yet' : pct(asi)],
            ] as const
          ).map(([label, value]) => (
            <div key={label} className="flex flex-col gap-0.5 border border-white/12 bg-white/6 px-4 py-3">
              <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.08em] text-on-dark-3">{label}</span>
              <strong className="num font-mono text-[22px] font-semibold tracking-[-0.03em] text-paper">{value}</strong>
            </div>
          ))}
        </div>
      </section>

      <div className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,460px),1fr))] items-start gap-4">
        {run.picks.map((p) => (
          <PickCard key={p.id} p={p} />
        ))}
      </div>
    </>
  );
}

export default function NgxPicks() {
  const now = useNow(30_000);
  const [horizon, setHorizon] = useState<NgxHorizon>('WEEK');
  const [data, setData] = useState<NgxPicksOverview | null>(null);
  const [viewing, setViewing] = useState<NgxPickRun | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [starting, setStarting] = useState(false);

  const load = useCallback(
    async (signal?: AbortSignal) => {
      try {
        setData(await ngxApi.picks(horizon, signal));
        setError(null);
      } catch (err) {
        if (signal?.aborted) return;
        setError(err instanceof Error ? err.message : 'Picks unavailable.');
      }
    },
    [horizon]
  );

  useEffect(() => {
    const c = new AbortController();
    setData(null);
    setViewing(null);
    void load(c.signal);
    return () => c.abort();
  }, [load]);

  // While a run is in progress, check every 5 seconds.
  useEffect(() => {
    if (!data?.running) return;
    const id = setInterval(() => void load(), 5_000);
    return () => clearInterval(id);
  }, [data?.running, load]);

  async function runNow() {
    setStarting(true);
    try {
      await ngxApi.runPicks(horizon);
      setViewing(null);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not start a run.');
    } finally {
      setStarting(false);
    }
  }

  async function open(id: number) {
    try {
      setViewing(await ngxApi.pickRun(id));
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Run unavailable.');
    }
  }

  const run = viewing ?? data?.latest ?? null;

  return (
    <div className={page.stack}>
      <header className={page.headRow}>
        <div className={page.head}>
          <h1>AI stock picks</h1>
          <p>
            The AI reads the latest NGX prices, its own indicators, company filings and business news, then makes its
            calls for each horizon. Every pick is tracked against the All-Share Index afterwards.
          </p>
        </div>
        <div className={page.actions}>
          <button
            type="button"
            className="btn btn-plum"
            disabled={!data?.enabled || data.running || starting}
            onClick={() => void runNow()}
            data-tip="Runs the AI now for the selected horizon. Takes about a minute."
          >
            {data?.running || starting ? <Spinner size={18} /> : <Icon name="activity" size={18} />}
            {data?.running ? 'Analysing…' : 'Run now'}
          </button>
        </div>
      </header>

      <div className={page.tabs} role="tablist" aria-label="Horizon">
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

      {viewing && (
        <div className={cx(page.notice, 'flex-wrap justify-between')}>
          Showing the {viewing.period} run from {relative(viewing.createdAt, now)}.
          <button type="button" className="btn btn-white" onClick={() => setViewing(null)}>
            Back to latest
          </button>
        </div>
      )}

      {data?.running && (
        <div className={page.notice} role="status">
          <Spinner size={18} /> The AI is reading the market for {data.label}. This takes about a minute.
        </div>
      )}
      {data?.lastError && !data.running && (
        <div className={statusNote('error')} role="status">
          Last run failed: {data.lastError}
        </div>
      )}

      {error && !data ? (
        <section className="card">
          <Empty icon="activity" title="Picks unavailable">
            {error}
          </Empty>
        </section>
      ) : !data ? (
        <div className="stack">
          <div className="skeleton" style={{ height: 240 }} />
          <div className="skeleton" style={{ height: 420 }} />
        </div>
      ) : !data.enabled ? (
        <section className="card">
          <Empty icon="activity" title="AI analysis is off">
            Set AI_ANALYSIS_ENABLED=true and DEEPSEEK_API_KEY in the API .env to turn on AI picks.
          </Empty>
        </section>
      ) : !run ? (
        !data.running && (
          <section className="card">
            <Empty icon="activity" title={`No picks for ${data.label} yet`}>
              Runs happen on their own: weekly picks every Monday from 07:00 Lagos time, monthly picks on the first
              trading day, quarterly and long-term picks at the start of each quarter. Or run one now.
            </Empty>
          </section>
        )
      ) : (
        <RunView run={run} now={now} />
      )}

      {data && data.history.length > 0 && (
        <section className="card">
          <div className="card-row-head">
            <div>
              <h3>Past runs</h3>
              <p>How each run's buy ideas have done against the All-Share Index since. Open one to see its picks.</p>
            </div>
          </div>
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Period</th>
                  <th>Made</th>
                  <th className="r">Picks</th>
                  <th className="r">Buys avg</th>
                  <th className="r">All-Share</th>
                  <th className="r">Targets / stops</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {data.history.map((h) => {
                  const beat = h.buyAvgReturn !== null && h.asiReturn !== null ? h.buyAvgReturn - h.asiReturn : null;
                  return (
                    <tr key={h.id}>
                      <td className="mono strong">{h.period}</td>
                      <td className="faint">{relative(h.createdAt, now)}</td>
                      <td className="r num">{h.picks}</td>
                      <td className={`r num strong ${beat === null ? '' : beat >= 0 ? 'up' : 'down'}`}>
                        {pct(h.buyAvgReturn)}
                      </td>
                      <td className="r num">{pct(h.asiReturn)}</td>
                      <td className="r num">
                        {h.targets} / {h.stops}
                      </td>
                      <td className="r">
                        <button type="button" className={page.pill} onClick={() => void open(h.id)}>
                          Open
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}

      <p className={page.foot}>
        AI-generated research from public data, for internal use. Not investment advice. Picks are checked against real
        symbols and prices before they are saved; the model's reasoning can still be wrong.
      </p>
    </div>
  );
}
