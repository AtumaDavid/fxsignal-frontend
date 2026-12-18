import { Link } from 'react-router-dom';
import { cx } from './tw';

/** The square electric-blue mark with a white trend stroke. */
export function BrandGlyph({ className = 'size-8' }: { className?: string }) {
  return (
    <svg className={cx('flex-none', className)} viewBox="0 0 32 32" aria-hidden="true">
      <rect width="32" height="32" fill="#2f5bff" />
      <path
        d="M7 21.5 13 15.5l4 4 8-9"
        fill="none"
        stroke="#ffffff"
        strokeWidth="2.6"
        strokeLinecap="square"
        strokeLinejoin="miter"
      />
    </svg>
  );
}

/**
 * Wordmark: glyph, name, and a small descriptor line under it.
 * `tone` is the surface it sits on.
 */
export function Wordmark({
  tone = 'dark',
  tagline = true,
}: {
  tone?: 'dark' | 'light';
  tagline?: boolean;
}) {
  return (
    <span className="inline-flex items-center gap-3">
      <BrandGlyph className="size-9" />
      <span className="flex flex-col leading-none">
        <span
          className={cx(
            'text-[20px] font-semibold tracking-[-0.02em]',
            tone === 'dark' ? 'text-white' : 'text-ink'
          )}
        >
          FXSignal
        </span>
        {tagline && (
          <span
            className={cx(
              'mt-1 hidden whitespace-nowrap font-mono text-[9.5px] font-medium uppercase tracking-[0.2em] sm:block',
              tone === 'dark' ? 'text-on-dark-3' : 'text-ink-4'
            )}
          >
            Intraday <span className="text-sky">FX</span> research
          </span>
        )}
      </span>
    </span>
  );
}

export function Brand({ to = '/', tone = 'dark' }: { to?: string; tone?: 'dark' | 'light' }) {
  return (
    <Link to={to} className="inline-flex" aria-label="FXSignal home">
      <Wordmark tone={tone} />
    </Link>
  );
}
