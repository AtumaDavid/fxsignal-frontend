import { Link, useNavigate } from 'react-router-dom';
import { Icon } from '../../components/Icon';
import {
  FeedBanner,
  EventRow,
  OutcomeTag,
  SessionMap,
} from '../../components/Market';
import { OpenTrades } from '../../components/OpenTrades';
import { SessionDial } from '../../components/SessionDial';
import { GettingStarted } from '../../components/GettingStarted';
import { AlertsBanner } from '../../components/AlertsBanner';
import { GuardrailBanner } from '../../components/Guardrails';
import { SignalTicket, TicketSkeleton } from '../../components/SignalTicket';
import { TicketSize } from '../../components/PositionSizer';
import { OutlookSummary } from './Outlook';
import { Empty } from '../../components/ui/Empty';
import { useDashboard } from '../../lib/dashboard';
import {
  dayDate,
  callLabel,
  directionTone,
  duration,
  longDate,
  signedPips,
  time,
  tzLabel,
  useMedia,
  useNow,
  PAIRS,
  price,
  signedPercent,
} from '../../lib/format';
import { usePrefs } from '../../lib/prefs';
import { usePerformance } from '../../lib/usePerformance';
import type { DashboardData, PairCode } from '../../lib/types';

export function lastPrice(data: DashboardData | null, pair: PairCode) {
  return data?.prices.find((p) => p.pairCode === pair)?.price ?? null;
}

