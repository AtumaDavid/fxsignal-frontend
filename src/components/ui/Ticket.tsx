import type { ReactNode } from 'react';
import { cx } from './tw';

/**
 * The ticket: the card every signal, outlook and summary is printed on.
 * Square, hairline border, ink top rule. Shared by SignalTicket, the outlook
 * summary and the journal so they read as one family.
 */
export const tk = {
  root: 'relative flex flex-col gap-[18px] border border-t-[3px] border-line border-t-ink bg-sheet px-6 pb-6 pt-[22px] shadow-sheet max-[760px]:px-[18px] max-[760px]:py-5',
  head: 'flex flex-wrap items-start justify-between gap-3.5',
  title: 'font-mono text-[25px] font-bold leading-none tracking-[-0.035em] text-ink',
  sub: 'mt-[5px] text-[12.5px] leading-[1.45] text-ink-3',
  foot: 'flex flex-wrap items-center gap-2 border-t border-line pt-3.5 [&_.btn]:flex-none max-[760px]:[&_.btn]:flex-1 max-[760px]:[&_.btn]:justify-center',
  footGrow: 'flex-auto max-[760px]:basis-full',
};

export function TicketHead({
  title,
  sub,
  children,
}: {
  title: ReactNode;
  sub?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <div className={tk.head}>
      <div className="min-w-0">
        <h3 className={tk.title}>{title}</h3>
        {sub && <p className={tk.sub}>{sub}</p>}
      </div>
      {children && (
        <div className="flex min-w-0 max-w-full flex-wrap items-center gap-2 [&_.tag]:whitespace-normal">
          {children}
        </div>
      )}
    </div>
  );
}

const COLS = {
  2: 'grid-cols-2',
  3: 'grid-cols-3 max-[420px]:grid-cols-1',
  4: 'grid-cols-4 max-[760px]:grid-cols-2',
} as const;

/** A row of figures separated by hairlines (gap-px over the line colour). */
export function TicketStats({
  cols = 3,
  children,
  className,
}: {
  cols?: keyof typeof COLS;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={cx('grid gap-px border border-line bg-line', COLS[cols], className)}>
      {children}
    </div>
  );
}

export function Stat({
  label,
  value,
  note,
  valueClass,
}: {
  label: ReactNode;
  value: ReactNode;
  note?: ReactNode;
  /** Colour for the figure (e.g. up/down); defaults to ink. */
  valueClass?: string;
}) {
  return (
    <div className="grid min-w-0 content-start gap-[3px] bg-sheet px-3.5 py-3">
      <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.1em] text-ink-3 [overflow-wrap:anywhere]">
        {label}
      </span>
      <strong
        className={cx(
          'font-mono text-[19px] font-semibold leading-[1.15] tracking-[-0.035em] tabular-nums [overflow-wrap:anywhere]',
          valueClass ?? 'text-ink'
        )}
      >
        {value}
      </strong>
      {note && <em className="text-[11.5px] not-italic text-ink-3">{note}</em>}
    </div>
  );
}

/** Red note strip for risk messages (no-entry windows, news). */
export const riskNote =
  'flex items-start gap-2.5 border border-vermilion-line bg-vermilion-tint px-[13px] py-[11px] text-[13.5px] leading-[1.5] text-vermilion-deep';
