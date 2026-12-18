import { cx } from './tw';

/** Shared class recipes for in-app pages: header, tabs, notes and KPI grid. */
export const page = {
  /** Vertical rhythm for a page's top-level sections. */
  stack: 'flex flex-col gap-5',
  /** Title block: h1, optional eyebrow span and lede paragraph, ruled underneath. */
  head: 'flex min-w-0 flex-col gap-2.5 border-b border-line-strong pb-5 [&>h1]:font-display [&>h1]:text-[clamp(36px,4.6vw,54px)] [&>h1]:font-medium [&>h1]:leading-[0.98] [&>h1]:tracking-[-0.03em] [&>h1]:text-ink max-[760px]:[&>h1]:text-[36px] [&>p]:max-w-[68ch] [&>p]:text-[15px] [&>p]:leading-[1.55] [&>p]:text-ink-2 max-[760px]:[&>p]:text-[14px]',
  /** Title bar: a div holding h1 + p, with optional actions beside it; ruled underneath. */
  titleBar:
    'flex flex-wrap items-end gap-[18px] border-b border-line-strong pb-[22px] max-[760px]:flex-col max-[760px]:items-start max-[760px]:gap-3 max-[760px]:pb-4 [&_h1]:font-display [&_h1]:text-[clamp(36px,4.6vw,54px)] [&_h1]:font-medium [&_h1]:leading-[0.98] [&_h1]:tracking-[-0.03em] [&_h1]:text-ink max-[760px]:[&_h1]:text-[36px] [&>div:first-child>p]:mt-2.5 [&>div:first-child>p]:max-w-[68ch] [&>div:first-child>p]:text-[14.5px] [&>div:first-child>p]:leading-[1.55] [&>div:first-child>p]:text-ink-2 max-[760px]:[&>div:first-child>p]:text-[14px]',
  /** Title block on the left, actions on the right; wraps on narrow screens. */
  headRow: 'flex flex-wrap items-end justify-between gap-5 max-[760px]:items-start [&>:first-child]:flex-[1_1_480px]',
  eyebrow: 'font-mono text-[11.5px] font-semibold uppercase tracking-[0.12em] text-amber-deep',
  actions: 'flex flex-wrap items-center gap-2.5',
  /** Bordered back link that fills graphite on hover. */
  back: 'inline-flex h-9 items-center gap-2 self-start whitespace-nowrap border border-line-strong bg-sheet px-3 text-[13px] font-semibold text-ink-2 no-underline transition-colors hover:border-ink hover:bg-ink hover:text-paper',
  /** Blue information strip. */
  notice:
    'flex items-center gap-2.5 border border-amber-line bg-amber-tint px-4 py-3 text-[13.5px] font-medium leading-[1.5] text-amber-deep',
  /** Quiet grey paragraph inside a card. */
  note: 'm-0 bg-paper-2 px-4 py-3.5 text-[13px] leading-[1.55] text-ink-2',
  /** Small print at the foot of a page. */
  foot: 'max-w-[900px] text-[11.5px] leading-[1.55] text-ink-3',
  /** KPI tiles: auto-fit on desktop, two across on small phones. */
  kpis: 'grid grid-cols-[repeat(auto-fit,minmax(230px,1fr))] gap-3 max-[560px]:grid-cols-2 [&_.kpi]:flex [&_.kpi]:min-w-0 [&_.kpi]:flex-col [&_.kpi]:gap-1.5 [&_.kpi-value]:text-[34px] [&_.kpi-value]:leading-[1.1] max-[560px]:[&_.kpi-value]:text-[26px] [&_.kpi-note]:flex [&_.kpi-note]:flex-wrap [&_.kpi-note]:items-center [&_.kpi-note]:gap-2 [&_.kpi-note]:text-[11.5px]',
  tabs: 'flex flex-wrap gap-2',
  /** List of setting rows separated by hairlines. */
  prefList: 'flex flex-col',
  /** One setting: label and explainer on the left, control on the right; wraps on phones. */
  prefRow:
    'flex flex-wrap items-center justify-between gap-x-5 gap-y-3 border-t border-line py-4 first:border-t-0 [&>div:first-child]:min-w-0 [&>div:first-child]:flex-[1_1_340px] [&_strong]:text-[15px] [&_strong]:font-semibold [&_strong]:text-ink [&>div:first-child>span]:mt-[3px] [&>div:first-child>span]:block [&>div:first-child>span]:text-[12.5px] [&>div:first-child>span]:leading-[1.5] [&>div:first-child>span]:text-ink-3 [&>.tag]:border-ink [&>.tag]:bg-ink [&>.tag]:text-paper',
  /** Card that frames the price chart: tighter padding, header ruled off from the toolbar. */
  chartCard:
    'card gap-0 px-6 pb-[18px] pt-[22px] max-[760px]:px-3.5 max-[760px]:py-[18px] [&_.card-head]:items-end [&_.card-head]:px-0.5 [&_.card-head]:pb-3.5 max-[760px]:[&_.card-head]:px-1.5 max-[760px]:[&_.card-head]:pb-0',
  /** Settings-style form: fields pair up two across when there is room; anything else spans the row. */
  form: 'grid max-w-[560px] items-start gap-4 has-[>.field+.field]:grid-cols-[repeat(auto-fit,minmax(240px,1fr))] [&>:not(.field)]:col-span-full [&_.actions]:flex [&_.actions]:items-center [&_.actions]:justify-start [&_.actions]:gap-2.5 [&_.field_small]:mt-0.5 [&_code]:break-all [&_code]:font-mono [&_code]:text-[13px] [&_code]:text-ink',
  /** Small bordered pill for "Back" and "Open" links in rows and headers. */
  pill: 'inline-flex h-8 cursor-pointer items-center gap-1.5 self-start whitespace-nowrap border border-line-strong bg-sheet px-[11px] text-[13px] font-semibold text-ink-2 no-underline transition-colors hover:border-ink hover:bg-ink hover:text-paper',
  /** Two-column page body: main column and side rail that wrap on narrow screens. */
  cols: 'flex flex-wrap items-start gap-4',
  colMain: 'flex min-w-0 flex-[3_1_560px] flex-col gap-4',
  colSide: 'flex min-w-0 flex-[2_1_340px] flex-col gap-4',
  colHalf: 'flex min-w-0 flex-[1_1_460px] flex-col gap-4',
};