export default function Overview() {
  const { data, loading } = useDashboard();
  const { timeZone } = usePrefs();
  const now = useNow(30_000);
  const perf = usePerformance(365);
  const navigate = useNavigate();
  const phone = useMedia('(max-width: 760px)');

  const open = data?.marketStatus === 'OPEN';
  const next = data ? new Date(data.stats.nextRefresh) : null;
  const totals = perf.data?.totals;

  return (
    <>
      <div className="m-ticker" aria-label="Last prices">
        {PAIRS.map((pair) => {
          const q = data?.prices.find((x) => x.pairCode === pair);
          const ch = q?.changePercent ?? null;
          return (
            <div key={pair}>
              <b>{pair}</b>
              <span>
                <strong className="num">{price(pair, q?.price)}</strong>
                <em className={`num ${ch === null ? '' : ch >= 0 ? 'up' : 'down'}`}>
                  {signedPercent(ch)}
                </em>
              </span>
            </div>
          );
        })}
      </div>
      <section className="ov-hero" aria-label="Session now">
        <SessionDial size={phone ? 120 : 210} marketOpen={open || !data} label="UTC" />
        <div className="ov-hero-copy">
          <span className="ov-hero-eyebrow">
            {longDate(new Date(now), timeZone)}
            {data && (open ? ` · ${data.currentSession} session` : ' · Weekend')}
          </span>
          <h1>
            {!data
              ? 'Overview'
              : open
                ? (data.killzoneLabel ?? 'Market open')
                : 'Markets are closed'}
          </h1>
          <p>
            {!data
              ? 'Loading the current window…'
              : open
                ? data.playbookHint
                : `Spot FX reopens ${dayDate(data.stats.nextRefresh, timeZone)} at ${time(data.stats.nextRefresh, timeZone)} ${tzLabel(timeZone)}. Use the weekend for next week's preparation.`}
          </p>
        </div>
        <div className="ov-hero-next">
          <span>{open ? 'Next signal in' : 'Market opens in'}</span>
          <strong>{next ? duration(next.getTime() - now) : '—'}{phone && next ? ` · ${time(next, timeZone)}` : ''}</strong>
          <em>
            {next
              ? `${dayDate(next, timeZone)}, ${time(next, timeZone)} ${tzLabel(timeZone)}`
              : 'Asia, London and New York windows'}
          </em>
        </div>
      </section>

      <div className="stack">
        <FeedBanner />
        <GuardrailBanner />
        <AlertsBanner />
        <GettingStarted />

        <section className="kpis" aria-label="Track record">
          <div className="kpi">
            <span
              className="label"
              data-tip="Targets ÷ (targets + stops). Only trades whose entry actually triggered count; early exits, cancellations and neutral calls are excluded."
            >
              Hit rate
            </span>
            <div className="kpi-value">
              {totals?.hitRate !== null && totals?.hitRate !== undefined ? (
                <>
                  {totals.hitRate.toFixed(1)}
                  <small>%</small>
                </>
              ) : (
                '—'
              )}
            </div>
            <span className="kpi-note">
              {totals
                ? `${totals.hits} of ${totals.scored} triggered trades`
                : 'Triggered trades only'}
            </span>
          </div>
          <div className="kpi">
            <span
              className="label"
              data-tip="Total pips won minus pips lost across settled trades, including early exits. Pips are measured from the middle of the entry zone."
            >
              Net pips
            </span>
            <div
              className={`kpi-value ${totals && totals.netPips !== 0 ? (totals.netPips > 0 ? 'up' : 'down') : ''}`}
            >
              {totals ? signedPips(totals.netPips) : '—'}
            </div>
            <span className="kpi-note">
              {perf.data
                ? `Last ${perf.data.appliedDays} days, both pairs`
                : 'Settled signals'}
            </span>
          </div>
          <div className="kpi">
            <span
              className="label"
              data-tip="Signals whose result is known. Neutral and cancelled signals are listed but never scored."
            >
              Signals settled
            </span>
            <div className="kpi-value">
              {totals ? totals.signals - totals.pending : '—'}
            </div>
            <span className="kpi-note">
              {totals
                ? `${totals.breakeven ?? 0} breakeven · ${totals.closedEarly} closed early · ${totals.cancelled} cancelled · ${totals.neutral} neutral`
                : 'In the history window'}
            </span>
          </div>
          <div className="kpi kpi-lilac">
            <span
              className="label"
              data-tip="When the next session window opens: Asia 00:00, London 07:00, New York 12:00 UTC."
            >
              {open ? 'Next signal' : 'Market opens'}
            </span>
            <div className="kpi-value num">
              {next ? duration(next.getTime() - now) : '—'}
            </div>
            <span className="kpi-note">
              {next
                ? `${dayDate(next, timeZone)}, ${time(next, timeZone)} ${tzLabel(timeZone)}`
                : 'Asia, London and New York windows'}
            </span>
          </div>
        </section>

        <div className="ov-section-head">
          <div>
            <h2>{open || !data ? 'Current signals' : 'Week ahead'}</h2>
            {open && data && (
              <p>
                {data.currentSession} window
                {data.predictions[0]
                  ? ` · until ${time(data.predictions[0].expiresAt, timeZone)} ${tzLabel(timeZone)}`
                  : ''}
              </p>
            )}
          </div>
          <Link to={open || !data ? '/app/signals' : '/app/outlook'}>
            {open || !data ? 'Charts & reasoning' : 'Full outlook'}
          </Link>
        </div>

        {loading && !data ? (
          <div className="grid-2">
            <TicketSkeleton />
            <TicketSkeleton />
          </div>
        ) : open ? (
          data && data.predictions.length > 0 ? (
            <div className="grid-2">
              {data.predictions.map((prediction) => (
                <SignalTicket
                  key={prediction.id}
                  prediction={prediction}
                  last={lastPrice(data, prediction.pairCode)}
                  size={<TicketSize prediction={prediction} />}
                  onOpen={() => navigate(`/app/plan/${prediction.id}`)}
                  onLogTrade={() => navigate(`/app/plan/${prediction.id}?log=1`)}
                />
              ))}
            </div>
          ) : (
            <div className="panel">
              <Empty icon="signal" title="No signal for this window yet">
                Signals are built from live multi-timeframe data at the start of
                each window. If the providers are slow, the background job
                retries every 10 minutes.
              </Empty>
            </div>
          )
        ) : data && data.weeklyOutlook.length > 0 ? (
          <div className="grid-2">
            {data.weeklyOutlook.map((outlook) => (
              <OutlookSummary
                key={outlook.id}
                outlook={outlook}
                last={lastPrice(data, outlook.pairCode)}
              />
            ))}
          </div>
        ) : (
          <div className="panel">
            <Empty icon="layers" title="Next week's outlook is being prepared">
              The weekend outlook is built from monthly-to-hourly structure and
              the week-ahead calendar.
            </Empty>
          </div>
        )}

        <OpenTrades />

        <SessionMap marketOpen={open} />

        <div className="ov-pair">
          <section className="card ov-list">
            <div className="card-row-head">
              <div>
                <h2>Upcoming catalysts</h2>
                <p>
                  USD, EUR and JPY releases · {longDate(new Date(now), timeZone)} ·{' '}
                  {tzLabel(timeZone)}
                </p>
              </div>
              <Link to="/app/calendar">Calendar</Link>
            </div>
            {data && data.events.length > 0 ? (
              <div className="ev-list">
                {data.events.slice(0, 5).map((event) => (
                  <EventRow key={event.id} event={event} />
                ))}
              </div>
            ) : (
              <Empty icon="calendar" title="Nothing scheduled">
                No upcoming releases in the calendar feed.
              </Empty>
            )}
          </section>

          <section className="card ov-list">
            <div className="card-row-head">
              <div>
                <h2>Recent outcomes</h2>
                <p>Settled against the price path</p>
              </div>
              <Link to="/app/performance">History</Link>
            </div>
            {data && data.history.length > 0 ? (
              <div className="ev-list">
                {data.history.slice(0, 5).map((p) => {
                  const pips = p.outcome?.movementPips;
                  return (
                    <Link className="oc-row" key={p.id} to={`/app/plan/${p.id}`}>
                      <span className={`chip chip-${directionTone(p.direction)}`}>
                        {callLabel(p)}
                      </span>
                      <span className="ev-copy">
                        <strong>{p.pairCode}</strong>
                        <span>
                          {dayDate(p.validFrom, timeZone)} · {p.session}
                        </span>
                      </span>
                      <OutcomeTag status={p.outcome?.status ?? 'PENDING'} />
                      <span
                        className={`num oc-pips${pips ? (pips > 0 ? ' up' : ' down') : ''}`}
                      >
                        {pips !== null && pips !== undefined && pips !== 0
                          ? signedPips(pips)
                          : '—'}
                      </span>
                    </Link>
                  );
                })}
              </div>
            ) : (
              <Empty icon="activity" title="No settled signals yet">
                Outcomes appear here once a signal window closes and is replayed
                against the candles.
              </Empty>
            )}
          </section>
        </div>

        <p className="disclaimer">
          <Icon name="info" size={14} />
          FXSignal is market context for research and education. It is not
          financial advice, and past results do not predict future ones.
        </p>
      </div>

    </>
  );
}
