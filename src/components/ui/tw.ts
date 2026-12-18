import { twMerge } from 'tailwind-merge';
/**
 * Shared Tailwind class recipes for the redesigned surfaces (public site,
 * auth, app shell). Square corners everywhere; graphite panels, electric-blue accent.
 * Keep recipes small and composable: join them with `cx`.
 */

/**
 * Join class names; when two utilities set the same property (say a base
 * `bg-sheet` and a variant's `bg-amber-tint`), the later one wins.
 */
export function cx(...parts: Array<string | false | null | undefined>) {
  return twMerge(parts.filter(Boolean).join(' '));
}

/** Page container: one measure for every section. */
export const container = 'mx-auto w-full max-w-[1240px] px-5 sm:px-8';

/** Small uppercase label above headings. */
export const eyebrow =
  'font-mono text-[11px] font-semibold uppercase tracking-[0.18em]';

const btnBase =
  'inline-flex items-center justify-center gap-2 whitespace-nowrap font-semibold tracking-[0.01em] transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 disabled:cursor-not-allowed disabled:opacity-50';

export const btn = {
  md: cx(btnBase, 'h-11 px-5 text-[14px]'),
  lg: cx(btnBase, 'h-[52px] px-7 text-[15px]'),
  /** Graphite fill: secondary solid action on light surfaces. */
  solid:
    'bg-plum text-white hover:bg-plum-700 hover:text-white focus-visible:outline-plum',
  /** Electric-blue fill: the primary action on any surface. */
  accent: 'bg-amber text-white hover:bg-amber-deep hover:text-white focus-visible:outline-amber',
  /** Hairline on graphite surfaces. */
  ghostDark:
    'border border-white/30 text-white hover:border-white hover:bg-white/10 hover:text-white focus-visible:outline-sky',
  /** Hairline on light surfaces. */
  outline:
    'border border-ink text-ink hover:bg-ink hover:text-white focus-visible:outline-plum',
};

/** Section heading with the short accent rule beneath, like a report title. */
export const ruleUnder =
  "relative pb-4 after:absolute after:bottom-0 after:left-0 after:h-[3px] after:w-12 after:bg-amber after:content-['']";

/** Wrapper classes that put the session dial on a graphite surface. */
export const dialDark =
  '[&_.dial-face]:bg-plum-deep [&_.dial-face]:shadow-[inset_0_0_0_6px_#1a1d23] [&_.dial-time]:text-white [&_.dial-label]:text-sky [&_.dial-now]:border-white [&_.dial-now]:bg-amber';
