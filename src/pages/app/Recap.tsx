import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Icon } from '../../components/Icon';
import { OutcomeTag } from '../../components/Market';
import { Empty } from '../../components/ui/Empty';
import { Select, type SelectOption } from '../../components/ui/Select';
import { getRecap } from '../../lib/api';
import {
  callLabel,
  dayDate,
  directionTone,
  signedPips,
  time,
  tzLabel,
} from '../../lib/format';
import { usePrefs } from '../../lib/prefs';
import type { Prediction, RecapGroup, WeeklyRecap } from '../../lib/types';
import { page } from '../../components/ui/page';
import { cx } from '../../components/ui/tw';

function tone(value: number | null | undefined) {
  if (value === null || value === undefined) return 'faint';
  return value > 0 ? 'up' : value < 0 ? 'down' : '';
}

function signedR(value: number | null | undefined) {
  if (value === null || value === undefined) return '—';
  return `${value > 0 ? '+' : value < 0 ? '−' : ''}${Math.abs(value).toFixed(2)}R`;
}

/** Result of one trade in R, from its pips and stop distance. */
function tradeR(p: Prediction) {
  const pips = p.outcome?.movementPips;
  if (pips === null || pips === undefined || !p.stopPips) return null;
  return pips / p.stopPips;
}

function weekLabel(monday: string) {
  const start = new Date(`${monday}T00:00:00Z`);
  const end = new Date(start.getTime() + 4 * 86_400_000);
  const fmt = new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
  });
  return `${fmt.format(start)} – ${fmt.format(end)}`;
}

