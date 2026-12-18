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
import { cx, dialDark } from '../../components/ui/tw';

const sectionLink =
  'inline-flex items-center whitespace-nowrap pb-1 font-mono text-[11.5px] font-semibold uppercase tracking-[0.08em] text-cobalt-deep no-underline hover:text-ink hover:underline hover:underline-offset-3 max-[760px]:min-h-11 max-[760px]:text-[12px] pointer-coarse:min-h-11';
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
      <div className="mb-3.5 hidden grid-cols-2 gap-2 max-[760px]:grid" aria-label="Last prices">
        {PAIRS.map((pair) => {
          const q = data?.prices.find((x) => x.pairCode === pair);
          const ch = q?.changePercent ?? null;
          return (
            <div key={pair} className="flex min-w-0 flex-col gap-0.5 border border-line bg-sheet px-3.5 py-3">
              <b className="font-mono text-[10.5px] font-semibold uppercase tracking-[0.08em] text-ink-3">{pair}</b>
              <span className="flex items-baseline justify-between gap-1.5">
                <strong className="num font-mono text-[18px] font-semibold tracking-[-0.02em] text-ink">
                  {price(pair, q?.price)}
                </strong>
                <em
                  className={cx(
                    'num font-mono text-[12px] font-semibold not-italic',
                    ch === null ? 'text-ink-3' : ch >= 0 ? 'text-cobalt-deep' : 'text-vermilion-deep'
                  )}
                >
                  {signedPercent(ch)}
                </em>
              </span>
            </div>
          );
        })}
      </div>
      <section
        className={cx(
          'relative flex flex-wrap items-center gap-8 overflow-hidden bg-[linear-gradient(115deg,#111318_0%,#1a1d23_60%,#0f1115_100%)] px-[34px] py-8 text-paper',
          "before:absolute before:inset-x-0 before:top-0 before:h-[3px] before:bg-[linear-gradient(90deg,var(--color-amber)_0_84px,rgba(245,246,248,0.14)_84px)] before:content-['']",
          'max-[760px]:grid max-[760px]:grid-cols-[116px_minmax(0,1fr)] max-[760px]:items-center max-[760px]:gap-x-4 max-[760px]:gap-y-1.5 max-[760px]:px-5 max-[760px]:py-[22px] max-[760px]:[grid-template-areas:"dial_eyebrow""dial_title""copy_copy""next_next"]',
          'max-[420px]:grid-cols-[92px_minmax(0,1fr)] max-[420px]:px-4 max-[420px]:py-[18px]',
          'max-[760px]:[&_.dial]:[grid-area:dial] max-[420px]:[&_.dial]:origin-left max-[420px]:[&_.dial]:scale-[0.82]',
          dialDark
        )}
        aria-label="Session now"
      >
        <SessionDial size={phone ? 120 : 210} marketOpen={open || !data} label="UTC" />
        <div className="flex min-w-0 flex-[1_1_340px] flex-col gap-2.5 max-[760px]:contents">
          <h1 className="font-display text-[clamp(36px,4.6vw,54px)] font-medium leading-[0.98] tracking-[-0.03em] text-paper max-[760px]:self-start max-[760px]:text-[30px] max-[760px]:[grid-area:title] max-[420px]:text-[26px]">
            {!data
              ? 'Overview'
              : open
                ? (data.killzoneLabel ?? 'Market open')
                : 'Markets are closed'}
          </h1>
          <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-sky max-[760px]:self-end max-[760px]:text-[10px] max-[760px]:[grid-area:eyebrow]">
            {longDate(new Date(now), timeZone)}
            {data && (open ? `, ${data.currentSession} session` : ', Weekend')}
          </span>
          <p className="max-w-[54ch] text-[15px] leading-[1.55] text-on-dark-2 max-[760px]:mt-2.5 max-[760px]:text-[14px] max-[760px]:[grid-area:copy]">
            {!data
              ? 'Loading the current window…'
              : open
                ? data.playbookHint
                : `Spot FX reopens ${dayDate(data.stats.nextRefresh, timeZone)} at ${time(data.stats.nextRefresh, timeZone)} ${tzLabel(timeZone)}. Use the weekend for next week's preparation.`}
          </p>
        </div>
        <div className="flex flex-[0_1_236px] flex-col gap-1 border border-l-2 border-white/14 border-l-amber bg-white/5 px-5 pb-[18px] pt-5 max-[760px]:mt-3 max-[760px]:basis-auto max-[760px]:flex-row max-[760px]:items-center max-[760px]:justify-between max-[760px]:gap-2.5 max-[760px]:px-3.5 max-[760px]:py-3 max-[760px]:[grid-area:next]">
          <span className="whitespace-nowrap font-mono text-[10.5px] font-semibold uppercase tracking-[0.12em] text-sky">{open ? 'Next signal in' : 'Market opens in'}</span>
          <strong className="whitespace-nowrap font-mono text-[38px] font-semibold leading-[1.05] tracking-[-0.05em] text-paper max-[760px]:text-[26px]">{next ? duration(next.getTime() - now) : '—'}{phone && next ? `, ${time(next, timeZone)}` : ''}</strong>
          <em className="text-[12px] not-italic leading-[1.45] text-on-dark-3 max-[760px]:hidden">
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
                ? `${totals.breakeven ?? 0} breakeven, ${totals.closedEarly} closed early, ${totals.cancelled} cancelled, ${totals.neutral} neutral`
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

        <div className="mt-2 flex flex-wrap items-end justify-between gap-x-5 gap-y-3 max-[760px]:mt-0">
          <div className="flex min-w-0 flex-[1_1_320px] flex-col gap-1">
            <h2 className="font-display text-[30px] font-medium leading-[1.05] tracking-[-0.025em] text-ink max-[760px]:text-[24px]">{open || !data ? 'Current signals' : 'Week ahead'}</h2>
            {open && data && (
              <p className="text-[13.5px] leading-[1.5] text-ink-3 max-[760px]:hidden">
                {data.currentSession} window
                {data.predictions[0]
                  ? `, until ${time(data.predictions[0].expiresAt, timeZone)} ${tzLabel(timeZone)}`
                  : ''}
              </p>
            )}
          </div>
          <Link className={sectionLink} to={open || !data ? '/app/signals' : '/app/outlook'}>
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

        <div className="flex flex-wrap items-start gap-4">
          <section className="card flex min-w-0 flex-[1_1_440px] flex-col gap-3">
            <div className="card-row-head">
              <div>
                <h2>Upcoming catalysts</h2>
                <p>
                  USD, EUR and JPY releases, {longDate(new Date(now), timeZone)},{' '}
                  {tzLabel(timeZone)}
                </p>
              </div>
              <Link to="/app/calendar">Calendar</Link>
            </div>
            {data && data.events.length > 0 ? (
              <div className="flex flex-col">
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

          <section className="card flex min-w-0 flex-[1_1_440px] flex-col gap-3">
            <div className="card-row-head">
              <div>
                <h2>Recent outcomes</h2>
                <p>Settled against the price path</p>
              </div>
              <Link to="/app/performance">History</Link>
            </div>
            {data && data.history.length > 0 ? (
              <div className="flex flex-col">
                {data.history.slice(0, 5).map((p) => {
                  const pips = p.outcome?.movementPips;
                  return (
                    <Link
                      className="grid grid-cols-[auto_minmax(0,1fr)_auto_72px] items-center gap-3 px-2 py-3 text-ink no-underline hover:bg-paper-2 max-[760px]:grid-cols-[auto_minmax(0,1fr)_auto_auto] max-[760px]:gap-2.5 [&+&]:border-t [&+&]:border-line"
                      key={p.id} to={`/app/plan/${p.id}`}>
                      <span className={`chip chip-${directionTone(p.direction)} text-[11px]`}>
                        {callLabel(p)}
                      </span>
                      <span className="flex min-w-0 flex-col gap-0.5">
                        <strong className="text-[14px] font-semibold leading-[1.3] text-ink">{p.pairCode}</strong>
                        <span className="text-[12.5px] leading-[1.4] text-ink-3">
                          {dayDate(p.validFrom, timeZone)}, {p.session}
                        </span>
                      </span>
                      <OutcomeTag status={p.outcome?.status ?? 'PENDING'} />
                      <span
                        className={cx(
                          'num min-w-0 text-right font-mono text-[12.5px]',
                          pips ? (pips > 0 ? 'font-semibold text-cobalt-deep' : 'font-semibold text-vermilion-deep') : 'text-ink-3'
                        )}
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
