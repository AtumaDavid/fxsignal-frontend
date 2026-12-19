import { useEffect, useState } from 'react';
import { Link, useSearchParams, useNavigate } from 'react-router-dom';
import { Icon } from '../../components/Icon';
import { OutcomeTag } from '../../components/Market';
import { Empty } from '../../components/ui/Empty';
import {
  ExposurePanel,
  GuardrailBanner,
  GuardrailHint,
} from '../../components/Guardrails';
import {
  dayDate,
  callLabel,
  directionTone,
  price,
  signedPips,
  time,
  tzLabel,
} from '../../lib/format';
import { useJournal } from '../../lib/journal';
import { usePrefs } from '../../lib/prefs';
import type { JournalBreakdown, UserTrade } from '../../lib/types';
import { Stat, TicketStats } from '../../components/ui/Ticket';
import { page } from '../../components/ui/page';
import { cx } from '../../components/ui/tw';
import { ConfirmModal } from '../../components/ui/ConfirmModal';
import { journalApi } from '../../lib/api';

function pipClass(value: number | null | undefined) {
  if (value === null || value === undefined) return 'faint';
  return value > 0 ? 'up' : value < 0 ? 'down' : '';
}

/** How a journal trade closed, for tracing win / loss / scratch. */
function closeLabel(t: UserTrade) {
  if (t.exitPrice === null) {
    if (
      t.entryPrice !== null &&
      t.stopPrice !== null &&
      Math.abs(t.stopPrice - t.entryPrice) < t.entryPrice * 1e-9
    )
      return 'BE protected';
    return t.stopPrice !== null || t.targetPrice !== null
      ? 'Watching'
      : 'Open';
  }
  if (t.exitReason === 'target') return 'Target (auto)';
  if (t.exitReason === 'stop') return 'Stop (auto)';
  if (t.exitReason === 'breakeven') return 'Breakeven';
  if (t.exitReason === 'mt5' || t.source === 'mt5') return 'MT5';
  return 'Manual';
}

/**
 * One group of the user's closed trades (a pair or a session): net pips as a
 * bar that grows left (losing) or right (winning) from the middle, scaled to
 * the biggest group so they compare at a glance.
 */
