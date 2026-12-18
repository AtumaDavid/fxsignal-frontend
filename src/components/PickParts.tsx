import type { ReactNode } from 'react';
import { cx } from './ui/tw';

/** Thin conviction bar; red for sell or avoid calls. */
export function Meter({ value, tone = 'up', className }: { value: number; tone?: 'up' | 'down'; className?: string }) {
  return (
    <span className={cx('block h-1.5 overflow-hidden bg-flat-soft', className)} aria-hidden="true">
      <span
        className={cx('block h-full', tone === 'down' ? 'bg-vermilion' : 'bg-cobalt')}
        style={{ width: `${value}%` }}
      />
    </span>
  );
}

const LEVEL_TONE = {
  plain: { box: 'bg-paper-2', text: 'text-ink-3', fig: 'text-ink' },
  target: { box: 'bg-cobalt-tint', text: 'text-cobalt-deep', fig: 'text-cobalt-deep' },
  stop: { box: 'bg-vermilion-tint', text: 'text-vermilion-deep', fig: 'text-vermilion-deep' },
};

export type PickLevel = { label: string; value: ReactNode; note?: ReactNode; tone?: keyof typeof LEVEL_TONE };

/** Buy / target / exit boxes: three across, stacked on phones. */
export function PickLevels({ levels }: { levels: PickLevel[] }) {
  return (
    <div className="grid grid-cols-3 gap-2 max-[760px]:grid-cols-1">
      {levels.map(({ label, value, note, tone = 'plain' }) => {
        const t = LEVEL_TONE[tone];
        return (
          <div key={label} className={cx('flex min-w-0 flex-col gap-0.5 px-3.5 py-3', t.box)}>
            <span className={cx('font-mono text-[9.5px] font-semibold uppercase tracking-[0.08em]', t.text)}>
              {label}
            </span>
            <strong
              className={cx(
                'num font-mono text-[15px] font-semibold tracking-[-0.02em] [overflow-wrap:anywhere]',
                t.fig
              )}
            >
              {value}
            </strong>
            {note !== undefined && note !== null && note !== false && (
              <em className={cx('num font-mono text-[10px] not-italic', t.text)}>{note}</em>
            )}
          </div>
        );
      })}
    </div>
  );
}

export const pickWhy = 'm-0 text-[13px] leading-[1.6] text-ink-2';

/** Catalysts and risks as two bulleted columns under a hairline. */
export function PickLists({
  up,
  down,
}: {
  up: { label: string; items: string[] };
  down: { label: string; items: string[] };
}) {
  if (up.items.length === 0 && down.items.length === 0) return null;
  const list = (label: string, items: string[], marker: string) =>
    items.length > 0 && (
      <div>
        <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.1em] text-ink-3">{label}</span>
        <ul className={cx('mt-1.5 flex list-disc flex-col gap-1.5 pl-4 text-[12.5px] leading-[1.45] text-ink-2', marker)}>
          {items.map((c) => (
            <li key={c}>{c}</li>
          ))}
        </ul>
      </div>
    );
  return (
    <div className="grid grid-cols-[repeat(auto-fit,minmax(200px,1fr))] gap-3.5 border-t border-line pt-3.5">
      {list(up.label, up.items, 'marker:text-cobalt')}
      {list(down.label, down.items, 'marker:text-vermilion')}
    </div>
  );
}
