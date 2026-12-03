import { useEffect, useState } from 'react';
import { Icon } from './Icon';
import { TimeframeVotes, engineLabel } from './SignalTicket';
import { InfoTip } from './ui/InfoTip';
import { SignalChart } from './Charts';
import { MyTrade } from './MyTrade';
import { PositionSizer } from './PositionSizer';
import { dateTime, price, tzLabel } from '../lib/format';
import { usePrefs } from '../lib/prefs';
import { executionApi } from '../lib/api';
import type { LiveSpreadInfo, Prediction } from '../lib/types';

/**
 * The cards a trade plan is made of. The full-page plan (/app/plan/:id) and
 * the Signals page both lay these out; nothing opens in a side tray.
 */

/** The live spread for a pair (MT5 terminals running the sync add-on), or null. */
function useLiveSpread(pair: string): LiveSpreadInfo | null {
  const [info, setInfo] = useState<LiveSpreadInfo | null>(null);
  useEffect(() => {
    const ctrl = new AbortController();
    executionApi
      .get(ctrl.signal)
      .then((r) => setInfo(r.spreads.find((s) => s.pairCode === pair) ?? null))
      .catch(() => undefined);
    return () => ctrl.abort();
  }, [pair]);
  return info;
}

export const OUTCOME_LABEL = {
  HIT: 'Target hit',
  MISSED: 'Invalidated',
  CLOSED_EARLY: 'Closed early',
  BREAKEVEN: 'Closed at breakeven',
  CANCELLED: 'Cancelled before entry',
  EXPIRED: 'Expired',
  PENDING: 'Open',
} as const;

export function isTradeable(p: Prediction) {
  return p.direction !== 'NEUTRAL' && !p.continuesId;
}

export function isOpen(p: Prediction) {
  return (
    new Date(p.expiresAt).getTime() > Date.now() &&
    (p.outcome?.status ?? 'PENDING') === 'PENDING'
  );
}

export function PlanChartCard({
  prediction,
  height = 460,
}: {
  prediction: Prediction;
  height?: number;
}) {
  return (
    <section className="card card-chart">
      <div className="card-head">
        <h2>{prediction.pairCode} · chart</h2>
        <p>
          The published levels over live candles. The “Published” marker shows
          when this call was made.
        </p>
      </div>
      <SignalChart key={prediction.id} prediction={prediction} height={height} />
    </section>
  );
}

export function PlanWhyCard({ prediction: p }: { prediction: Prediction }) {
  return (
    <section className="card">
      <h3 className="card-title">Why this trade</h3>
      {p.playbook && <p className="why-playbook">{p.playbook}</p>}
      <p className="why-text">{p.rationale}</p>
      {p.factors.length > 0 && (
        <ul className="dot-list">
          {p.factors.map((factor) => (
            <li key={factor}>{factor}</li>
          ))}
        </ul>
      )}
    </section>
  );
}

export function PlanTechCard({
  prediction: p,
  defaultOpen = true,
}: {
  prediction: Prediction;
  defaultOpen?: boolean;
}) {
  const { timeZone } = usePrefs();
  const spread = useLiveSpread(p.pairCode);
  const outcome = p.outcome;
  return (
    <details className="card card-details" open={defaultOpen}>
      <summary>
        <span>Technical details</span>
        <span className="card-details-chev">
          <Icon name="chevron" size={18} />
        </span>
      </summary>
      <div className="card-details-body">
        {p.timeframeBias && p.timeframeBias.length > 0 && (
          <>
            <span className="card-label">Timeframe votes</span>
            <TimeframeVotes votes={p.timeframeBias} />
          </>
        )}
        <div className="kv-grid">
          <div>
            <span>Published</span>
            <strong>{dateTime(p.validFrom, timeZone)}</strong>
          </div>
          <div>
            <span>Window ends</span>
            <strong>{dateTime(p.expiresAt, timeZone)}</strong>
          </div>
          <div>
            <span>Risk / reward</span>
            <strong>
              {p.stopPips ?? '—'}p / {p.targetPips ?? '—'}p
            </strong>
          </div>
          <div>
            <span>H1 ATR</span>
            <strong>{p.atrPips !== null ? `${p.atrPips}p` : '—'}</strong>
          </div>
          <div>
            <span>Engine</span>
            <strong>{engineLabel(p.engine)}</strong>
          </div>
          <div>
            <span>Model</span>
            <strong>{p.modelName ?? '—'}</strong>
          </div>
          <div>
            <span data-tip="The rule version this signal was built with. Results are only comparable within the same version and fingerprint.">
              Rules
            </span>
            <strong>
              {p.strategy
                ? `${p.strategy.version} · ${p.strategy.fingerprint}`
                : 'unversioned'}
            </strong>
          </div>
          <div>
            <span
              data-tip={
                spread
                  ? `Median live spread from MT5 terminals running the sync add-on. Above ${spread.maxSpreadPips} pips no new trade is published; the engine and backtest assume ${spread.assumedCostPips} pips of spread + slippage.`
                  : 'Needs an MT5 terminal running the sync add-on 1.1+.'
              }
            >
              Live spread
            </span>
            <strong className={spread?.live?.wide ? 'down' : ''}>
              {spread?.live
                ? `${spread.live.spreadPips.toFixed(1)}p${spread.live.wide ? ' (wide)' : ''}`
                : '—'}
            </strong>
          </div>
          {outcome && outcome.status !== 'PENDING' && (
            <>
              <div>
                <span>Result</span>
                <strong>{OUTCOME_LABEL[outcome.status]}</strong>
              </div>
              <div>
                <span>Settled at</span>
                <strong>{price(p.pairCode, outcome.resolvedPrice)}</strong>
              </div>
            </>
          )}
        </div>
        {outcome?.note && outcome.status !== 'PENDING' && (
          <p className="card-note">{outcome.note}</p>
        )}
        <p className="card-note">
          Times in {tzLabel(timeZone)}. Pips are measured from the middle of the
          entry zone.
        </p>
      </div>
    </details>
  );
}

export function PlanSizeCard({ prediction: p }: { prediction: Prediction }) {
  if (!isTradeable(p) || !isOpen(p) || p.stopPips === null) return null;
  return (
    <section className="card">
      <h3 className="card-title">
        Position size{' '}
        <InfoTip label="position size">
          Lots that risk your chosen % of the account if the stop is hit. Saved
          on this device.
        </InfoTip>
      </h3>
      <PositionSizer prediction={p} />
    </section>
  );
}

export function PlanTradeCard({
  prediction,
  autoOpen = false,
}: {
  prediction: Prediction;
  autoOpen?: boolean;
}) {
  return (
    <section className="card" id="my-trade">
      <h3 className="card-title">My trade</h3>
      <MyTrade prediction={prediction} autoOpen={autoOpen} />
    </section>
  );
}

export function PlanDisclaimer() {
  return (
    <p className="disclaimer">
      <Icon name="info" size={15} />
      Market analysis for research and education, not a recommendation to buy
      or sell.
    </p>
  );
}
