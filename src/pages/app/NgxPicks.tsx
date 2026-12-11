import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Icon } from '../../components/Icon';
import { Empty, Spinner } from '../../components/ui/Empty';
import { ngxApi } from '../../lib/api';
import { relative, useNow } from '../../lib/format';
import type { NgxHorizon, NgxPick, NgxPickRun, NgxPicksOverview } from '../../lib/types';
import { naira } from './Ngx';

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
    <article className={`pk-card pk-${p.action.toLowerCase()}`}>
      <header className="pk-head">
        <Link to={`/admin/ngx/${encodeURIComponent(p.symbol)}`} className="pk-name">
          <strong>{p.symbol}</strong>
          <span>{p.name}</span>
        </Link>
        <span className={`chip chip-lg ${a.tone}`}>{a.label}</span>
      </header>

      <div className="pk-conv" aria-label={`Conviction ${p.conviction} of 100`}>
        <span>Conviction</span>
        <span className="pk-meter" aria-hidden="true">
          <span style={{ width: `${p.conviction}%` }} />
        </span>
        <strong className="num">{p.conviction}</strong>
      </div>

      <div className="pk-levels">
        <div>
          <span>Entry</span>
          <strong className="num">{naira(p.entryPrice)}</strong>
        </div>
        <div className="pk-target">
          <span>Target</span>
          <strong className="num">{p.target === null ? '—' : naira(p.target)}</strong>
          {p.target !== null && <em className="num">{pct(away(p.target, p.entryPrice))}</em>}
        </div>
        <div className="pk-stop">
          <span>Stop</span>
          <strong className="num">{p.stop === null ? '—' : naira(p.stop)}</strong>
          {p.stop !== null && <em className="num">{pct(away(p.stop, p.entryPrice))}</em>}
        </div>
      </div>

      {scored && (
        <div className="pk-result">
          <span>
            Since the pick <strong className={`num ${(r.returnPct ?? 0) >= 0 ? 'up' : 'down'}`}>{pct(r.returnPct)}</strong>
          </span>
          <span className="faint">
            Index {pct(r.asiPct)} · last {naira(r.last)}
          </span>
          <span className={`chip ${r.outcome === 'TARGET' ? 'chip-up' : r.outcome === 'STOP' ? 'chip-down' : 'chip-flat'}`}>
            {OUTCOME[r.outcome]}
          </span>
        </div>
      )}

      <p className="pk-why">{p.rationale}</p>

      {(p.catalysts.length > 0 || p.risks.length > 0) && (
        <div className="pk-lists">
          {p.catalysts.length > 0 && (
            <div>
              <span className="pk-list-label">Catalysts</span>
              <ul>
                {p.catalysts.map((c) => (
                  <li key={c}>{c}</li>
                ))}
              </ul>
            </div>
          )}
          {p.risks.length > 0 && (
            <div className="pk-risks">
              <span className="pk-list-label">Risks</span>
              <ul>
                {p.risks.map((c) => (
                  <li key={c}>{c}</li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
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
      <section className="pk-hero">
        <div className="pk-hero-chips">
          <span className="chip chip-white">{run.period}</span>
          <span className="pk-hero-meta">
            Made {relative(run.createdAt, now)} · prices of {run.priceDate ?? '—'} · {run.newsCount} news items read
          </span>
        </div>
        <h2>Market view for {run.label}</h2>
        <p>{run.marketView}</p>
        <div className="pk-hero-stats">
          <div>
            <span>Picks</span>
            <strong>{run.picks.length}</strong>
          </div>
          <div>
            <span>Buy ideas</span>
            <strong>{buys.length}</strong>
          </div>
          <div>
            <span>Buys since</span>
            <strong className="num">{avg === null ? 'Not yet' : pct(avg)}</strong>
          </div>
          <div>
            <span>All-Share since</span>
            <strong className="num">{asi === null ? 'Not yet' : pct(asi)}</strong>
          </div>
        </div>
      </section>

      <div className="pk-grid">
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
    <div className="ngx">
      <header className="ngx-head">
        <div className="wa-head">
          <span className="wa-eyebrow">Research · admin only</span>
          <h1>AI stock picks</h1>
          <p>
            The AI reads the latest NGX prices, its own indicators, company filings and business news, then makes its
            calls for each horizon. Every pick is tracked against the All-Share Index afterwards.
          </p>
        </div>
        <div className="ngx-head-actions">
          <button
            type="button"
            className="btn btn-plum"
            disabled={!data?.enabled || data.running || starting}
            onClick={() => void runNow()}
            data-tip="Runs the AI now for the selected horizon. Takes about a minute."
          >
            {data?.running || starting ? <Spinner size={18} /> : <Icon name="sparkle" size={18} />}
            {data?.running ? 'Analysing…' : 'Run now'}
          </button>
        </div>
      </header>

      <div className="wa-tabs" role="tablist" aria-label="Horizon">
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

      {viewing && (
        <div className="ngx-notice pk-viewing">
          Showing the {viewing.period} run from {relative(viewing.createdAt, now)}.
          <button type="button" className="btn btn-white" onClick={() => setViewing(null)}>
            Back to latest
          </button>
        </div>
      )}

      {data?.running && (
        <div className="ngx-notice" role="status">
          <Spinner size={18} /> The AI is reading the market for {data.label}. This takes about a minute.
        </div>
      )}
      {data?.lastError && !data.running && (
        <div className="bl-notice error" role="status">
          Last run failed: {data.lastError}
        </div>
      )}

      {error && !data ? (
        <section className="card">
          <Empty icon="sparkle" title="Picks unavailable">
            {error}
          </Empty>
        </section>
      ) : !data ? (
        <div className="stack">
          <div className="skeleton" style={{ height: 240, borderRadius: 32 }} />
          <div className="skeleton" style={{ height: 420, borderRadius: 32 }} />
        </div>
      ) : !data.enabled ? (
        <section className="card">
          <Empty icon="sparkle" title="AI analysis is off">
            Set AI_ANALYSIS_ENABLED=true and DEEPSEEK_API_KEY in the API .env to turn on AI picks.
          </Empty>
        </section>
      ) : !run ? (
        !data.running && (
          <section className="card">
            <Empty icon="sparkle" title={`No picks for ${data.label} yet`}>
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
                        <button type="button" className="open-pill" onClick={() => void open(h.id)}>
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

      <p className="ngx-foot">
        AI-generated research from public data, for internal use. Not investment advice. Picks are checked against real
        symbols and prices before they are saved; the model's reasoning can still be wrong.
      </p>
    </div>
  );
}
