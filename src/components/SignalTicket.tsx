import type { ReactNode } from 'react';
import { Icon, type IconName } from './Icon';
import { InfoTip } from './ui/InfoTip';
import { nextStep, type StepTone } from '../lib/nextStep';
import {
  PAIR_NAMES,
  callLabel,
  directionTone,
  duration,
  price,
  time,
  tzLabel,
  useNow,
} from '../lib/format';
import { usePrefs } from '../lib/prefs';
import { LIFECYCLE, reasonLabel } from '../lib/reasons';
import { tradeTargets } from '../lib/targets';
import type { LiveProgress, Prediction, TimeframeVote } from '../lib/types';
import { Stat, TicketHead, TicketStats, riskNote, tk } from './ui/Ticket';
import { cx } from './ui/tw';

/* ---- Ladder styling -------------------------------------------------------- */

const tickBase = 'absolute -translate-x-1/2';
const tickDot =
  "before:absolute before:-top-[5px] before:left-1/2 before:size-[7px] before:-translate-x-1/2 before:rounded-full before:bg-inherit before:content-['']";
const tickLabel =
  'after:absolute after:left-1/2 after:top-[19px] after:-translate-x-1/2 after:whitespace-nowrap after:font-mono after:text-[10px] after:font-semibold after:tracking-[0.04em] after:text-ink-3 after:content-[attr(data-label)]';
/** Price box under the ladder: stop (red), entry (green), target (neutral). */
const LABEL_TONE = {
  stop: { box: 'bg-vermilion-tint', text: 'text-vermilion-deep' },
  entry: { box: 'bg-cobalt-tint', text: 'text-cobalt-deep' },
  target: { box: 'bg-paper-2', text: '' },
} as const;

function LadderLabel({
  tone,
  label,
  tip,
  value,
  note,
}: {
  tone: keyof typeof LABEL_TONE;
  label: string;
  tip: string;
  value: ReactNode;
  note: string;
}) {
  const t = LABEL_TONE[tone];
  return (
    <div className={cx('grid min-w-0 gap-0.5 p-2.5 max-[560px]:p-2', t.box)}>
      <span data-tip={tip} className={cx('font-mono text-[10px] font-semibold uppercase tracking-[0.1em]', t.text || 'text-ink-3')}>
        {label}
      </span>
      <strong
        className={cx(
          'font-mono text-[16px] font-semibold tracking-[-0.03em] max-[560px]:text-[14px] max-[560px]:[overflow-wrap:anywhere]',
          tone === 'entry' ? 'whitespace-normal' : 'whitespace-nowrap max-[560px]:whitespace-normal',
          t.text || 'text-ink'
        )}
      >
        {value}
      </strong>
      <em className={cx('text-[11.5px] not-italic', t.text || 'text-ink-3')}>{note}</em>
    </div>
  );
}

const TF_SHORT: Record<string, string> = {
  MONTHLY: 'M',
  WEEKLY: 'W',
  DAILY: 'D',
  H4: 'H4',
  H1: 'H1',
  M15: 'M15',
};

export function engineLabel(engine: Prediction['engine']) {
  return engine === 'DEEPSEEK' ? 'Model-reviewed' : 'Rules only';
}

/**
 * Stop → entry → target laid out in the direction of the trade, so risk always
 * reads left and reward right (a short's axis is mirrored). The last known
 * price is marked when it is available.
 */
