import { tradeTargets } from '../lib/targets';
import { useEffect, useState } from 'react';
import { Select } from './ui/Select';
import { useRiskPrefs } from '../lib/guardrails';
import { useDashboard } from '../lib/dashboard';
import type { Prediction } from '../lib/types';
import { cx } from './ui/tw';

/** Input joined to a currency picker or a unit suffix, sharing one border. */
const inputGroup =
  'relative flex items-stretch [&>.input]:min-w-0 [&>.input]:flex-1 [&>.input]:font-mono [&>.input]:text-[15px] [&>.input]:font-medium [&>.input]:tracking-[-0.01em] [&>.input:focus]:relative [&>.input:focus]:z-[1]';
const suffix =
  'grid h-11 place-items-center border border-l-0 border-field bg-paper-2 px-3 font-mono text-[12px] font-semibold tracking-[0.02em] text-ink-2';
const heroCell = 'flex min-w-0 flex-col gap-2 px-5 py-[18px]';
const heroLabel = 'font-mono text-[10.5px] font-semibold not-italic uppercase tracking-[0.14em] text-on-dark-3';

export type Currency = 'USD' | 'EUR' | 'JPY';

const CURRENCY_OPTIONS: { value: Currency; label: string; hint: string }[] = [
  { value: 'USD', label: 'USD', hint: 'US dollar' },
  { value: 'EUR', label: 'EUR', hint: 'Euro' },
  { value: 'JPY', label: 'JPY', hint: 'Yen' },
];

interface SizerPrefs {
  balance: string;
  riskPct: string;
  currency: Currency;
}

const PREF_KEY = 'fxsignal_sizer';
const DEFAULTS: SizerPrefs = {
  balance: '10000',
  riskPct: '1',
  currency: 'USD',
};
const LOT_UNITS = 100_000;

export function readSizerPrefs(): SizerPrefs {
  try {
    const raw = localStorage.getItem(PREF_KEY);
    return raw
      ? { ...DEFAULTS, ...(JSON.parse(raw) as Partial<SizerPrefs>) }
      : DEFAULTS;
  } catch {
    return DEFAULTS;
  }
}

/**
 * Value of one pip on one standard lot (100,000 units), in the account
 * currency:
 *   EUR/USD → $10 (the quote currency is USD);
 *   USD/JPY → ¥1,000 per pip ÷ USD/JPY.
 * Converted with the two pairs FXSignal already prices (EUR via EUR/USD, JPY
 * via USD/JPY). Null when a needed price is unknown.
 */
export function lotPipValue(
  pair: Prediction['pairCode'],
  currency: Currency,
  priceOf: (pair: Prediction['pairCode']) => number | null
): number | null {
  const eurusd = priceOf('EUR/USD');
  const usdjpy = priceOf('USD/JPY');
  const pipValueUsd = pair === 'EUR/USD' ? 10 : usdjpy ? 1000 / usdjpy : null;
  const toAccount =
    currency === 'USD'
      ? 1
      : currency === 'EUR'
        ? eurusd
          ? 1 / eurusd
          : null
        : usdjpy;
  return pipValueUsd !== null && toAccount !== null
    ? pipValueUsd * toAccount
    : null;
}

/**
 * Lot size for a signal from the saved balance / risk / currency.
 *
 * Pip value of one standard lot (100,000 units), in USD:
 *   EUR/USD → $10 (the quote currency is USD);
 *   USD/JPY → ¥1,000 per pip ÷ USD/JPY.
 * Converted to the account currency with the two pairs FXSignal already
 * prices (EUR via EUR/USD, JPY via USD/JPY). Rounded down to 0.01 lots so the
 * risk budget is never exceeded.
 */
/** Typical spread + slippage per trade (same figures as the backtest). */
export const COST_PIPS: Record<string, number> = { 'EUR/USD': 1.2, 'USD/JPY': 1.5 };

export function sizeFor(
  prediction: Prediction,
  prefs: SizerPrefs,
  lastPrice: (pair: Prediction['pairCode']) => number | null,
  /** Round-turn commission per standard lot, in the account currency. */
  commissionPerLot: number | null = null
) {
  const mid = (prediction.entryLow + prediction.entryHigh) / 2;
  const pipValueLot = lotPipValue(
    prediction.pairCode,
    prefs.currency,
    (pair) => (pair === prediction.pairCode ? mid : lastPrice(pair))
  );

  const balance = Number(prefs.balance);
  const riskPct = Number(prefs.riskPct);
  const stopPips = prediction.stopPips;
  const valid =
    Number.isFinite(balance) &&
    balance > 0 &&
    Number.isFinite(riskPct) &&
    riskPct > 0 &&
    riskPct <= 100;
  const riskAmount = valid ? (balance * riskPct) / 100 : null;
  // A stopped trade loses the stop distance plus spread and slippage, plus
  // commission: size on all of it so the real loss stays within the budget.
  const costPips = COST_PIPS[prediction.pairCode] ?? 1.5;
  const commission = commissionPerLot && commissionPerLot > 0 ? commissionPerLot : 0;
  const lossPerLot = pipValueLot && stopPips ? (stopPips + costPips) * pipValueLot + commission : null;
  const rawLots = riskAmount !== null && lossPerLot ? riskAmount / lossPerLot : null;
  const lots = rawLots === null ? null : Math.floor(rawLots * 100) / 100;
  return { valid, pipValueLot, riskAmount, lots, stopPips, costPips, commission, lossPerLot };
}

