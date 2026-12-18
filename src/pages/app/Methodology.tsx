import {
  hourRange,
  localDiffersFromUtc,
  tzLabel,
  utcHourAs,
} from '../../lib/format';
import { page } from '../../components/ui/page';

const WINDOWS: [string, number, number, string][] = [
  ['Asia range', 0, 7, 'Mean reversion; mark the high and low for London'],
  ['London killzone', 7, 10, 'Break of the Asia range'],
  ['Late London', 10, 12, 'Continuation, or patience into New York'],
  ['New York killzone', 12, 15, 'Morning momentum usually sets the day'],
  ['New York afternoon', 15, 22, 'Manage open risk; clean retests only'],
];

/** Long-form document styles: numbered sections, square bullets, ruled tables. */
const doc = {
  layout: 'flex items-start gap-4 max-[900px]:flex-col',
  nav: 'sticky top-4 flex max-w-[280px] flex-[1_1_240px] flex-col gap-0.5 border border-line bg-sheet p-2.5 shadow-[var(--shadow-1)] max-[900px]:static max-[900px]:w-full max-[900px]:max-w-none max-[900px]:flex-none [&>span]:px-2.5 [&>span]:py-2 [&>span]:font-mono [&>span]:text-[10.5px] [&>span]:font-semibold [&>span]:uppercase [&>span]:tracking-[0.12em] [&>span]:text-ink-3 [&>a]:px-2.5 [&>a]:py-2 [&>a]:text-[13.5px] [&>a]:font-medium [&>a]:text-ink-2 [&>a]:no-underline hover:[&>a]:bg-paper-2 hover:[&>a]:text-ink',
  body: 'flex min-w-0 flex-[4_1_600px] flex-col gap-4',
  card: "flex min-w-0 scroll-mt-4 flex-col gap-4 border border-line bg-sheet px-8 py-[30px] shadow-[var(--shadow-1)] max-[760px]:px-5 max-[760px]:py-6 [&_p]:text-[14.5px] [&_p]:leading-[1.62] [&_p]:text-ink-2 [&_li]:text-[14.5px] [&_li]:leading-[1.62] [&_li]:text-ink-2 [&>p:first-of-type]:text-[16px] [&_ul]:grid [&_ul]:list-none [&_ul]:gap-2 [&_ul]:pl-0 [&_ul>li]:relative [&_ul>li]:block [&_ul>li]:pl-[18px] [&_ul>li]:before:absolute [&_ul>li]:before:left-0 [&_ul>li]:before:top-2 [&_ul>li]:before:size-1.5 [&_ul>li]:before:bg-amber [&_ul>li]:before:content-[''] [&_.table]:w-full [&_.table]:border-separate [&_.table]:border-spacing-0 [&_.table]:overflow-hidden [&_.table]:border [&_.table]:border-line [&_.table_td]:whitespace-normal",
  h: 'flex items-center gap-3.5 font-display text-[29px] font-medium leading-[1.1] tracking-[-0.02em] text-ink max-[760px]:text-[24px]',
  num: 'inline-flex size-11 flex-none items-center justify-center bg-ink font-mono text-[16px] font-semibold tracking-[-0.02em] text-sky',
};

