import { useEffect, useState } from 'react';
import { getCarry } from '../lib/api';
import type { CarryReport } from '../lib/types';

const pct = (n: number | null) => (n === null ? '—' : `${n.toFixed(2)}%`);
const signed = (n: number | null, d = 2) =>
  n === null ? '—' : `${n > 0 ? '+' : ''}${n.toFixed(d)}`;

/**
 * Week ahead → carry bias: which side of each pair earns the interest-rate
 * gap this week, and how that side has done since tracking began. Research,
 * shown openly; not a signal.
 */
export function CarryPanel() {
  const [report, setReport] = useState<CarryReport | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    getCarry(controller.signal)
      .then(setReport)
      .catch(() => {
        if (!controller.signal.aborted) setError(true);
      });
    return () => controller.abort();
  }, []);

  if (error) return null;
  const { record } = report ?? { record: null };

  return (
    <section className="card">
      <div className="card-row-head">
        <div>
          <h2>Carry bias</h2>
          <p>
            Research, tracked in the open, not a signal. Which side of each pair
            earns the interest-rate gap this week.
          </p>
        </div>
        {report?.weekKey && <span className="chip">Week of {report.weekKey}</span>}
      </div>

      {!report ? (
        <div className="skeleton" style={{ height: 76 }} />
      ) : report.current.length === 0 ? (
        <p className="text-[12.5px] leading-[1.55] text-ink-3">
          The first week is recorded on Monday after the market opens.
        </p>
      ) : (
        <div className="grid grid-cols-[repeat(auto-fit,minmax(min(320px,100%),1fr))] gap-2.5">
          {report.current.map((c) => {
            const usdHigher = (c.usdRate ?? 0) > (c.foreignRate ?? 0);
            const earner = usdHigher ? 'USD' : c.foreignCurrency;
            return (
              <div className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3.5 bg-paper-2 px-3.5 py-[13px] max-[760px]:grid-cols-[auto_minmax(0,1fr)]" key={c.pairCode}>
                <span
                  className={`chip chip-${c.direction === 'LONG' ? 'up' : c.direction === 'SHORT' ? 'down' : 'flat'}`}
                >
                  {c.direction === 'NEUTRAL' ? 'No bias' : c.direction === 'LONG' ? 'Long' : 'Short'}
                </span>
                <span className="flex min-w-0 flex-col gap-0.5 [&>strong]:font-mono [&>strong]:text-[15px] [&>strong]:font-bold [&>strong]:tracking-[-0.02em] [&>strong]:text-ink [&>span]:text-[11.5px] [&>span]:text-ink-3">
                  <strong>{c.pairCode}</strong>
                  <span>
                    USD {pct(c.usdRate)}, {c.foreignCurrency} {pct(c.foreignRate)}
                  </span>
                </span>
                <span className="flex min-w-0 flex-col gap-0.5 text-right max-[760px]:col-start-2 max-[760px]:text-left [&_strong]:font-mono [&_strong]:text-[16px] [&_strong]:font-semibold [&_strong]:tracking-[-0.02em] [&_strong]:text-ink [&>span]:text-[11px] [&>span]:text-ink-3">
                  {c.gapPct !== null ? (
                    <>
                      <strong className="num">+{c.gapPct.toFixed(2)}%/yr</strong>
                      <span>held in {earner}</span>
                    </>
                  ) : (
                    <span>Gap under 0.25%</span>
                  )}
                </span>
              </div>
            );
          })}
        </div>
      )}

      <div className="bg-cobalt-tint px-3.5 py-[13px] text-[13px] leading-[1.5] text-cobalt-deep [&_strong]:font-semibold">
        <strong>Since tracking began: </strong>
        {record && record.positions > 0 ? (
          <>
            {record.weeks} weeks, {record.positions} pair-weeks,{' '}
            <span className="num">{signed(record.avgUnits)}</span> per position,
            net <span className="num">{signed(record.netUnits, 1)}</span>, up{' '}
            {Math.round((record.upShare ?? 0) * 100)}% of the time
          </>
        ) : (
          'no settled weeks yet. Each week settles the following Monday.'
        )}
      </div>
      <p className="text-[12.5px] leading-[1.55] text-ink-3">
        Results are in units of one week's normal move, after spread and
        overnight interest. Tracked on EUR/USD, USD/JPY, GBP/USD, AUD/USD and
        USD/CAD. In the 2018–2026 backtest, carry had a Sharpe ratio of{' '}
        {report?.backtest.sharpe ?? 0.53} and was positive in{' '}
        {report?.backtest.positiveYears ?? '6 of 9'} years, promising but not
        proven. It can lose sharply when markets panic (2020). It becomes a
        signal only if the live record holds up.
      </p>
    </section>
  );
}