function GroupTable({ title, rows }: { title: string; rows: RecapGroup[] }) {
  return (
    <section className="panel">
      <div className="panel-head">
        <h2>{title}</h2>
      </div>
      {rows.length === 0 ? (
        <Empty icon="activity" title="No closed trades" />
      ) : (
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>{title.replace('By ', '')}</th>
                <th className="r">Trades</th>
                <th className="r">W / L</th>
                <th className="r">Pips</th>
                <th className="r">R</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((g) => (
                <tr key={g.key}>
                  <td className="strong">{g.key}</td>
                  <td className="r num">{g.trades}</td>
                  <td className="r num">
                    {g.wins} / {g.losses}
                  </td>
                  <td className={`r num ${tone(g.netPips)}`}>
                    {signedPips(g.netPips)}
                  </td>
                  <td className={`r num ${tone(g.netR)}`}>{signedR(g.netR)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

export default function Recap() {
  const { timeZone } = usePrefs();
  const [week, setWeek] = useState('');
  const [data, setData] = useState<WeeklyRecap | null>(null);
  const [error, setError] = useState<string | null>(null);
  const navigate = useNavigate();

  useEffect(() => {
    const controller = new AbortController();
    setError(null);
    getRecap(week || undefined, controller.signal)
      .then((recap) => {
        setData(recap);
        if (!week) setWeek(recap.weekStart.slice(0, 10));
      })
      .catch((err) => {
        if (controller.signal.aborted) return;
        setError(err instanceof Error ? err.message : 'Recap unavailable.');
      });
    return () => controller.abort();
  }, [week]);

  const options: SelectOption<string>[] = (data?.weeks ?? []).map((w, i) => ({
    value: w,
    label: weekLabel(w),
    hint: i === 0 ? 'This week' : i === 1 ? 'Last week' : undefined,
  }));
  const e = data?.engine;
  const maxDay = Math.max(
    1,
    ...(data?.days ?? []).map((d) => Math.abs(d.netPips))
  );

  return (
    <>
      <div className={page.titleBar}>
        <div>
          <h1>Weekly recap</h1>
          <p>
            The week in one page: every signal and how it ended, the best and
            worst trades, and how your own trades went.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {options.length > 0 && (
            <Select
              label="Week"
              value={week}
              onChange={setWeek}
              options={options}
              active={false}
              minWidth={200}
            />
          )}
        </div>
      </div>

      {error && !data ? (
        <div className="panel">
          <Empty icon="activity" title="Recap unavailable">
            {error}
          </Empty>
        </div>
      ) : !data || !e ? (
        <div className="stack">
          <div className="skeleton" style={{ height: 110 }} />
          <div className="skeleton" style={{ height: 220 }} />
        </div>
      ) : (
        <div className="stack">
          <section className="kpis">
            <div className="kpi kpi-plum">
              <span
                className="label"
                data-tip="Sum of every closed trade's result in R (1R = the distance to the stop)."
              >
                Net result
              </span>
              <div className={`kpi-value ${tone(e.netR)}`}>
                {signedR(e.netR)}
              </div>
              <span className="kpi-note">
                <span className={tone(e.netPips)}>
                  {signedPips(e.netPips)}p
                </span>{' '}
                on closed trades
              </span>
            </div>
            <div className="kpi">
              <span
                className="label"
                data-tip="Targets ÷ (targets + stops). Breakevens and early exits are left out."
              >
                Win rate
              </span>
              <div className="kpi-value">
                {e.winRate === null ? (
                  '—'
                ) : (
                  <>
                    {e.winRate.toFixed(0)}
                    <small>%</small>
                  </>
                )}
              </div>
              <span className="kpi-note">
                {e.wins} win{e.wins === 1 ? '' : 's'}, {e.losses} loss{e.losses === 1 ? '' : 'es'}
              </span>
            </div>
            <div className="kpi">
              <span
                className="label"
                data-tip="Long or short calls published this week."
              >
                Signals
              </span>
              <div className="kpi-value">{e.signals}</div>
              <span className="kpi-note">
                {e.closed} closed, {e.open} open, {e.notTriggered} not
                triggered, {e.cancelled} cancelled
              </span>
            </div>
            <Link className="kpi kpi-lilac kpi-link" to="/app/journal">
              <span
                className="label"
                data-tip="Your journal trades on this week's signals."
              >
                Your week
              </span>
              <div className={`kpi-value ${tone(data.you.netPips)}`}>
                {data.you.closed > 0 ? `${signedPips(data.you.netPips)}p` : '—'}
              </div>
              <span className="kpi-note strong">
                {data.you.logged > 0
                  ? `${data.you.wins} win${data.you.wins === 1 ? '' : 's'}, ${data.you.losses} loss${data.you.losses === 1 ? '' : 'es'}, ${data.you.logged - data.you.closed} open`
                  : 'No trades logged, open your journal'}
              </span>
            </Link>
          </section>

          <section className="panel">
            <div className="panel-head">
              <div>
                <h2>Day by day</h2>
                <p>Net pips of the trades published each day</p>
              </div>
              {(e.best || e.worst) && (
                <div className="flex flex-wrap gap-1.5">
                  {e.best && (
                    <button
                      type="button"
                      className="chip chip-plum chip-btn"
                      onClick={() => navigate(`/app/plan/${e.best!.id}`)}
                    >
                      Best: {e.best.pairCode}{' '}
                      <span className="num">{signedPips(e.best.pips)}p</span>
                    </button>
                  )}
                  {e.worst && (
                    <button
                      type="button"
                      className="chip chip-down chip-btn"
                      onClick={() => navigate(`/app/plan/${e.worst!.id}`)}
                    >
                      Worst: {e.worst.pairCode}{' '}
                      <span className="num">{signedPips(e.worst.pips)}p</span>
                    </button>
                  )}
                </div>
              )}
            </div>
            <div className="grid min-h-[250px] grid-cols-5 items-end gap-3 px-[26px] pb-[26px] max-[760px]:min-h-[200px] max-[760px]:gap-1.5 max-[760px]:px-3 max-[760px]:pb-[18px]" role="img" aria-label={data.days.map((d) => `${d.date}: ${d.trades ? `${signedPips(d.netPips)} pips from ${d.trades} trade${d.trades === 1 ? '' : 's'}` : 'no trades'}`).join(', ')}>
              {data.days.map((d) => {
                const h = d.trades ? Math.max(14, (Math.abs(d.netPips) / maxDay) * 180) : 6;
                return (
                  <div className="flex min-w-0 flex-col items-center justify-end gap-2" key={d.date}>
                    <strong className={cx('num font-mono text-[13.5px] font-semibold tracking-[-0.02em]', d.trades ? (d.netPips > 0 ? 'text-cobalt-deep' : d.netPips < 0 ? 'text-vermilion-deep' : 'text-ink-3') : 'text-ink-3')}>
                      {d.trades ? `${signedPips(d.netPips)}p` : '—'}
                    </strong>
                    <span
                      className={cx('min-h-[3px] w-full max-w-[110px]', !d.trades ? 'bg-paper-3' : d.netPips >= 0 ? 'bg-[linear-gradient(180deg,var(--color-cobalt-bright),var(--color-cobalt))]' : 'bg-[linear-gradient(180deg,#e05a5a,var(--color-vermilion))]')}
                      style={{ height: h }}
                    />
                    <span className="text-center font-mono text-[10.5px] font-semibold uppercase leading-[1.3] tracking-[0.06em] text-ink-3">
                      {new Intl.DateTimeFormat('en-GB', {
                        weekday: 'short',
                        timeZone: 'UTC',
                      }).format(new Date(`${d.date}T12:00:00Z`))}
                      {d.trades > 0 ? `, ${d.trades} trade${d.trades === 1 ? '' : 's'}` : ''}
                    </span>
                  </div>
                );
              })}
            </div>
          </section>

          <div className="grid-2">
            <GroupTable title="By pair" rows={data.byPair} />
            <GroupTable title="By session" rows={data.bySession} />
          </div>

          <section className="panel">
            <div className="panel-head">
              <div>
                <h2>Every signal this week</h2>
                <p>Select one to see its chart, plan and how it played out</p>
              </div>
            </div>
            {data.trades.length === 0 ? (
              <Empty icon="signal" title="No signals this week" />
            ) : (
              <div className="table-wrap">
                <table className="table">
                  <thead>
                    <tr>
                      <th>Published</th>
                      <th>Pair</th>
                      <th>Call</th>
                      <th>Session</th>
                      <th>Result</th>
                      <th className="r">Pips</th>
                      <th className="r">R</th>
                      <th className="r">Details</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.trades.map((p) => {
                      const r = tradeR(p);
                      return (
                        <tr
                          key={p.id}
                          onClick={() => navigate(`/app/plan/${p.id}`)}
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
                              className={`chip chip-${directionTone(p.direction)}`}
                            >
                              {callLabel(p)}
                            </span>
                          </td>
                          <td>{p.session}</td>
                          <td>
                            <OutcomeTag
                              status={p.outcome?.status ?? 'PENDING'}
                            />
                          </td>
                          <td
                            className={`r num ${tone(p.outcome?.movementPips)}`}
                          >
                            {p.outcome?.movementPips === null ||
                            p.outcome?.movementPips === undefined
                              ? '—'
                              : signedPips(p.outcome.movementPips)}
                          </td>
                          <td className={`r num ${tone(r)}`}>{signedR(r)}</td>
                          <td className="r">
                            <Link
                              className={page.pill}
                              to={`/app/plan/${p.id}`}
                              onClick={(ev) => ev.stopPropagation()}
                            >
                              Open
                            </Link>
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
              Pips and R are for the whole position from the middle of the entry
              zone. Times in {tzLabel(timeZone)}.
            </div>
          </section>

          <div className="flex items-center justify-between gap-4 border border-line bg-sheet px-[26px] py-[22px] shadow-[var(--shadow-1)] max-[760px]:flex-wrap max-[760px]:p-[18px]">
            <div className="grid gap-1 [&>strong]:font-display [&>strong]:text-[23px] [&>strong]:font-medium [&>strong]:tracking-[-0.015em] [&>strong]:text-ink [&>span]:text-[13px] [&>span]:leading-[1.5] [&>span]:text-ink-3">
              <strong>Ready for next week?</strong>
              <span>
                The week-ahead outlook is published over the weekend: bias, key
                levels and scenarios for both pairs.
              </span>
            </div>
            <Link to="/app/outlook" className="btn btn-plum">
              Week ahead
            </Link>
          </div>
        </div>
      )}

    </>
  );
}