export default function Methodology() {
  return (
    <>
      <div className={page.titleBar}>
        <div>
          <h1>Methodology</h1>
          <p>
            How a signal is built, published and scored. Nothing here is
            simulated or back-filled.
          </p>
        </div>
      </div>

      <div className={doc.layout}>
        <nav className={doc.nav} aria-label="On this page">
          <span>On this page</span>
          <a href="#m1">1. Context, execution, confirmation</a>
          <a href="#m2">2. Levels</a>
          <a href="#m3">3. Cadence</a>
          <a href="#m4">4. The H1 checkpoint</a>
          <a href="#m5">5. Scoring</a>
          <a href="#m6">6. Sessions and killzones</a>
          <a href="#m7">Limits</a>
        </nav>
      <article className={doc.body}>
        <section className={doc.card} id="m1">
          <h2 className={doc.h}><span className={doc.num}>1</span>Context, execution, confirmation</h2>
          <p>
            Each timeframe has one job. For each pair the engine computes EMA
            20/50/200, RSI 14, ATR 14 and swing structure on four timeframes and
            scores each from −100 to +100.
          </p>
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Timeframe</th>
                  <th>Role</th>
                  <th>What it decides</th>
                </tr>
              </thead>
              <tbody>
                {[
                  ['Daily', 'Context (55%)', 'The direction, together with H4'],
                  [
                    'H4',
                    'Context (45%)',
                    'The direction, together with the daily',
                  ],
                  [
                    'H1',
                    'Execution',
                    'Whether to trade at all, the entry zone and the stop',
                  ],
                  [
                    'M15',
                    'Trigger',
                    'The entry: a candle closing in the trade direction inside the zone. Never sets direction',
                  ],
                ].map(([tf, role, decides]) => (
                  <tr key={tf}>
                    <td className="strong">{tf}</td>
                    <td>{role}</td>
                    <td>{decides}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <ul>
            <li>
              A weighted daily + H4 score of +15 or more is{' '}
              <strong>Long</strong>, −15 or less <strong>Short</strong>,
              anything between <strong>Neutral</strong> (no trade).
            </li>
            <li>
              Daily and H4 must both point the trade's way: a strong daily
              with a flat or opposing H4 (or the reverse) is a stand-aside.
            </li>
            <li>
              If H1 points against that context, there is no execution that
              window: the call is published as Neutral with the reason.
            </li>
            <li>
              When H1 volatility is at least twice its usual level, the engine
              stands aside until it settles. The same setup (pair, direction
              and structure) is not published again within six hours.
            </li>
            <li>
              Confidence (15–92%) rises when daily and H4 agree, when H1 is
              aligned and when M15 already confirms. It falls when M15 disagrees
              and when a high-impact release lands inside the window (−10 per
              high, −3 per medium, capped at −20).
            </li>
            <li>
              Monthly and weekly charts are not used for intraday calls; they
              still drive the weekend outlook.
            </li>
          </ul>
        </section>

        <section className={doc.card} id="m2">
          <h2 className={doc.h}><span className={doc.num}>2</span>Levels: H1 execution, at least 1:2 after costs</h2>
          <ul>
            <li>
              The entry zone is centred on the current price and sized from H1
              ATR (8–28 pips wide). The entry fills only after price trades
              into it and an M15 candle then closes in the trade direction
              inside it, at that candle's close.
            </li>
            <li>
              The invalidation sits 3 pips beyond the last ten H1 bars of
              structure, and at least 12 pips past the zone.
            </li>
            <li>
              The 2R target is measured after costs: a typical spread plus
              slippage (EUR/USD 1.2, USD/JPY 1.5 pips) is built into it.
            </li>
            <li>
              <strong>News:</strong> no entry fills from 30 minutes before to
              30 minutes after a high-impact release for either currency of the
              pair. The playbook lists those times.
            </li>
            <li>
              <strong>One USD bet at a time:</strong> both pairs are USD trades.
              A new call on the same USD side as a trade already open or waiting
              on the other pair is published as Neutral. Long EUR/USD and short
              USD/JPY are both short USD. After 2R of closed losses in a day
              (UTC), nothing new is published until the next day.
            </li>
            <li>
              <strong>Spread:</strong> when a live spread is reported (from MT5
              terminals running the sync add-on) and it is above 2.0 pips on
              EUR/USD or 2.5 on USD/JPY, no new trade is published.
            </li>
            <li>
              The target is at least <strong>2× the risk</strong>, both measured
              from the middle of the zone, and is rounded outward so rounding
              can never cost reward.
            </li>
            <li>
              Three targets, a third of the position at each:{' '}
              <strong>TP1</strong> at 1R, <strong>TP2</strong> at the 2R target
              and <strong>TP3</strong> one more R beyond it (3R). At TP1 the
              stop moves to the entry, so the trade can no longer lose; at TP2
              it moves to TP1, locking in profit. If all three trade, the whole
              position makes 2R.
            </li>
            <li>
              If the structural stop would be wider than 60 pips, 1:2 cannot fit
              inside one window, so the engine stands aside instead of
              publishing a worse ratio.
            </li>
            <li>
              When the model review is enabled, a language model may keep the
              direction or downgrade it to Neutral, but never flip it or trade a
              window the engine stood aside on. Its levels go through the same
              limits; a target closer than 2R after costs is pushed out to 2R,
              and if that does not fit, the engine's levels are used.
            </li>
          </ul>
        </section>

        <section className={doc.card} id="m3">
          <h2 className={doc.h}><span className={doc.num}>3</span>Cadence</h2>
          <p>
            Signals follow the trading sessions, not a fixed clock. Each pair
            gets one call per window: <strong>Asia</strong> 00:00–07:00 UTC (a
            lighter read: only fully aligned setups at 70%+ confidence),{' '}
            <strong>London</strong> 07:00–12:00 and <strong>New York</strong>{' '}
            12:00–17:00. Nothing new is published from 17:00 to midnight, when
            liquidity thins out, or over the weekend, when the engine publishes
            a week-ahead outlook instead.
          </p>
          <p>
            <strong>Early re-checks.</strong> When a trade reaches its target or
            stop during London or New York, the pair is read again at the next
            H1 close instead of waiting for the next window. After a stop, H1
            must clearly agree with the daily/H4 context again (no revenge
            entries). At most two trades per pair per window, one re-check per
            H1 candle, and none in the last 45 minutes of a window.
          </p>
        </section>

        <section className={doc.card} id="m4">
          <h2 className={doc.h}><span className={doc.num}>4</span>The H1 checkpoint</h2>
          <p>
            H1 is the execution timeframe, so every closed H1 candle is a
            checkpoint for each open signal and trade. No model calls are
            involved; it uses the same indicators as the engine.
          </p>
          <ul>
            <li>
              <strong>Before entry: cancel.</strong> If the zone has not filled
              and H1 turns against the context, the daily/H4 context flips, or
              price closes beyond the invalidation level, the signal is{' '}
              <strong>cancelled</strong>. It was never a trade and is not
              scored. The pair is then re-read at a later H1 close, and a new
              entry needs H1 to clearly agree with the context again.
            </li>
            <li>
              <strong>After entry: exit early, only on two signs.</strong> The
              trade is closed early only when, on the same H1 close, price is
              back through the far side of the entry zone <em>and</em> H1 or H4
              now points against the trade. Either sign alone is ignored; that
              is what the stop is for.
            </li>
            <li>
              Early exits are recorded at the H1 close price as{' '}
              <strong>Closed early</strong>: counted in net pips and the pips
              curve, but kept out of the target/stop hit rate, so you can judge
              whether early exits help.
            </li>
          </ul>
        </section>

        <section className={doc.card} id="m5">
          <h2 className={doc.h}><span className={doc.num}>5</span>Scoring</h2>
          <p>
            After a window closes, its signal is replayed against M15 candles
            (H1 if M15 is unavailable):
          </p>
          <ol>
            <li>
              No position exists until price trades into the entry zone during
              the signal's window and an M15 candle then closes in the trade
              direction inside it; the fill is that candle's close. The close
              must come within four candles of price being in the zone. If the
              invalidation or TP1 trades first, or no candle confirms in the
              window, there is no trade. (Signals published before October 2026 filled
              at the zone midpoint as soon as price traded into the zone.)
            </li>
            <li>
              After the fill, whichever of invalidation or target trades first
              decides the result. If both fall inside one candle, the
              invalidation is assumed first.
            </li>
            <li>
              A moved stop applies from the candle after the target that moved
              it (inside one candle the order of high and low is unknown).
              Pips are measured from the real fill, so a confirmed entry that
              filled above or below the zone's middle costs a little more or
              less than 1R at the stop. Measured from the middle of the zone,
              the results for the whole position are: <strong>−1R</strong> at
              the stop,{' '}
              <strong>+⅓R</strong> when TP1 is booked and the rest returns to
              entry, <strong>+1⅓R</strong> after TP2 with the last third closed
              at TP1, <strong>+2R</strong> when all three targets trade.
            </li>
            <li>
              A trade that filled is followed after its window closes, even when
              newer signals are published, until its target or invalidation
              trades. Anything still open at the Friday close is closed there at
              the last price, since day trades are not held over the weekend
              gap.
            </li>
            <li>
              If a new window points the same way (or is neutral) while that
              trade is still open, nothing new is published: the open trade
              stays the pair's signal, marked <strong>Still valid</strong>, so
              one move is never counted twice. A new call in the opposite
              direction is published with a warning to close or reduce the open
              trade first.
            </li>
            <li>Neutral calls are stand-asides and are never scored.</li>
            <li>
              If no candles cover a window (for example after a long outage),
              the signal is marked unscored rather than judged against a later
              price.
            </li>
          </ol>
          <p>
            The hit rate counts only targets and invalidations; breakevens and
            early exits are in net pips but not the hit rate; cancelled signals
            and neutral calls are not scored. Pips are signed in the trade's
            direction.
          </p>
        </section>

        <section className={doc.card} id="m6">
          <h2 className={doc.h}><span className={doc.num}>6</span>Sessions and killzones</h2>
          <p>
            All windows are fixed in UTC, the clock the FX market is scheduled
            on. The last column shows the same window in your time zone (
            {tzLabel('local')}).
          </p>
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Window</th>
                  <th>UTC</th>
                  {localDiffersFromUtc() && (
                    <th>Your time ({tzLabel('local')})</th>
                  )}
                  <th>What to expect</th>
                </tr>
              </thead>
              <tbody>
                {WINDOWS.map(([name, start, end, note]) => (
                  <tr key={name}>
                    <td className="strong">{name}</td>
                    <td className="num">{hourRange(start, end, 'utc')}</td>
                    {localDiffersFromUtc() && (
                      <td className="num">{hourRange(start, end, 'local')}</td>
                    )}
                    <td>{note}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p>
            Killzones are the first hours of the London and New York cash
            sessions, when most of the day's range is usually set. Signal
            windows are separate: they open at{' '}
            {[0, 7, 12].map((h) => utcHourAs(h, 'utc')).join(', ')} UTC (Asia,
            London, New York)
            {localDiffersFromUtc()
              ? ` (${[0, 7, 12].map((h) => utcHourAs(h, 'local')).join(', ')} your time)`
              : ''}
            .
          </p>
        </section>

        <section className={doc.card} id="m7">
          <h2 className={doc.h}><span className={doc.num}>i</span>Limits</h2>
          <p>
            Two pairs only. Prices come from Twelve Data on a rate-limited
            plan and the calendar from ForexFactory's public feed, so a
            provider outage means no signal for that window rather than an
            invented one. FXSignal is research and education, not financial
            advice; it does not place orders or know your account.
          </p>
          <p>
            <strong>Costs matter more than most traders expect.</strong> On a
            typical 25-pip stop, a standard account's spread and slippage
            (about 1.2 pips on EUR/USD, 1.5 on USD/JPY) take around 0.05R from
            every trade. That is enough to turn a break-even approach into a
            losing one. A raw-spread account (tight spread plus a fixed
            commission), and staying out in the minutes around big news when
            spreads widen, keep more of each trade. Set your commission under
            Settings → Risk guardrails so the journal counts it.
          </p>
        </section>
      </article>
      </div>
    </>
  );
}
