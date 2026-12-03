import { time, tzLabel } from '../lib/format';
import { blackoutOf, explain, pairsFor, pausesEntries } from '../lib/news';
import { usePrefs } from '../lib/prefs';
import type { MarketEvent } from '../lib/types';

/**
 * Under a calendar row: which signals the release pauses, and a plain-English
 * note on what it is. Renders nothing for releases with neither.
 */
export function NewsNote({ event }: { event: MarketEvent }) {
  const { timeZone } = usePrefs();
  const entry = explain(event.title);
  const pauses = pausesEntries(event);
  if (!entry && !pauses) return null;
  const window = blackoutOf(event);
  return (
    <div className="news-note">
      {pauses && (
        <div className="news-pause">
          No new {pairsFor(event.currency).join(' or ')} entries{' '}
          <span className="num">
            {time(new Date(window.from), timeZone)}–{time(new Date(window.to), timeZone)}
          </span>{' '}
          {tzLabel(timeZone)}
        </div>
      )}
      {entry && (
        <details className="news-explain">
          <summary>What is {entry.name}?</summary>
          <p>{entry.what}</p>
          <p>
            <strong>Why it matters: </strong>
            {entry.why}
          </p>
        </details>
      )}
    </div>
  );
}
