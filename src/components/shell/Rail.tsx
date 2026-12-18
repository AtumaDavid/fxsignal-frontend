import type { ReactNode } from 'react';
import { NavLink } from 'react-router-dom';
import { Icon, type IconName } from '../Icon';
import { Wordmark } from '../ui/Brand';
import { cx, eyebrow } from '../ui/tw';

/**
 * Shared pieces of the graphite side rail used by the app and admin shells.
 * Off-canvas below `lg`, sticky full-height column above it.
 */

export function initials(name: string) {
  return (
    name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase())
      .join('') || '?'
  );
}

export function RailFrame({
  open,
  onClose,
  label,
  home,
  badge,
  children,
  foot,
}: {
  open: boolean;
  onClose: () => void;
  label: string;
  home: string;
  badge?: ReactNode;
  children: ReactNode;
  foot?: ReactNode;
}) {
  return (
    <>
      {open && (
        <div
          className="fixed inset-0 z-[44] bg-plum-deep/60 lg:hidden"
          data-no-ptr
          onClick={onClose}
          aria-hidden="true"
        />
      )}
      <aside
        aria-label={label}
        data-no-ptr
        className={cx(
          'fixed inset-y-0 left-0 z-[45] flex h-dvh w-[min(288px,86vw)] flex-col overflow-y-auto overscroll-contain bg-plum pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)] pl-[env(safe-area-inset-left)] lg:pt-0 lg:pb-0 lg:pl-0 text-on-dark-2 transition-transform duration-200 [scrollbar-color:#2a2f38_transparent] [scrollbar-width:thin]',
          'lg:sticky lg:top-0 lg:z-40 lg:h-screen lg:w-auto lg:translate-x-0',
          open ? 'translate-x-0 shadow-pop' : '-translate-x-full'
        )}
      >
        <div className="h-1 flex-none bg-amber" aria-hidden="true" />
        <div className="flex h-[72px] flex-none items-center justify-between gap-3 border-b border-white/10 px-5">
          <NavLink to={home} onClick={onClose} className="inline-flex" aria-label="FXSignal home">
            <Wordmark />
          </NavLink>
          {badge}
          <button
            className="grid size-9 place-items-center border border-white/20 text-on-dark-2 hover:bg-white/10 hover:text-white lg:hidden"
            onClick={onClose}
            aria-label="Close menu"
          >
            <Icon name="close" size={16} />
          </button>
        </div>
        <div className="flex flex-1 flex-col gap-6 px-3 py-5">{children}</div>
        {foot && <div className="mt-auto grid gap-3 border-t border-white/10 p-4">{foot}</div>}
      </aside>
    </>
  );
}

export function RailGroup({ title, children }: { title?: string; children: ReactNode }) {
  return (
    <nav aria-label={title ?? 'Main'} className="flex flex-col">
      {title && <div className={cx(eyebrow, 'px-3 pb-2 text-[10px] text-on-dark-3')}>{title}</div>}
      {children}
    </nav>
  );
}

export function RailLink({
  to,
  end,
  icon,
  label,
  tip,
  meta,
  onClick,
}: {
  to: string;
  end?: boolean;
  icon: IconName;
  label: string;
  tip?: string;
  meta?: ReactNode;
  onClick?: () => void;
}) {
  return (
    <NavLink
      to={to}
      end={end}
      data-tip={tip}
      onClick={onClick}
      className={({ isActive }) =>
        cx(
          'group relative flex h-10 items-center gap-3 border-l-[3px] px-3 text-[14px] font-medium transition-colors',
          isActive
            ? 'border-amber bg-white/[0.07] font-semibold text-white hover:text-white'
            : 'border-transparent text-on-dark-2 hover:bg-white/[0.04] hover:text-white'
        )
      }
    >
      {({ isActive }) => (
        <>
          <span className={cx('flex-none', isActive ? 'text-sky' : 'text-on-dark-3 group-hover:text-white')}>
            <Icon name={icon} size={16} />
          </span>
          <span className="truncate">{label}</span>
          {meta}
        </>
      )}
    </NavLink>
  );
}

/** Small count/label at the right edge of a rail link. */
export function RailMeta({ children, tone = 'plain' }: { children: ReactNode; tone?: 'plain' | 'accent' }) {
  return tone === 'accent' ? (
    <span className="ml-auto bg-amber px-1.5 py-0.5 font-mono text-[9.5px] font-bold uppercase tracking-[0.08em] text-white">
      {children}
    </span>
  ) : (
    <span className="ml-auto whitespace-nowrap font-mono text-[11px] font-semibold text-on-dark-3">
      {children}
    </span>
  );
}

export function AccountBlock({
  name,
  email,
  plan,
  onSignOut,
}: {
  name?: string;
  email?: string;
  plan: ReactNode;
  onSignOut: () => void;
}) {
  return (
    <div className="grid gap-3 border border-white/10 bg-plum-700 p-3">
      <div className="flex min-w-0 items-center gap-3">
        <span className="grid size-9 flex-none place-items-center bg-amber font-mono text-[12px] font-bold text-white">
          {initials(name ?? '')}
        </span>
        <span className="flex min-w-0 flex-col">
          <strong className="truncate text-[13.5px] font-semibold text-white">{name}</strong>
          <span className="truncate text-[11.5px] text-on-dark-3">{email}</span>
        </span>
      </div>
      <div className="flex items-center gap-2">
        {plan}
        <button
          type="button"
          onClick={onSignOut}
          className="ml-auto inline-flex h-8 items-center gap-1.5 border border-white/20 px-2.5 text-[12px] font-semibold text-on-dark-2 hover:bg-white/10 hover:text-white"
        >
          <Icon name="logout" size={14} /> Sign out
        </button>
      </div>
    </div>
  );
}