export function money(value: number, currency: Currency) {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency,
    maximumFractionDigits: currency === 'JPY' ? 0 : 2,
  }).format(value);
}

/** Lot-size calculator for a signal; runs entirely in the browser. */
export function PositionSizer({ prediction }: { prediction: Prediction }) {
  const { data } = useDashboard();
  const { prefs: risk, mt5 } = useRiskPrefs();
  const [prefs, setPrefs] = useState<SizerPrefs>(readSizerPrefs);

  useEffect(() => {
    try {
      localStorage.setItem(PREF_KEY, JSON.stringify(prefs));
    } catch {
      // Inputs reset next visit.
    }
  }, [prefs]);

  const { valid, pipValueLot, riskAmount, lots, stopPips, costPips, commission, lossPerLot } = sizeFor(
    prediction,
    prefs,
    (pair) => data?.prices.find((p) => p.pairCode === pair)?.price ?? null,
    risk?.commissionPerLot ?? null
  );
  const actualRisk = lots !== null && lossPerLot ? lots * lossPerLot : null;
  // With three targets a third comes off at each: the reward if all trade.
  const pipSize = prediction.pairCode === 'EUR/USD' ? 0.0001 : 0.01;
  const mid = (prediction.entryLow + prediction.entryHigh) / 2;
  const tps = tradeTargets(prediction);
  const rewardPips = tps
    ? [tps.tp1, tps.tp2, tps.tp3].reduce(
        (sum, level) => sum + Math.abs(level - mid) / pipSize / 3,
        0
      )
    : prediction.targetPips;
  const reward =
    lots !== null && pipValueLot && rewardPips
      ? lots * rewardPips * pipValueLot
      : null;

  const set = (patch: Partial<SizerPrefs>) =>
    setPrefs((p) => ({ ...p, ...patch }));

  return (
    <div className="flex flex-col gap-3 [&_.btn-ghost.btn-sm]:self-start">
      <div className="grid grid-cols-[minmax(0,3fr)_minmax(0,2fr)] gap-2.5 max-[760px]:grid-cols-1">
        <label className="field">
          <span>Account balance</span>
          <div className={inputGroup}>
            <input
              className="input"
              inputMode="decimal"
              value={prefs.balance}
              onChange={(e) =>
                set({ balance: e.target.value.replace(/[^\d.]/g, '') })
              }
              aria-label="Account balance"
            />
            <Select
              label="Account currency"
              value={prefs.currency}
              onChange={(currency) => set({ currency })}
              options={CURRENCY_OPTIONS}
              size="md"
              attached
              active={false}
              minWidth={140}
            />
          </div>
        </label>
        <label className="field">
          <span>Risk per trade</span>
          <div className={inputGroup}>
            <input
              className="input"
              inputMode="decimal"
              value={prefs.riskPct}
              onChange={(e) =>
                set({ riskPct: e.target.value.replace(/[^\d.]/g, '') })
              }
              aria-label="Risk percent"
            />
            <span className={suffix}>%</span>
          </div>
        </label>
      </div>

      {mt5?.equity !== undefined &&
        mt5.currency &&
        (CURRENCY_OPTIONS as { value: string }[]).some((o) => o.value === mt5.currency) &&
        Number(prefs.balance) !== mt5.equity && (
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            data-tip="Size from your live MT5 equity (from the sync add-on) instead of the typed balance."
            onClick={() =>
              set({ balance: String(mt5.equity), currency: mt5.currency as Currency })
            }
          >
            Use MT5 equity {money(mt5.equity!, mt5.currency as Currency)}
          </button>
        )}
      {risk?.enabled &&
        risk.maxRiskPerTradePct != null &&
        Number(prefs.riskPct) > risk.maxRiskPerTradePct && (
          <div className="alert alert-error" role="alert">
            {prefs.riskPct}% is above your {risk.maxRiskPerTradePct}% max risk
            per trade (Settings → Risk guardrails).
          </div>
        )}
      {!valid ? (
        <p className="text-[14px] text-ink-3">
          Enter a balance and a risk between 0 and 100%.
        </p>
      ) : pipValueLot === null || !stopPips ? (
        <p className="text-[14px] text-ink-3">
          A current price is needed to convert pip value to {prefs.currency}; it
          appears once the market feed has data.
        </p>
      ) : (
        <>
          <div className="grid grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)] border-l-[3px] border-amber bg-plum text-paper max-[420px]:grid-cols-1">
            <span className={heroCell}>
              <em className={heroLabel}>Position size</em>
              <strong className="font-mono text-[30px] font-semibold leading-[1.05] tracking-[-0.03em] text-white tabular-nums [overflow-wrap:anywhere]">
                {lots !== null && lots > 0
                  ? `${lots.toFixed(2)} lots`
                  : '< 0.01 lots'}
              </strong>
            </span>
            <span className={cx(heroCell, 'border-l border-white/10 max-[420px]:border-l-0 max-[420px]:border-t')}>
              <em className={heroLabel}>Units</em>
              <strong className="font-mono text-[22px] font-semibold leading-[1.05] tracking-[-0.03em] text-on-dark-2 tabular-nums [overflow-wrap:anywhere]">
                {lots !== null && lots > 0
                  ? new Intl.NumberFormat('en-US').format(
                      Math.round(lots * LOT_UNITS)
                    )
                  : '—'}
              </strong>
            </span>
          </div>
          <div className="grid grid-cols-[repeat(auto-fit,minmax(128px,1fr))] gap-2 [&>div]:grid [&>div]:min-w-0 [&>div]:gap-0.5 [&>div]:bg-paper-2 [&>div]:px-3 [&>div]:py-2.5 [&_span]:font-mono [&_span]:text-[10.5px] [&_span]:font-semibold [&_span]:uppercase [&_span]:tracking-[0.08em] [&_span]:text-ink-3 [&_strong]:font-mono [&_strong]:text-[15px] [&_strong]:font-semibold [&_strong]:text-ink [&_strong]:[overflow-wrap:anywhere]">
            <div>
              <span
                data-tip={`${stopPips.toFixed(1)} pips to the stop + about ${costPips} pips of spread and slippage${commission ? ` + ${money(commission, prefs.currency)} commission per lot` : ''}.`}
              >
                Loss at stop, with costs
              </span>
              <strong className="down">
                {actualRisk !== null && lots
                  ? money(actualRisk, prefs.currency)
                  : '—'}
              </strong>
            </div>
            <div>
              <span
                data-tip={
                  tps
                    ? 'A third closed at each of TP1, TP2 and TP3.'
                    : undefined
                }
              >
                {tps ? 'Reward if all 3 TPs hit' : 'Reward at target'}
              </span>
              <strong className="up">
                {reward !== null && lots ? money(reward, prefs.currency) : '—'}
              </strong>
            </div>
            <div>
              <span>Pip value (this size)</span>
              <strong>
                {lots ? money(lots * pipValueLot, prefs.currency) : '—'}
              </strong>
            </div>
            <div>
              <span>Risk budget</span>
              <strong>
                {riskAmount !== null ? money(riskAmount, prefs.currency) : '—'}
              </strong>
            </div>
          </div>
          {lots !== null && lots < 0.01 && (
            <p className="text-[14px] text-ink-3">
              The risk budget is too small for a {stopPips.toFixed(1)}-pip stop
              at the 0.01-lot minimum. Raise the risk or skip this one.
            </p>
          )}
          <p className="text-[14px] text-ink-3">
            Sized so a stop-out, including about {costPips} pips of spread and
            slippage{commission ? ' and your commission' : ''}, stays within your
            risk. Rounded down to 0.01 lots. Assumes a fill at the middle of the
            entry zone.{!commission && ' On a raw-spread account, add your commission under Settings → Risk guardrails.'}
          </p>
        </>
      )}
    </div>
  );
}