function EdgeTable({
  title,
  hint,
  rows,
}: {
  title: string;
  hint: string;
  rows: JournalBreakdown[];
}) {
  const scale = Math.max(1, ...rows.map((r) => Math.abs(r.netPips)));
  return (
    <section className="panel">
      <div className="panel-head">
        <div>
          <h2 data-tip={hint}>{title}</h2>
        </div>
      </div>
      <div className="grid">
        {rows.map((row) => {
          const width = (Math.abs(row.netPips) / scale) * 50;
          return (
            <div className="grid grid-cols-[minmax(110px,1fr)_minmax(80px,1.3fr)_auto] items-center gap-4 border-t border-line px-2 py-3 first:border-t-0 max-[760px]:grid-cols-[minmax(0,1fr)_auto] max-[760px]:gap-x-3 max-[760px]:gap-y-2 max-[760px]:px-1" key={row.key}>
              <div className="grid gap-0.5 [&>strong]:text-[13.5px] [&>strong]:font-medium [&>strong]:text-ink [&>span]:font-mono [&>span]:text-[10.5px] [&>span]:text-ink-3">
                <strong>{row.key}</strong>
                <span className="faint num">
                  {row.trades} {row.trades === 1 ? 'trade' : 'trades'},{' '}
                  {row.winRate === null
                    ? '—'
                    : `${row.winRate.toFixed(0)}% won`}
                </span>
              </div>
              <div className="relative h-1.5 bg-paper-3 max-[760px]:col-span-full max-[760px]:row-start-2" aria-hidden="true">
                <span className="absolute -inset-y-[3px] left-1/2 w-px bg-line-heavy" />
                <span
                  className={cx('absolute inset-y-0', row.netPips >= 0 ? 'bg-cobalt' : 'bg-vermilion')}
                  style={
                    row.netPips >= 0
                      ? { left: '50%', width: `${width}%` }
                      : { right: '50%', width: `${width}%` }
                  }
                />
              </div>
              <div className="grid min-w-[72px] gap-0.5 text-right [&>strong]:font-mono [&>strong]:text-[14px] [&>strong]:font-medium [&>span]:font-mono [&>span]:text-[10.5px] [&>span]:text-ink-3">
                <strong className={`num ${pipClass(row.netPips)}`}>
                  {signedPips(row.netPips)}
                </strong>
                <span
                  className="faint num"
                  data-tip="Average pips per closed trade."
                >
                  {signedPips(row.avgPips)} avg
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}

/** "London is your best session" style read-out, once there is enough data. */
function edgeInsight(
  bySession: JournalBreakdown[],
  byPair: JournalBreakdown[]
) {
  const ranked = (rows: JournalBreakdown[]) =>
    rows.filter((r) => r.trades >= 2);
  const sessions = ranked(bySession);
  const pairs = ranked(byPair);
  const parts: string[] = [];
  if (sessions.length >= 2) {
    const best = sessions[0];
    const worst = sessions[sessions.length - 1];
    parts.push(
      `Your best session is ${best.key} (${signedPips(best.netPips)} over ${best.trades} trades)` +
        (worst.netPips < 0
          ? `; ${worst.key} is costing you (${signedPips(worst.netPips)}).`
          : '.')
    );
  }
  if (pairs.length >= 2 && pairs[0].netPips !== pairs[1].netPips) {
    parts.push(
      `${pairs[0].key} has worked better for you than ${pairs[pairs.length - 1].key}.`
    );
  }
  return parts.join(' ');
}

export default function MyJournal() {
  const { data, error, reload } = useJournal();
  const [confirmClear, setConfirmClear] = useState(false);
  const [clearing, setClearing] = useState(false);
  const [clearError, setClearError] = useState<string | null>(null);
  const logged = data?.summary.logged ?? 0;

  async function clearJournal() {
    setClearing(true);
    setClearError(null);
    try {
      await journalApi.clear();
      await reload();
      setConfirmClear(false);
    } catch (e) {
      setClearError(e instanceof Error ? e.message : 'Could not clear the journal.');
    } finally {
      setClearing(false);
    }
  }
  const { timeZone } = usePrefs();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  // Deep link from an alert (?trade=<predictionId>): go to that trade's plan
  // page, so a breakeven alert lands on the trade.
  useEffect(() => {
    const id = params.get('trade');
    if (id) navigate(`/app/plan/${id}`, { replace: true });
  }, [params]);
  const summary = data?.summary;
  // How the engine's own trades ended on the signals you took.
  const engineCount = (status: string) =>
    (data?.trades ?? []).filter(
      (t) => (t.prediction.outcome?.status ?? 'PENDING') === status
    ).length;
  const winRate =
    summary && summary.closed > 0
      ? ((summary.wins / summary.closed) * 100).toFixed(1)
      : null;

  return (
    <>
      <div className={page.titleBar}>
        <div>
          <h1>My journal</h1>
          <p>
            The signals you actually traded, with your own entry, exit and
            notes, next to how the engine scored the same calls. Private to your
            account.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link to="/app/signals" className="btn btn-white">
            Current signals
          </Link>
          <Link to="/app/performance" className="btn btn-white">
            Signal history
          </Link>
          {logged > 0 && (
            <button type="button" className="btn btn-loss" onClick={() => setConfirmClear(true)}>
              <Icon name="close" size={16} /> Clear journal
            </button>
          )}
        </div>
      </div>
      {clearError && <div className="alert alert-error">{clearError}</div>}
      {confirmClear && (
        <ConfirmModal
          title="Clear your journal?"
          message={`This permanently deletes all ${logged} logged trade${logged === 1 ? '' : 's'}, with their entries, exits and notes, and resets your stats. It cannot be undone. If MT5 sync is on, positions opened before now are not imported again. Signals and the engine's record are not affected.`}
          confirmLabel={`Delete ${logged} trade${logged === 1 ? '' : 's'}`}
          danger
          busy={clearing}
          onCancel={() => setConfirmClear(false)}
          onConfirm={() => void clearJournal()}
        />
      )}

      <div className="stack">
        <GuardrailBanner />
        <GuardrailHint />
        <section className="kpis">
          <div className="kpi">
            <span className="label" data-tip="Trades you saved with Log trade.">
              Trades logged
            </span>
            <div className="kpi-value">{summary?.logged ?? '—'}</div>
            <span className="kpi-note">
              {summary
                ? `${summary.closed} closed, ${summary.open} open`
                : '—'}
            </span>
          </div>
          <div className="kpi">
            <span
              className="label"
              data-tip="Your closed trades that made pips ÷ all your closed trades."
            >
              Your win rate
            </span>
            <div className="kpi-value">
              {winRate ? (
                <>
                  {winRate}
                  <small>%</small>
                </>
              ) : (
                '—'
              )}
            </div>
            <span className="kpi-note">
              {summary
                ? `${summary.wins} wins, ${summary.losses} losses, ${summary.breakevens ?? 0} breakeven`
                : '—'}
            </span>
          </div>
          <div className={`kpi ${(summary?.netPips ?? 0) < 0 ? 'kpi-loss' : (summary?.netPips ?? 0) > 0 ? 'kpi-lilac' : ''}`}>
            <span
              className="label"
              data-tip="Your pips from your own entries and exits, on closed trades."
            >
              Your net pips
            </span>
            <div className={`kpi-value ${pipClass(summary?.netPips)}`}>
              {summary ? signedPips(summary.netPips) : '—'}
            </div>
            <span className="kpi-note">Closed trades</span>
          </div>
          <div className="kpi kpi-plum">
            <span
              className="label"
              data-tip="The engine's result on exactly the signals you traded, for comparison."
            >
              Engine, same signals
            </span>
            <div className={`kpi-value ${pipClass(summary?.engineNetPips)}`}>
              {summary ? signedPips(summary.engineNetPips) : '—'}
            </div>
            <span className="kpi-note">
              {data
                ? `${engineCount('HIT')} targets, ${engineCount('MISSED')} stops, ${engineCount('BREAKEVEN')} breakeven, ${engineCount('CLOSED_EARLY')} closed early, ${engineCount('PENDING')} open`
                : '—'}
            </span>
          </div>
        </section>

        {data && (data.summary.slippageTrades || data.summary.executionGapTrades) ? (
          <section className="panel">
            <div className="panel-head">
              <div>
                <h2>Execution</h2>
                <p>
                  Strategy vs execution: how your fills and costs compare with
                  the engine on the same signals
                </p>
              </div>
            </div>
            <TicketStats cols={3} className="m-5 mt-0">
              <Stat
                label={
                  <span data-tip="Your entry against the signal's own fill. Positive = you paid more on a buy or got less on a sell.">
                    Avg slippage
                  </span>
                }
                valueClass={pipClass(-(data.summary.avgSlippagePips ?? 0)) || undefined}
                value={
                  data.summary.avgSlippagePips == null
                    ? '—'
                    : `${data.summary.avgSlippagePips > 0 ? '+' : ''}${data.summary.avgSlippagePips.toFixed(2)}p`
                }
                note={`${data.summary.slippageTrades ?? 0} trades`}
              />
              <Stat
                label={
                  <span data-tip="Your pips minus the engine's on the same closed signals. Negative means execution (timing, slippage, early exits) cost you pips; positive means you did better than the rules.">
                    Execution gap
                  </span>
                }
                valueClass={pipClass(data.summary.executionGapPips) || undefined}
                value={
                  data.summary.executionGapPips == null
                    ? '—'
                    : `${signedPips(data.summary.executionGapPips)}p`
                }
                note={`${data.summary.executionGapTrades ?? 0} closed signals`}
              />
              <Stat
                label={
                  <span data-tip="Broker commission and swap from MT5, plus your configured commission on hand-logged trades.">
                    Costs
                  </span>
                }
                valueClass={pipClass((data.summary.commission ?? 0) + (data.summary.swap ?? 0)) || undefined}
                value={((data.summary.commission ?? 0) + (data.summary.swap ?? 0)).toFixed(2)}
                note="commission + swap"
              />
            </TicketStats>
          </section>
        ) : null}

        <ExposurePanel />

        {data && data.summary.closed > 0 && (
          <>
            <div className="mt-1 grid gap-1 [&>h2]:font-display [&>h2]:text-[22px] [&>h2]:font-medium [&>h2]:tracking-[-0.02em] [&>h2]:text-ink [&>p]:text-[12.5px] [&>p]:text-ink-3">
              <h2>Where you trade best</h2>
              <p>
                {edgeInsight(data.bySession ?? [], data.byPair ?? []) ||
                  'Closed trades grouped by session and pair. A clearer picture builds after a few trades in each.'}
              </p>
            </div>
            <div className="grid-2">
              <EdgeTable
                title="By session"
                hint="The session the signal was published in (Asia, London, New York)."
                rows={data.bySession ?? []}
              />
              <EdgeTable
                title="By pair"
                hint="Your closed trades on each pair."
                rows={data.byPair ?? []}
              />
            </div>
          </>
        )}

        <section className="panel">
          <div className="panel-head">
            <div>
              <h2>Your trades</h2>
              <p>
                Select a row to edit it or see the signal's chart and reasoning
              </p>
            </div>
          </div>
          {error && !data ? (
            <Empty icon="book" title="Journal unavailable">
              {error}
            </Empty>
          ) : !data ? (
            <div className="panel-body stack">
              {[0, 1, 2].map((i) => (
                <div key={i} className="skeleton" style={{ height: 34 }} />
              ))}
            </div>
          ) : data.trades.length === 0 ? (
            <Empty
              icon="book"
              title="No trades logged yet"
              action={
                <Link to="/app/signals" className="btn btn-secondary">
                  Open the current signals
                </Link>
              }
            >
              Open any signal (current, or past in Signal history) and choose “I
              took this trade”. Add your entry and exit, and your results appear
              here next to the engine's.
            </Empty>
          ) : (
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>Signal</th>
                    <th>Pair</th>
                    <th>Engine call</th>
                    <th>Your side</th>
                    <th className="r">Entry → exit</th>
                    <th className="r">Lots</th>
                    <th
                      className="r"
                      data-tip="Your entry against the signal's own fill. + = a worse price."
                    >
                      Slippage
                    </th>
                    <th className="r">Your pips</th>
                    <th>Close</th>
                    <th>Engine result</th>
                    <th className="r">Engine pips</th>
                    <th>Notes</th>
                  </tr>
                </thead>
                <tbody>
                  {data.trades.map((t) => {
                    const p = t.prediction;
                    const enginePips = p.outcome?.movementPips ?? null;
                    return (
                      <tr
                        key={t.id}
                        onClick={() => navigate(`/app/plan/${t.predictionId}`)}
                        style={{ cursor: 'pointer' }}
                      >
                        <td>
                          <span className="strong">
                            {dayDate(p.validFrom, timeZone)}
                          </span>{' '}
                          <span className="num faint">
                            {time(p.validFrom, timeZone)}
                          </span>
                        </td>
                        <td className="strong mono">{p.pairCode}</td>
                        <td>
                          <span
                            className={`tag tag-${directionTone(p.direction)}`}
                          >
                            {callLabel(p)}
                          </span>
                        </td>
                        <td>
                          {t.side === 'LONG' ? 'Long' : 'Short'}
                          {t.source === 'mt5' && (
                            <span
                              className="tag"
                              style={{ marginLeft: 6 }}
                              data-tip="Synced from MetaTrader 5: your real fills and lot size."
                            >
                              MT5
                            </span>
                          )}
                        </td>
                        <td className="r num">
                          {price(p.pairCode, t.entryPrice)} →{' '}
                          {t.exitPrice !== null
                            ? price(p.pairCode, t.exitPrice)
                            : 'open'}
                        </td>
                        <td className="r num">{t.lots ?? '—'}</td>
                        <td
                          className={`r num ${pipClass(t.slippagePips == null ? null : -t.slippagePips)}`}
                        >
                          {t.slippagePips == null
                            ? '—'
                            : `${t.slippagePips > 0 ? '+' : ''}${t.slippagePips.toFixed(1)}`}
                        </td>
                        <td className={`r num ${pipClass(t.pips)}`}>
                          {t.pips === null
                            ? '—'
                            : t.exitReason === 'breakeven'
                              ? 'BE'
                              : signedPips(t.pips)}
                        </td>
                        <td>
                          <span
                            className="faint"
                            data-tip={
                              t.exitReason === 'breakeven'
                                ? 'Scratched at entry: no gain, no loss.'
                                : undefined
                            }
                          >
                            {closeLabel(t)}
                          </span>
                        </td>
                        <td>
                          <OutcomeTag status={p.outcome?.status ?? 'PENDING'} />
                        </td>
                        <td className={`r num ${pipClass(enginePips)}`}>
                          {enginePips === null ? '—' : signedPips(enginePips)}
                        </td>
                        <td
                          style={{
                            maxWidth: 260,
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                          }}
                        >
                          {t.notes ?? <span className="faint">—</span>}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
          <div className="footnote">
            <Icon name="info" size={13} />
            Your pips are measured from your own entry to exit. Engine pips are
            from the middle of the entry zone. Breakeven scratches (BE) are
            kept out of wins and losses. Times in {tzLabel(timeZone)}.
          </div>
        </section>
      </div>

    </>
  );
}
