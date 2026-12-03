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
    <section className="card carry">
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
        <div className="skeleton" style={{ height: 76, borderRadius: 18 }} />
      ) : report.current.length === 0 ? (
        <p className="carry-note">
          The first week is recorded on Monday after the market opens.
        </p>
      ) : (
        <div className="carry-grid">
          {report.current.map((c) => {
            const usdHigher = (c.usdRate ?? 0) > (c.foreignRate ?? 0);
            const earner = usdHigher ? 'USD' : c.foreignCurrency;
            return (
              <div className="carry-row" key={c.pairCode}>
                <span
                  className={`chip chip-${c.direction === 'LONG' ? 'up' : c.direction === 'SHORT' ? 'down' : 'flat'}`}
                >
                  {c.direction === 'NEUTRAL' ? 'No bias' : c.direction === 'LONG' ? 'Long' : 'Short'}
                </span>
                <span className="carry-pair">
                  <strong>{c.pairCode}</strong>
                  <span>
                    USD {pct(c.usdRate)} · {c.foreignCurrency} {pct(c.foreignRate)}
                  </span>
                </span>
                <span className="carry-gap">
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

      <div className="carry-record">
        <strong>Since tracking began: </strong>
        {record && record.positions > 0 ? (
          <>
            {record.weeks} weeks, {record.positions} pair-weeks ·{' '}
            <span className="num">{signed(record.avgUnits)}</span> per position ·
            net <span className="num">{signed(record.netUnits, 1)}</span> · up{' '}
            {Math.round((record.upShare ?? 0) * 100)}% of the time
          </>
        ) : (
          'no settled weeks yet. Each week settles the following Monday.'
        )}
      </div>
      <p className="carry-note">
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
