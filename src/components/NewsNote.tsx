import { Icon } from './Icon';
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
    <div className="flex flex-col gap-2">
      {pauses && (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 border border-vermilion-line bg-vermilion-tint px-3 py-[9px] text-[12.5px] text-vermilion-deep">
          <strong className="font-semibold">No new {pairsFor(event.currency).join(' or ')} entries</strong>
          <span className="font-mono font-semibold tabular-nums">
            {time(new Date(window.from), timeZone)}–{time(new Date(window.to), timeZone)}{' '}
            {tzLabel(timeZone)}
          </span>
        </div>
      )}
      {entry && (
        <details className="group bg-paper-2 px-3 py-2.5">
          <summary className="flex w-full cursor-pointer list-none items-center justify-between gap-2.5 font-mono text-[10.5px] font-semibold uppercase tracking-[0.08em] text-ink-2 [&::-webkit-details-marker]:hidden">
            <span className="flex-1">What is {entry.name}?</span>
            <span className="transition-transform group-open:rotate-180">
              <Icon name="chevron" size={20} />
            </span>
          </summary>
          <p className="mt-2 text-[13px] leading-[1.55] text-ink-2">{entry.what}</p>
          <p className="mt-1.5 text-[13px] leading-[1.55] text-ink-3">
            <strong className="font-semibold text-ink">Why it matters: </strong>
            {entry.why}
          </p>
        </details>
      )}
    </div>
  );
}
