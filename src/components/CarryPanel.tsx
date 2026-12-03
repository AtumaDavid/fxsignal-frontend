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
    <section className="panel">
      <div className="panel-head">
        <div>
          <h2>Carry bias</h2>
          <p>
            Research, tracked in the open, not a signal. Which side of each pair
            earns the interest-rate gap this week.
          </p>
        </div>
        {report?.weekKey && <span className="tag">Week of {report.weekKey}</span>}
      </div>

      {!report ? (
        <div className="panel-body">
          <div className="skeleton" style={{ height: 36 }} />
        </div>
      ) : report.current.length === 0 ? (
        <div className="panel-body faint" style={{ fontSize: 13 }}>
          The first week is recorded on Monday after the market opens.
        </div>
      ) : (
        <div className="rows">
          {report.current.map((c) => {
            const usdHigher = (c.usdRate ?? 0) > (c.foreignRate ?? 0);
            const earner = usdHigher ? 'USD' : c.foreignCurrency;
            return (
              <div className="row" key={c.pairCode}>
                <span className={`tag tag-${c.direction === 'LONG' ? 'up' : c.direction === 'SHORT' ? 'down' : 'flat'}`}>
                  {c.direction === 'NEUTRAL' ? 'No bias' : c.direction === 'LONG' ? 'Long' : 'Short'}
                </span>
                <div style={{ minWidth: 0 }}>
                  <div className="row-title">{c.pairCode}</div>
                  <div className="row-sub">
                    USD {pct(c.usdRate)} · {c.foreignCurrency} {pct(c.foreignRate)}
                  </div>
                </div>
                <div className="row-end">
                  {c.gapPct !== null ? (
                    <>
                      <div className="num">+{c.gapPct.toFixed(2)}%/yr</div>
                      <div className="faint">held in {earner}</div>
                    </>
                  ) : (
                    <div className="faint">Gap under 0.25%</div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      <div className="panel-body stack" style={{ gap: 6, fontSize: 13 }}>
        <div>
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
        <div className="faint" style={{ fontSize: 12, lineHeight: 1.5 }}>
          Results are in units of one week's normal move, after spread and
          overnight interest. Tracked on EUR/USD, USD/JPY, GBP/USD, AUD/USD and
          USD/CAD. In the 2018–2026 backtest, carry had a Sharpe ratio of{' '}
          {report?.backtest.sharpe ?? 0.53} and was positive in{' '}
          {report?.backtest.positiveYears ?? '6 of 9'} years, promising but not
          proven. It can lose sharply when markets panic (2020). It becomes a
          signal only if the live record holds up.
        </div>
      </div>
    </section>
  );
}