/**
 * One line on a signal card: the lot size for this signal at the saved
 * calculator settings (account, risk %), costs included.
 */
export function TicketSize({ prediction }: { prediction: Prediction }) {
  const { data } = useDashboard();
  const { prefs: risk } = useRiskPrefs();
  const prefs = readSizerPrefs();
  if (prediction.direction === 'NEUTRAL' || prediction.stopPips === null) return null;
  const { valid, lots, lossPerLot } = sizeFor(
    prediction,
    prefs,
    (pair) => data?.prices.find((p) => p.pairCode === pair)?.price ?? null,
    risk?.commissionPerLot ?? null
  );
  if (!valid || lots === null || !lossPerLot) return null;
  return (
    <div
      className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5 border-l-[3px] border-cobalt bg-cobalt-tint px-3.5 py-3 text-[13.5px] text-cobalt-deep [&_a]:underline [&_a]:underline-offset-2"
      data-tip="From the position-size calculator in the plan (Open plan). Change the balance or risk there."
    >
      <span>
        Your size at {prefs.riskPct}% of {money(Number(prefs.balance), prefs.currency)}
      </span>
      <strong className="font-semibold">
        {lots >= 0.01
          ? `${lots.toFixed(2)} lots, ${money(lots * lossPerLot, prefs.currency)} at the stop`
          : 'Below 0.01 lots: risk too small for this stop'}
      </strong>
    </div>
  );
}