export function PriceLadder({
  prediction,
  last,
}: {
  prediction: Prediction;
  last?: number | null;
}) {
  const p = prediction;
  const mid = (p.entryLow + p.entryHigh) / 2;
  // NEUTRAL calls still carry geometry; orient by where the target sits.
  const rising =
    p.direction === 'LONG' ||
    (p.direction === 'NEUTRAL' && p.targetPrice >= mid);
  const tps = tradeTargets(p);
  const finalTarget = tps?.tp3 ?? p.targetPrice;
  const hits = p.live?.tpHits ?? 0;
  const points = [p.invalidationPrice, p.entryLow, p.entryHigh, finalTarget];
  if (last !== null && last !== undefined) points.push(last);
  const lo = Math.min(...points);
  const hi = Math.max(...points);
  const pad = (hi - lo) * 0.06 || 1e-6;
  const min = lo - pad;
  const max = hi + pad;
  const pos = (value: number) => {
    const pct = ((value - min) / (max - min)) * 100;
    return rising ? pct : 100 - pct;
  };
  const span = (a: number, b: number) => ({
    left: `${Math.min(pos(a), pos(b))}%`,
    width: `${Math.abs(pos(a) - pos(b))}%`,
  });
  const nearEdge = rising ? p.entryLow : p.entryHigh;
  const farEdge = rising ? p.entryHigh : p.entryLow;

  const pipSize = p.pairCode === 'EUR/USD' ? 0.0001 : 0.01;
  const pipsFromMid = (value: number) => Math.abs(value - mid) / pipSize;

  return (
    <div className="flex flex-col gap-3.5">
      <div
        className="relative h-10"
        role="img"
        aria-label={`Invalidation ${price(p.pairCode, p.invalidationPrice)}, entry ${price(p.pairCode, p.entryLow)} to ${price(p.pairCode, p.entryHigh)}, ${tps ? `TP1 ${price(p.pairCode, tps.tp1)}, TP2 ${price(p.pairCode, tps.tp2)}, TP3 ${price(p.pairCode, tps.tp3)}` : `target ${price(p.pairCode, p.targetPrice)}`}`}
      >
        <span className="absolute inset-x-0 top-2.5 h-1.5 bg-paper-3" />
        <span
          className="absolute top-2.5 h-1.5 bg-vermilion-tint shadow-[inset_0_0_0_1px_var(--color-vermilion-line)]"
          style={span(p.invalidationPrice, nearEdge)}
        />
        <span
          className="absolute top-2.5 h-1.5 bg-amber-tint shadow-[inset_0_0_0_1px_var(--color-amber-line)]"
          style={span(farEdge, finalTarget)}
        />
        <span
          className="absolute top-[7px] h-3 min-w-[6px] border border-cobalt-deep bg-cobalt"
          style={span(p.entryLow, p.entryHigh)}
        />
        <span
          className={cx(tickBase, 'top-1.5 h-3.5 w-0.5 bg-vermilion', tickDot, tickLabel)}
          data-label="Stop"
          style={{ left: `${pos(p.invalidationPrice)}%` }}
        />
        {tps ? (
          [tps.tp1, tps.tp2, tps.tp3].map((level, i) => (
            <span
              key={i}
              className={cx(
                tickBase,
                tickDot,
                tickLabel,
                i < 2 ? 'top-2 h-2.5 w-0.5' : 'top-1.5 h-3.5 w-0.5',
                hits > i ? 'bg-cobalt' : i < 2 ? 'bg-ink-3' : 'bg-amber-deep'
              )}
              data-label={`TP${i + 1}`}
              style={{ left: `${pos(level)}%` }}
              data-tip={`TP${i + 1} ${price(p.pairCode, level)}: close a third here.`}
            />
          ))
        ) : (
          <span
            className={cx(tickBase, 'top-1.5 h-3.5 w-0.5 bg-amber-deep', tickDot, tickLabel)}
            data-label="Target"
            style={{ left: `${pos(p.targetPrice)}%` }}
          />
        )}
        {last !== null && last !== undefined && (
          <span
            className="absolute bottom-0 top-0.5 w-0 border-l-2 border-dashed border-ink"
            style={{ left: `${pos(last)}%` }}
            data-tip="Last price, from the latest 15-minute candle."
          >
            <span className="absolute -top-0.5 left-[5px] whitespace-nowrap bg-sheet px-1 py-px font-mono text-[10px] font-bold uppercase tracking-[0.04em] text-ink">
              {price(p.pairCode, last)}
            </span>
          </span>
        )}
      </div>
      <div className="grid grid-cols-3 gap-2">
        <LadderLabel
          tone="stop"
          label="Stop"
          tip="Stop loss. If price trades here the idea is wrong; the trade is closed at this price."
          value={price(p.pairCode, p.invalidationPrice)}
          note={`−${pipsFromMid(p.invalidationPrice).toFixed(1)}p`}
        />
        <LadderLabel
          tone="entry"
          label="Entry zone"
          tip="Enter anywhere inside this range, after a 15-minute candle closes in the trade direction. No fill here means no trade."
          value={
            <>
              {price(p.pairCode, p.entryLow)}–{price(p.pairCode, p.entryHigh).slice(-3)}
            </>
          }
          note={`${((p.entryHigh - p.entryLow) / pipSize).toFixed(1)}p wide`}
        />
        {!tps && (
          <LadderLabel
            tone="target"
            label="Target"
            tip="Take profit. Always at least twice the distance to the stop (2R), measured from the middle of the zone."
            value={price(p.pairCode, p.targetPrice)}
            note={`+${pipsFromMid(p.targetPrice).toFixed(1)}p`}
          />
        )}
      </div>
      {tps && (
        <div className="grid grid-cols-3 gap-2">
          {[
            {
              level: tps.tp1,
              tip: 'TP1 (1R). Close a third, then move the stop to your entry: the trade can no longer lose.',
            },
            {
              level: tps.tp2,
              tip: 'TP2 (the 2R target). Close another third, then move the stop to TP1.',
            },
            {
              level: tps.tp3,
              tip: 'TP3 (one more R). Close the last third.',
            },
          ].map(({ level, tip }, i) => {
            const hit = hits > i;
            return (
              <div
                key={i}
                className={cx(
                  'flex min-w-0 flex-wrap items-baseline justify-between gap-x-2 px-3 py-[9px] max-[560px]:p-2',
                  hit ? 'bg-cobalt' : 'bg-amber-tint'
                )}
              >
                <span
                  data-tip={tip}
                  className={cx(
                    'font-mono text-[10px] font-semibold uppercase tracking-[0.08em]',
                    hit ? 'text-cobalt-tint' : 'text-amber-deep'
                  )}
                >
                  TP{i + 1}
                  {hit ? ' ✓' : ', ⅓'}
                </span>
                <strong
                  className={cx(
                    'font-mono text-[14px] font-semibold tracking-[-0.02em] tabular-nums',
                    hit ? 'text-white' : 'text-ink'
                  )}
                >
                  {price(p.pairCode, level)}
                </strong>
                <em className={cx('text-[11.5px] not-italic', hit ? 'text-cobalt-tint' : 'text-ink-3')}>
                  +{pipsFromMid(level).toFixed(1)}p
                </em>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

/** Role of each timeframe in the intraday model (older signals have no roles). */
const TF_ROLE: Record<string, string> = {
  DAILY: 'context',
  H4: 'context',
  H1: 'execution',
  M15: 'confirm',
};

const VOTE_TONE = {
  up: { box: 'bg-cobalt-tint', mark: 'bg-cobalt', text: 'text-cobalt-deep', role: 'text-cobalt-deep' },
  down: { box: 'bg-vermilion-tint', mark: 'bg-vermilion', text: 'text-vermilion-deep', role: 'text-vermilion-deep' },
  flat: { box: 'bg-paper-2', mark: 'bg-sheet', text: 'text-ink', role: 'text-ink-3' },
} as const;

/** Signals from the current model vote on Daily, H4, H1 and M15 only. */
export function isContextModel(votes: TimeframeVote[]) {
  return !votes.some(
    (v) => v.timeframe === 'MONTHLY' || v.timeframe === 'WEEKLY'
  );
}

export function TimeframeVotes({ votes }: { votes: TimeframeVote[] }) {
  const roles = isContextModel(votes);
  return (
    <div
      className="grid gap-2"
      style={{ gridTemplateColumns: `repeat(${votes.length}, minmax(0, 1fr))` }}
    >
      {votes.map((vote) => {
        const t = VOTE_TONE[directionTone(vote.bias)];
        return (
          <div
            key={vote.timeframe}
            className={cx('flex min-w-0 items-center gap-2.5 px-3 py-2.5', t.box)}
            title={`${vote.timeframe}: ${vote.bias.toLowerCase()} (${vote.score})`}
          >
            <b className={cx('block text-[12.5px] font-semibold leading-[1.25]', t.text)}>
              {TF_SHORT[vote.timeframe] ?? vote.timeframe}
            </b>
            <i className={cx('grid size-[30px] flex-none place-items-center not-italic', t.mark)} />
            <span className={cx('ml-auto font-mono text-[21px] font-semibold tracking-[-0.04em] tabular-nums', t.text)}>
              {vote.score > 0 ? `+${vote.score}` : vote.score}
            </span>
            {roles && TF_ROLE[vote.timeframe] && (
              <em className={cx('text-[11.5px] not-italic leading-[1.3]', t.role)}>{TF_ROLE[vote.timeframe]}</em>
            )}
          </div>
        );
      })}
    </div>
  );
}

const liveBox = 'grid gap-2.5 border border-transparent bg-paper-2 px-4 py-3.5';
const liveMeta = 'font-mono text-[10.5px] font-semibold uppercase tracking-[0.1em]';
const barLabel = 'absolute top-3.5 whitespace-nowrap font-mono text-[10px] font-semibold not-italic text-ink-3';
const LIVE_TONE = {
  base: { strong: 'text-ink', text: 'text-ink-3', bar: 'bg-paper-3' },
  target: { strong: 'text-cobalt-deep', text: 'text-cobalt-deep', bar: 'bg-cobalt-mist' },
  stopped: { strong: 'text-vermilion-deep', text: 'text-vermilion-deep', bar: 'bg-vermilion-line' },
} as const;

/**
 * Where the open signal stands, replayed from the newest M15 candles with the
 * same rules used to score it at expiry.
 */
export function LiveStatus({
  prediction,
  live,
}: {
  prediction: Prediction;
  live: LiveProgress;
}) {
  const { timeZone } = usePrefs();
  const p = prediction;
  const managed = tradeTargets(p) !== null;
  if (live.state === 'neutral') return null;

  const pipSize = p.pairCode === 'EUR/USD' ? 0.0001 : 0.01;
  const signedPips = (value: number) =>
    `${value > 0 ? '+' : value < 0 ? '−' : ''}${Math.abs(value).toFixed(1)}p`;

  let headline: string;
  let detail: string;
  let tone: 'up' | 'down' | 'flat' | '' = '';
  if (live.state === 'waiting' && live.stage === 'VOID') {
    headline = 'Setup void';
    detail = `${reasonLabel(live.voidReason) ?? ''}: no entry`;
  } else if (live.state === 'waiting' && live.stage === 'IN_ZONE') {
    headline = 'In the zone';
    detail = `Waiting for an M15 candle to close ${p.direction === 'LONG' ? 'up' : 'down'} inside it${
      live.touchedAt ? `, touched ${time(live.touchedAt, timeZone)}` : ''
    }`;
  } else if (live.state === 'waiting') {
    const last = live.lastPrice;
    const distance =
      last === null
        ? null
        : last > p.entryHigh
          ? (last - p.entryHigh) / pipSize
          : last < p.entryLow
            ? (p.entryLow - last) / pipSize
            : 0;
    headline = 'Waiting for entry';
    detail =
      distance === null
        ? 'Price has not traded into the entry zone yet'
        : `Price ${price(p.pairCode, last)}, ${distance.toFixed(1)}p from the zone`;
  } else if (live.state === 'running') {
    tone = (live.pips ?? 0) > 0 ? 'up' : (live.pips ?? 0) < 0 ? 'down' : '';
    const hits = live.tpHits ?? 0;
    const stage =
      hits >= 2
        ? 'TP1 + TP2 booked, stop at TP1'
        : hits === 1
          ? 'TP1 booked, stop at entry'
          : null;
    const toward = managed ? 'TP3' : 'target';
    headline = `Running ${live.pips !== null ? signedPips(live.pips) : ''}`;
    detail = stage
      ? `${stage}${live.progress !== null && live.progress >= 0 ? `, ${live.progress}% of the way to ${toward}` : ''}`
      : `Entry triggered ${live.filledAt ? time(live.filledAt, timeZone) : ''}${
          live.progress !== null
            ? live.progress >= 0
              ? `, ${live.progress}% of the way to ${toward}`
              : `, ${Math.abs(live.progress)}% of the way to the stop`
            : ''
        }`;
  } else {
    const hit = live.state === 'target';
    const hits = live.tpHits ?? 0;
    tone = hit ? 'up' : 'down';
    headline = !hit
      ? 'Invalidated'
      : !managed
        ? 'Target reached'
        : hits >= 3
          ? 'All 3 targets hit'
          : hits === 2
            ? 'TP2 hit, last third closed at TP1'
            : 'TP1 hit, rest closed at entry';
    detail = `${live.closedAt ? time(live.closedAt, timeZone) : ''}, ${
      live.pips !== null ? signedPips(live.pips) : ''
    }, final result is recorded when the window closes`;
  }

  const progress = live.progress ?? 0;
  const t = LIVE_TONE[live.state === 'target' || live.state === 'stopped' ? live.state : 'base'];
  return (
    <div className={liveBox} aria-live="polite">
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <span
          className={`dot ${live.state === 'running' ? 'dot-live' : tone ? `dot-${tone}` : ''}`}
        />
        <strong className={cx('font-mono text-[14px] font-semibold', t.strong)}>{headline}</strong>
        <span className={cx(liveMeta, t.text)}>{detail}</span>
        {live.asOf && (
          <span
            className={cx(liveMeta, t.text)}
            data-tip="Progress is replayed from closed 15-minute candles, so it can be up to about 15 minutes behind the live price."
          >
            as of {time(live.asOf, timeZone)} {tzLabel(timeZone)}
          </span>
        )}
      </div>
      {(live.state === 'running' ||
        live.state === 'target' ||
        live.state === 'stopped') && (
        <div className={cx('relative mb-3.5 h-2', t.bar)} aria-hidden="true">
          <span className="absolute -bottom-[3px] -top-[3px] left-1/2 w-0.5 -translate-x-1/2 bg-ink" />
          <span
            className={cx('absolute inset-y-0', progress >= 0 ? 'bg-cobalt' : 'bg-vermilion')}
            style={
              progress >= 0
                ? { left: '50%', width: `${progress / 2}%` }
                : { right: '50%', width: `${Math.abs(progress) / 2}%` }
            }
          />
          <em className={cx(barLabel, 'left-0')}>Stop</em>
          <em className={cx(barLabel, 'right-0')}>{managed ? 'TP3' : 'Target'}</em>
        </div>
      )}
    </div>
  );
}

const stepBase =
  "relative flex min-w-0 flex-1 flex-col items-center gap-1.5 pt-4 text-center font-mono text-[10px] font-semibold uppercase tracking-[0.04em] before:absolute before:inset-x-0 before:top-1.5 before:h-0.5 before:content-[''] first:before:left-1/2 last:before:right-1/2";
const dotBase = 'absolute left-1/2 top-px z-[1] size-3 -translate-x-1/2 rounded-full border-2';
const STEP_STATE = {
  off: { li: 'text-ink-3 before:bg-paper-3', dot: 'border-line-heavy bg-sheet' },
  done: { li: 'text-ink-2 before:bg-ink', dot: 'border-ink bg-ink' },
  now: {
    li: 'text-amber-deep before:bg-[linear-gradient(90deg,var(--color-ink)_50%,var(--color-paper-3)_50%)]',
    dot: 'border-ink bg-amber shadow-[0_0_0_3px_rgba(47,91,255,0.3)]',
  },
  ended: { li: 'text-ink-3 before:bg-vermilion-line', dot: 'border-vermilion bg-vermilion' },
} as const;

/**
 * Where a trade signal is in its life: waiting for the zone → in the zone
 * (waiting for the M15 confirmation) → entered → TP1 → TP2 → closed. A setup
 * that died before entry shows why.
 */
export function Lifecycle({ prediction }: { prediction: Prediction }) {
  const p = prediction;
  const o = p.outcome;
  const live = p.live;
  if (p.direction === 'NEUTRAL' || p.continuesId) return null;
  const noPosition =
    o && o.status !== 'PENDING' && o.movementPips === null
      ? (reasonLabel(o.reasonCode) ??
        (o.status === 'CANCELLED' ? 'Cancelled before entry' : 'No position'))
      : null;
  const voided = live?.stage === 'VOID' ? reasonLabel(live.voidReason) : null;
  const stopped = live?.state === 'stopped' || o?.status === 'MISSED';
  const stage =
    live?.stage ??
    (o && o.status !== 'PENDING' ? 'CLOSED' : 'WAITING_FOR_ZONE');
  const current = LIFECYCLE.findIndex((s) => s.stage === stage);
  const ended = noPosition ?? voided;
  return (
    <ol className="flex w-full items-start" aria-label="Trade lifecycle">
      {LIFECYCLE.map((step, i) => {
        const state = ended
          ? i === 0
            ? 'done'
            : 'off'
          : i < current
            ? 'done'
            : i === current
              ? 'now'
              : 'off';
        const label =
          step.stage === 'CLOSED' && stopped && i === current
            ? 'Stopped'
            : step.label;
        return (
          <li key={step.stage} className={cx(stepBase, STEP_STATE[state].li)}>
            <span className={cx(dotBase, STEP_STATE[state].dot)} aria-hidden="true" />
            <span>{label}</span>
          </li>
        );
      })}
      {ended && (
        <li className={cx(stepBase, STEP_STATE.ended.li)}>
          <span className={cx(dotBase, STEP_STATE.ended.dot)} aria-hidden="true" />
          <span>{ended}</span>
        </li>
      )}
    </ol>
  );
}

/** Times inside the window when no entry may fill (high-impact news). */
export function NoEntryWindows({ prediction }: { prediction: Prediction }) {
  const { timeZone } = usePrefs();
  const windows = prediction.blackouts ?? [];
  if (windows.length === 0 || prediction.direction === 'NEUTRAL') return null;
  return (
    <p className={riskNote} role="note">
      <Icon name="clock" size={13} />
      No entry{' '}
      {windows
        .map(
          (w) =>
            `${time(new Date(w.from).toISOString(), timeZone)}–${time(new Date(w.to).toISOString(), timeZone)}`
        )
        .join(', ')}{' '}
      {tzLabel(timeZone)} ({windows.map((w) => w.title).join(', ')})
    </p>
  );
}

/**
 * Shown when the H1 checkpoint has acted on a signal: cancelled before entry
 * (no trade) or an early exit suggested on strong evidence.
 */
export function CheckpointStatus({ prediction }: { prediction: Prediction }) {
  const { timeZone } = usePrefs();
  const o = prediction.outcome;
  if (!o || (o.status !== 'CANCELLED' && o.status !== 'CLOSED_EARLY'))
    return null;
  const cancelled = o.status === 'CANCELLED';
  const pips = o.movementPips;
  return (
    <div className={cx(liveBox, 'border-flat-line bg-flat-soft')} role="status">
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <span className="dot dot-flat" />
        <strong className="font-mono text-[14px] font-semibold text-ink">
          {cancelled
            ? 'Cancelled before entry'
            : `Exit suggested${pips !== null ? ` ${pips > 0 ? '+' : pips < 0 ? '−' : ''}${Math.abs(pips).toFixed(1)}p` : ''}`}
        </strong>
        <span className={cx(liveMeta, 'text-ink-3')}>
          {o.evaluatedAt ? `H1 close ${time(o.evaluatedAt, timeZone)}` : ''}
          {!cancelled && o.resolvedPrice !== null
            ? `, at ${price(prediction.pairCode, o.resolvedPrice)}`
            : ''}
        </span>
      </div>
      {o.note && (
        <p className="text-[13px] leading-[1.55] text-ink-2">
          {o.note.replace(/^(Cancelled before entry|Exit suggested): /, '')}
        </p>
      )}
      <p className="text-[13px] leading-[1.55] text-ink-3">
        {cancelled
          ? 'Not a trade, not scored. The pair is re-read at a later H1 close once H1 agrees with the context again.'
          : 'Counted in net pips, not in the target/stop hit rate. A new setup can follow at a later H1 close.'}
      </p>
    </div>
  );
}

const NEXT_TONE: Record<StepTone, { box: string; icon: string; label: string; title: string; copy: string }> = {
  act: { box: 'border-ink bg-ink', icon: 'bg-amber text-white', label: 'text-sky', title: 'text-paper', copy: 'text-on-dark-2' },
  wait: { box: 'border-transparent bg-paper-2', icon: 'bg-sheet text-ink', label: 'text-amber-deep', title: 'text-ink', copy: 'text-ink-3' },
  hold: { box: 'border-line bg-sheet', icon: 'bg-cobalt-tint text-cobalt-deep', label: 'text-amber-deep', title: 'text-ink', copy: 'text-ink-3' },
  done: { box: 'border-line bg-sheet', icon: 'bg-cobalt-tint text-cobalt-deep', label: 'text-cobalt-deep', title: 'text-ink', copy: 'text-ink-3' },
  skip: { box: 'border-transparent bg-paper-2', icon: 'bg-transparent text-ink-3', label: 'text-ink-3', title: 'text-ink-3', copy: 'text-ink-3' },
  exit: { box: 'border-vermilion-line bg-vermilion-tint', icon: 'bg-vermilion text-white', label: 'text-vermilion-deep', title: 'text-vermilion-deep', copy: 'text-vermilion-deep' },
};

const STEP_ICON: Record<StepTone, IconName> = {
  act: 'arrowRight',
  wait: 'clock',
  hold: 'check',
  done: 'check',
  skip: 'close',
  exit: 'info',
};

/**
 * High-impact news for the pair inside the signal's window: wait for it
 * before entering, or protect an open trade.
 */
export function NewsWarning({ prediction }: { prediction: Prediction }) {
  const { timeZone } = usePrefs();
  const now = useNow(30_000);
  const news = prediction.news ?? [];
  if (news.length === 0) return null;
  const first = news[0];
  const at = new Date(first.at).getTime();
  const minutes = Math.round((at - now) / 60_000);
  const filled =
    prediction.live?.state === 'running' || Boolean(prediction.carried);
  const when =
    minutes < -1
      ? `was released ${Math.abs(minutes)} min ago`
      : minutes <= 1
        ? 'is out now'
        : `at ${time(first.at, timeZone)} ${tzLabel(timeZone)} (in ${minutes < 90 ? `${minutes} min` : `${Math.round(minutes / 60)}h`})`;
  const advice =
    minutes < -1
      ? 'Expect fast, choppy moves for a few minutes.'
      : filled
        ? 'Consider closing a part or tightening your stop before it.'
        : 'Consider waiting until it is out before entering.';
  const others = news.slice(1);
  return (
    <div
      className={riskNote}
      role="note"
      data-tip="High-impact releases can move price 20–50+ pips in seconds and jump through stops."
    >
      <span className="mt-0.5 flex-none">
        <Icon name="info" size={14} />
      </span>
      <div className="flex flex-col gap-0.5">
        <strong className="font-semibold">
          High-impact {first.currency} news {when}
        </strong>
        <span>
          {first.title}. {advice}
          {others.length > 0 &&
            ` Also: ${others
              .map((n) => `${n.currency} ${n.title} ${time(n.at, timeZone)}`)
              .join(', ')}.`}
        </span>
      </div>
    </div>
  );
}

/** The one thing to do with this signal right now. Leads every card. */
export function NextStepBox({ prediction }: { prediction: Prediction }) {
  const now = useNow(30_000);
  const step = nextStep(prediction, now);
  const t = NEXT_TONE[step.tone];
  return (
    <div className={cx('flex items-start gap-3 border px-4 py-3.5', t.box)} role="status">
      <span className={cx('grid size-8 flex-none place-items-center', t.icon)}>
        <Icon name={STEP_ICON[step.tone]} size={14} />
      </span>
      <div>
        <span
          className={cx('mb-[3px] block font-mono text-[10px] font-bold uppercase tracking-[0.1em]', t.label)}
          data-tip="What to do with this signal right now. It updates as price moves."
        >
          Next step
        </span>
        <strong className={cx('block text-[21px] font-semibold leading-[1.15] tracking-[-0.015em]', t.title)}>
          {step.title}
        </strong>
        <p className={cx('mt-1 max-w-[58ch] text-[12.5px] leading-[1.5]', t.copy)}>{step.detail}</p>
      </div>
    </div>
  );
}

export function SignalTicket({
  prediction,
  last,
  onOpen,
  onLogTrade,
  size,
}: {
  prediction: Prediction;
  /** Lot size line for the signed-in app (TicketSize); omitted on the landing page. */
  size?: ReactNode;
  last?: number | null;
  /** Opens the full plan (chart, size, reasoning). */
  onOpen?: () => void;
  /** Opens the plan straight at "My trade". */
  onLogTrade?: () => void;
}) {
  const { timeZone } = usePrefs();
  const now = useNow(30_000);
  const p = prediction;
  const tone = directionTone(p.direction);
  const start = new Date(p.validFrom).getTime();
  const end = new Date(p.expiresAt).getTime();
  const left = end - now;
  const elapsed = Math.min(
    100,
    Math.max(0, ((now - start) / (end - start)) * 100)
  );
  const finished =
    p.outcome?.status !== undefined && p.outcome.status !== 'PENDING';
  const tradeable = p.direction !== 'NEUTRAL' && !p.continuesId;
  const showProgress =
    p.live &&
    (p.live.state === 'running' ||
      p.live.state === 'target' ||
      p.live.state === 'stopped' ||
      p.live.stage === 'IN_ZONE' ||
      p.live.stage === 'VOID');

  return (
    <article className={tk.root}>
      <TicketHead
        title={p.pairCode}
        sub={
          p.carried
            ? `${p.session} ${time(p.validFrom, timeZone)} trade, ${p.carried.reconfirmed ? 're-confirmed' : 'checked'} by ${p.carried.window}`
            : `${p.session} window, ${
                left > 0 ? `until ${time(p.expiresAt, timeZone)} ${tzLabel(timeZone)}` : 'ended'
              }`
        }
      >
        {p.carried && (
          <span
            className={`tag ${p.carried.reconfirmed ? 'tag-up' : ''}`}
            data-tip={
              p.carried.reconfirmed
                ? `The ${p.carried.window} analysis agreed with this open trade, so no new signal was published. It is still the same trade and is counted once.`
                : `The ${p.carried.window} analysis turned neutral. The trade keeps its own stop and target; there is no new entry.`
            }
          >
            {p.carried.reconfirmed ? 'Still valid' : 'Not re-confirmed'}
          </span>
        )}
        {p.direction === 'NEUTRAL' && p.reasonCode && (
          <span className="tag" data-tip="Why no trade was published this window.">
            {reasonLabel(p.reasonCode)}
          </span>
        )}
        <div
          className={cx(
            'inline-flex h-7 items-center gap-1.5 whitespace-nowrap px-2.5 font-mono text-[11.5px] font-bold uppercase tracking-[0.08em]',
            tone === 'up' ? 'bg-cobalt text-white' : tone === 'down' ? 'bg-vermilion text-white' : 'bg-flat-soft text-flat-ink'
          )}
        >
          {callLabel(p)}
        </div>
      </TicketHead>

      <div className="grid gap-4">
        <NextStepBox prediction={p} />
        {tradeable && <Lifecycle prediction={p} />}
        {!finished && <NewsWarning prediction={p} />}
        {!finished && <NoEntryWindows prediction={p} />}
        {showProgress && !finished && (
          <LiveStatus prediction={p} live={p.live!} />
        )}
      </div>

      {tradeable && (
        <PriceLadder prediction={p} last={p.live?.lastPrice ?? last} />
      )}

      {tradeable && (
        <TicketStats cols={3}>
          <Stat
            label={
              <>
                Reward : risk{' '}
                <InfoTip label="reward to risk">
                  How much the target pays for each unit risked to the stop. 2R
                  means a win makes twice what a loss costs.
                </InfoTip>
              </>
            }
            value={p.riskReward !== null ? `${p.riskReward.toFixed(2)}R` : '—'}
          />
          <Stat
            label="Risk to stop"
            value={p.stopPips !== null ? `${p.stopPips.toFixed(1)} pips` : '—'}
          />
          <Stat
            label={
              <>
                Confidence{' '}
                <InfoTip label="confidence">
                  How strongly the daily, 4-hour, 1-hour and 15-minute charts
                  agree. It is not the chance of winning.
                </InfoTip>
              </>
            }
            value={`${p.confidence}%`}
          />
        </TicketStats>
      )}

      {tradeable && size}

      <div className={tk.foot}>
        <div className={cx(tk.footGrow, 'flex flex-col gap-[5px]')}>
          {p.carried ? (
            <span>Followed until its target or stop</span>
          ) : (
            <>
              <span>
                {left > 0
                  ? `${finished ? 'Window ends in' : 'Time left'} ${duration(left)}`
                  : 'Window ended'}
              </span>
              <div className="meter h-1">
                <span style={{ width: `${elapsed}%` }} />
              </div>
            </>
          )}
        </div>
        {onLogTrade && tradeable && (
          <button
            className="btn btn-ghost"
            onClick={onLogTrade}
            data-tip="Save this trade to your journal, prefilled from the signal. The exit is filled in automatically when your stop or target is hit."
          >
            Log trade
          </button>
        )}
        {onOpen && (
          <button
            className="btn btn-secondary"
            onClick={onOpen}
            data-tip="The full plan: chart, position size for your account, your trade and why this call was made."
          >
            Open plan
          </button>
        )}
      </div>
    </article>
  );
}

export function TicketSkeleton() {
  return (
    <div className={tk.root} aria-hidden="true">
      <div className="panel-body stack">
        <div className="skeleton" style={{ height: 18, width: 120 }} />
        <div className="skeleton" style={{ height: 30, width: 90 }} />
        <div className="skeleton" style={{ height: 34 }} />
        <div className="skeleton" style={{ height: 52 }} />
        <div className="skeleton" style={{ height: 44 }} />
      </div>
    </div>
  );
}