/** Square tab button; graphite when selected. */
export const tab = (active: boolean) =>
  cx(
    'inline-flex h-11 cursor-pointer items-center gap-2 border px-[18px] font-mono text-[12px] font-semibold uppercase tracking-[0.06em] transition-colors',
    active
      ? 'border-ink bg-ink text-paper'
      : 'border-line-strong bg-sheet text-ink-2 hover:border-ink hover:bg-paper-2 hover:text-ink'
  );

/** Green or red result strip after an action ("Saved", "Could not load"). */
export const statusNote = (tone: 'success' | 'error' | string) =>
  cx(
    'flex items-center gap-2.5 border px-4 py-3 text-[13.5px] font-medium',
    tone === 'error'
      ? 'border-vermilion-line bg-vermilion-tint text-vermilion-deep'
      : 'border-cobalt-mist bg-cobalt-tint text-cobalt-deep'
  );

/** Small on/off toggle button (chart indicators, list filters). */
export const toggleBtn = (on: boolean) =>
  cx(
    'h-8 cursor-pointer border px-[11px] font-mono text-[10.5px] font-semibold uppercase tracking-[0.08em] transition-colors max-[760px]:min-h-11 pointer-coarse:min-h-11',
    on ? 'border-ink bg-ink text-paper' : 'border-line-strong bg-sheet text-ink-3 hover:border-ink hover:text-ink'
  );
