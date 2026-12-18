import { useNavigate } from 'react-router-dom';
import { Icon } from './Icon';
import { LiveStatus, NewsWarning, PriceLadder } from './SignalTicket';
import { useDashboard } from '../lib/dashboard';
import {
  callLabel,
  dayDate,
  directionTone,
  time,
  tzLabel,
} from '../lib/format';
import { usePrefs } from '../lib/prefs';

/**
 * Earlier signals that triggered and are still running after their window
 * closed. They stay here until target or stop trades (or the Friday close).
 */
export function OpenTrades() {
  const { data } = useDashboard();
  const { timeZone } = usePrefs();
  const navigate = useNavigate();
  const trades = data?.openTrades ?? [];
  if (trades.length === 0) return null;

  return (
    <section className="panel">
      <div className="panel-head">
        <div>
          <h2>Open trades from earlier windows</h2>
          <p>
            Followed until target or stop, closed at the Friday close if still
            open
          </p>
        </div>
        <span className="tag">{trades.length} open</span>
      </div>
      <div className="grid gap-2">
        {trades.map((t) => (
          <div className="grid gap-2.5 border border-line bg-paper-2 px-4 py-3.5" key={t.id}>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-2 text-[13.5px]">
              <strong className="mono">{t.pairCode}</strong>
              <span className={`tag tag-${directionTone(t.direction)}`}>
                {callLabel(t)}
              </span>
              <span className="faint">
                {dayDate(t.validFrom, timeZone)} {time(t.validFrom, timeZone)}{' '}
                {tzLabel(timeZone)} window
              </span>
              <button
                className="btn btn-ghost btn-sm"
                onClick={() => {
                                    navigate(`/app/plan/${t.id}`);
                }}
              >
                Open plan <Icon name="arrowRight" size={13} />
              </button>
            </div>
            {t.live && (
              <div className="text-[12.5px] text-ink-3">
                <LiveStatus prediction={t} live={t.live} />
              </div>
            )}
            {(t.news?.length ?? 0) > 0 && (
              <div className="text-[12.5px] text-ink-3">
                <NewsWarning prediction={t} />
              </div>
            )}
            <PriceLadder prediction={t} last={t.live?.lastPrice ?? null} />
          </div>
        ))}
      </div>
    </section>
  );
}
