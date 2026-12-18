import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Icon } from '../components/Icon';
import { OutcomeTag } from '../components/Market';
import { PipsChart } from '../components/PipsChart';
import { BacktestReport } from '../components/BacktestReport';
import { Empty } from '../components/ui/Empty';
import { getPublicTrackRecord } from '../lib/api';
import {
  dayDate,
  directionLabel,
  directionTone,
  price,
  signedPips,
  time,
  tzLabel,
} from '../lib/format';
import { usePrefs } from '../lib/prefs';
import type { PublicTrackRecord } from '../lib/types';
import { Breakdown } from './app/Performance';
import { SiteFooter, SiteHeader } from './Landing';
import { btn, container, cx } from '../components/ui/tw';

const WINDOWS = [30, 90, 365] as const;

/**
 * Public, shareable track record: the same scored results signed-in users
 * see, with nothing filtered out.
 */
const stat = 'flex flex-col gap-1.5 border p-6 text-ink';
const statLabel = 'font-mono text-[10.5px] font-semibold uppercase tracking-[0.1em]';
const statValue = 'font-mono text-[34px] font-semibold leading-[1.05] tracking-[-0.045em] text-ink max-[760px]:text-[28px]';
const statNote = 'text-[12px] not-italic leading-[1.45]';

export default function TrackRecord() {
  const { timeZone } = usePrefs();
  const [days, setDays] = useState<(typeof WINDOWS)[number]>(90);
  const [record, setRecord] = useState<PublicTrackRecord | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    document.title = 'Track record, FXSignal';
    return () => {
      document.title = 'FXSignal: intraday FX reads you can check';
    };
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    setError(null);
    getPublicTrackRecord(days, controller.signal)
      .then(setRecord)
      .catch((err) => {
        if (!controller.signal.aborted)
          setError(
            err instanceof Error
              ? err.message
              : 'The track record is unavailable.'
          );
      });
    return () => controller.abort();
  }, [days]);

  async function share() {
    const url = `${window.location.origin}/track-record`;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      window.prompt('Copy this link', url);
    }
  }

  const t = record?.totals;

  return (
    <div className="flex min-h-screen flex-col bg-paper text-ink">
      <SiteHeader active="/track-record">
        <div className={cx(container, 'flex flex-wrap items-end justify-between gap-6 pb-12 pt-10 sm:pb-14 sm:pt-14')}>
          <div className="flex min-w-0 flex-[1_1_560px] flex-col items-start gap-3.5">
            <span className="inline-flex items-center gap-2 border border-white/20 bg-white/8 px-3.5 py-1.5 font-mono text-[10.5px] font-semibold uppercase tracking-[0.1em] text-paper">
              <i className="inline-block size-2 rounded-full bg-amber" /> Public, updated every 5 minutes
            </span>
            <h1 className="font-display text-[clamp(46px,7vw,80px)] font-medium leading-[0.95] tracking-[-0.04em] text-paper max-[760px]:text-[48px]">
              Track record
            </h1>
            <p className="max-w-[68ch] text-[16px] leading-[1.6] text-on-dark-2">
              Every signal FXSignal published, replayed against the price path
              after its window closed. Losing calls stay in. Only trades whose
              entry zone actually traded count toward the hit rate.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="inline-flex gap-0.5 border border-white/24 bg-white/10 p-[3px]" role="group" aria-label="Period">
              {WINDOWS.map((w) => (
                <button
                  key={w}
                  className={cx(
                    'h-8 cursor-pointer px-3 text-[13.5px] font-semibold transition-colors',
                    days === w ? 'bg-paper text-ink' : 'text-on-dark-2 hover:text-paper'
                  )}
                  aria-pressed={days === w}
                  onClick={() => setDays(w)}
                >
                  {w === 365 ? '1 year' : `${w} days`}
                </button>
              ))}
            </div>
            <button className={cx(btn.md, 'border border-paper bg-paper text-ink hover:border-amber hover:bg-amber hover:text-white')} onClick={() => void share()}>
              <Icon name={copied ? 'check' : 'external'} size={16} />
              {copied ? 'Link copied' : 'Copy link'}
            </button>
          </div>
        </div>
      </SiteHeader>

      <main className={cx(container, 'flex-1 py-8 sm:py-10')}>
        {error ? (
          <div className="card">
            <Empty icon="activity" title="Track record unavailable">
              {error}
            </Empty>
          </div>
        ) : (
          <div className="flex flex-col gap-4">
            <section className="grid grid-cols-[repeat(auto-fit,minmax(210px,1fr))] gap-3 max-[560px]:grid-cols-2" aria-label="Summary">
              <div className={cx(stat, 'border-line bg-sheet')}>
                <span className={cx(statLabel, 'text-ink-3')}>Hit rate</span>
                <strong className={statValue}>{t?.hitRate != null ? `${t.hitRate.toFixed(1)}%` : '—'}</strong>
                <em className={cx(statNote, 'text-ink-3')}>
                  {t
                    ? `${t.hits} target${t.hits === 1 ? '' : 's'}, ${t.misses} stop${t.misses === 1 ? '' : 's'}`
                    : '—'}
                </em>
              </div>
              <div className={cx(stat, 'border-line bg-sheet')}>
                <span className={cx(statLabel, 'text-ink-3')}>Net pips</span>
                <strong className={statValue}>{t ? signedPips(t.netPips) : '—'}</strong>
                <em className={cx(statNote, 'text-ink-3')}>Scored trades, both pairs</em>
              </div>
              <div className={cx(stat, 'border-line bg-sheet')}>
                <span className={cx(statLabel, 'text-ink-3')}>Signals published</span>
                <strong className={statValue}>{t?.signals ?? '—'}</strong>
                <em className={cx(statNote, 'text-ink-3')}>
                  {t
                    ? `${t.breakeven ?? 0} breakeven, ${t.closedEarly ?? 0} closed early, ${t.cancelled ?? 0} cancelled, ${t.neutral} neutral, ${t.notTriggered} not triggered`
                    : '—'}
                </em>
              </div>
              <div className={cx(stat, 'border-amber-line bg-amber-tint')}>
                <span className={cx(statLabel, 'text-amber-deep')}>Window</span>
                <strong className={statValue}>{days === 365 ? '1 year' : `${days} days`}</strong>
                <em className={cx(statNote, 'text-amber-deep')}>EUR/USD and USD/JPY</em>
              </div>
            </section>

            {record?.rStats && record.rStats.trades > 0 && (
              <section className="flex flex-col gap-5 bg-[linear-gradient(115deg,#111318_0%,#1a1d23_60%,#0f1115_100%)] p-8 text-paper max-[760px]:p-6">
                <div className="flex max-w-[820px] flex-col gap-2">
                  <h2 className="font-display text-[30px] font-medium tracking-[-0.025em] text-paper max-[760px]:text-[24px]">
                    In risk units (R)
                  </h2>
                  <p className="text-[14.5px] leading-[1.6] text-on-dark-2">
                    Each result divided by that trade's own stop, so a win of 2R
                    made twice what a loss cost, whatever the pair. Before spread
                    and commission, which take roughly 0.05R a trade.
                  </p>
                </div>
                <div className="grid grid-cols-[repeat(auto-fit,minmax(190px,1fr))] gap-3 max-[560px]:grid-cols-2 [&>div]:flex [&>div]:flex-col [&>div]:gap-1 [&>div]:border [&>div]:border-white/12 [&>div]:bg-plum-700 [&>div]:px-5 [&>div]:py-4 [&_span]:font-mono [&_span]:text-[10.5px] [&_span]:font-semibold [&_span]:uppercase [&_span]:tracking-[0.1em] [&_span]:text-on-dark-3 [&_strong]:font-mono [&_strong]:text-[30px] [&_strong]:font-semibold [&_strong]:leading-[1.1] [&_strong]:tracking-[-0.035em] [&_strong]:text-paper max-[560px]:[&_strong]:text-[24px]">
                  <div>
                    <span>Average per trade</span>
                    <strong>
                      {record.rStats.avgR === null
                        ? '—'
                        : `${record.rStats.avgR >= 0 ? '+' : '−'}${Math.abs(record.rStats.avgR).toFixed(2)}R`}
                    </strong>
                  </div>
                  <div>
                    <span>Total</span>
                    <strong>{`${record.rStats.totalR >= 0 ? '+' : '−'}${Math.abs(record.rStats.totalR).toFixed(1)}R`}</strong>
                  </div>
                  <div>
                    <span>Worst drawdown</span>
                    <strong>−{record.rStats.maxDrawdownR.toFixed(1)}R</strong>
                  </div>
                  <div>
                    <span>Scored trades</span>
                    <strong>{record.rStats.trades}</strong>
                  </div>
                </div>
                <p className="font-mono text-[11.5px] font-semibold tracking-[0.02em] text-sky">
                  At 1% risk per trade, the worst drawdown would have cost about{' '}
                  {record.rStats.maxDrawdownR.toFixed(1)}% of the account.
                </p>
              </section>
            )}

            {record?.carry && (
              <section className="card">
                <div className="flex flex-wrap items-start justify-between gap-x-5 gap-y-3">
                  <div className="card-head">
                    <h2>Carry bias, tracked live (research)</h2>
                    <p>
                      Each week, holding the higher-interest currency on five
                      major pairs. Not a signal: it is recorded in the open to
                      see whether the backtest holds up.
                    </p>
                  </div>
                  <span className="chip">Research</span>
                </div>
                <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,300px),1fr))] gap-3">
                  <div className="border border-cobalt-mist bg-cobalt-tint p-5 text-[14px] font-medium leading-[1.55] text-cobalt-deep">
                    {record.carry.positions > 0 ? (
                      <>
                        Since {record.carry.since ? dayDate(record.carry.since, timeZone) : 'the start'}:{' '}
                        {record.carry.weeks} weeks, {record.carry.positions} pair-weeks,{' '}
                        <span className="num">
                          {record.carry.avgUnits === null ? '—' : `${record.carry.avgUnits > 0 ? '+' : ''}${record.carry.avgUnits.toFixed(2)}`}
                        </span>{' '}
                        of a normal week's move per position, after costs, up{' '}
                        {Math.round((record.carry.upShare ?? 0) * 100)}% of the time.
                      </>
                    ) : (
                      'Tracking has started; the first week settles on a Monday.'
                    )}
                  </div>
                  <div className="border border-line bg-paper-2 p-5 text-[13.5px] leading-[1.55] text-ink-2">
                    Backtest 2018–2026: positive in 6 of 9 years, but not yet
                    proven. It needs about a year of live weeks before it can be
                    judged.
                  </div>
                </div>
              </section>
            )}

            <section className="panel">
              <div className="panel-head">
                <div>
                  <h2>Cumulative net pips</h2>
                  <p>Steps at each settlement, scored trades only</p>
                </div>
              </div>
              {!record ? (
                <div className="panel-body">
                  <div className="skeleton" style={{ height: 200 }} />
                </div>
              ) : record.curve.length > 0 ? (
                <PipsChart curve={record.curve} timeZone={timeZone} />
              ) : (
                <Empty
                  icon="activity"
                  title="No scored trades in this window"
                />
              )}
            </section>

            <div className="grid-2">
              <Breakdown title="By pair" rows={record?.byPair ?? []} />
              <Breakdown title="By session" rows={record?.bySession ?? []} />
            </div>

            <section className="panel">
              <div className="panel-head">
                <div>
                  <h2>Latest settled calls</h2>
                  <p>The 25 most recent, with the levels as published</p>
                </div>
              </div>
              {record && record.recent.length === 0 ? (
                <Empty
                  icon="activity"
                  title="No settled calls in this window"
                />
              ) : (
                <div className="table-wrap">
                  <table className="table">
                    <thead>
                      <tr>
                        <th>Published</th>
                        <th>Pair</th>
                        <th>Call</th>
                        <th>Session</th>
                        <th className="r">Entry</th>
                        <th className="r">Target</th>
                        <th className="r">Stop</th>
                        <th>Result</th>
                        <th className="r">Pips</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(record?.recent ?? []).map((c) => (
                        <tr key={c.id}>
                          <td>
                            <span className="strong">
                              {dayDate(c.validFrom, timeZone)}
                            </span>{' '}
                            <span className="num faint">
                              {time(c.validFrom, timeZone)}
                            </span>
                          </td>
                          <td className="strong mono">{c.pairCode}</td>
                          <td>
                            <span
                              className={`tag tag-${directionTone(c.direction)}`}
                            >
                              {directionLabel(c.direction)}
                            </span>
                          </td>
                          <td>{c.session}</td>
                          <td className="r num">
                            {price(c.pairCode, (c.entryLow + c.entryHigh) / 2)}
                          </td>
                          <td className="r num">
                            {price(c.pairCode, c.targetPrice)}
                          </td>
                          <td className="r num">
                            {price(c.pairCode, c.invalidationPrice)}
                          </td>
                          <td>
                            <OutcomeTag status={c.status} />
                          </td>
                          <td
                            className={`r num ${c.movementPips === null ? 'faint' : c.movementPips > 0 ? 'up' : c.movementPips < 0 ? 'down' : ''}`}
                          >
                            {c.movementPips === null
                              ? '—'
                              : signedPips(c.movementPips)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
              <div className="footnote">
                <Icon name="info" size={13} />
                Times in {tzLabel(timeZone)}. Fills at the middle of the entry
                zone; if target and stop trade in the same 15-minute candle, the
                stop counts first.
              </div>
            </section>

            <BacktestReport />

            <section
              className="panel panel-body"
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 16,
              }}
            >
              <div>
                <h2 style={{ fontSize: 15 }}>
                  See the next call before its window opens
                </h2>
                <p className="muted" style={{ fontSize: 15, marginTop: 4 }}>
                  Free account: every signal on both pairs, the weekly outlook
                  and your own trade journal.
                </p>
              </div>
              <div style={{ display: 'flex', gap: 8 }}>
                <Link to="/register" className="btn btn-primary">
                  Create a free account
                </Link>
                <a href="/#method" className="btn btn-ghost">
                  How scoring works
                </a>
              </div>
            </section>

            <p className="disclaimer">
              <Icon name="info" size={14} />
              Past results do not predict future results. FXSignal is market
              analysis for research and education, not investment advice.
            </p>
          </div>
        )}
      </main>
      <SiteFooter />
    </div>
  );
}
