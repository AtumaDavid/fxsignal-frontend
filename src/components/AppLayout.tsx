import { useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { Icon, type IconName } from './Icon';
import { AccountBlock, RailFrame, RailGroup, RailLink, RailMeta } from './shell/Rail';
import { cx } from './ui/tw';
import { NotificationsBell } from './NotificationsBell';
import { PullToRefresh } from './PullToRefresh';
import { isStandalone } from '../lib/push';
import { useAuth } from '../lib/auth';
import { DashboardProvider, useDashboard } from '../lib/dashboard';
import { JournalProvider, useJournal } from '../lib/journal';
import {
  PAIRS,
  duration,
  price,
  signedPercent,
  time,
  tzLabel,
  useNow,
} from '../lib/format';
import { usePrefs } from '../lib/prefs';

interface NavItem {
  /** Hover explanation. */
  tip?: string;
  to: string;
  label: string;
  icon: IconName;
  end?: boolean;
}

const MARKET_NAV: NavItem[] = [
  {
    to: '/app',
    label: 'Overview',
    icon: 'grid',
    end: true,
    tip: 'Today at a glance: current signals, open trades, the session map and upcoming news.',
  },
  {
    to: '/app/signals',
    label: 'Signals',
    icon: 'signal',
    tip: 'Current signals with their chart, plan and reasoning.',
  },
  {
    to: '/app/outlook',
    label: 'Week ahead',
    icon: 'layers',
    tip: 'Weekend preparation: bias, key levels and scenarios for the coming week.',
  },
  {
    to: '/app/calendar',
    label: 'Calendar',
    icon: 'calendar',
    tip: 'Scheduled economic releases for USD, EUR and JPY that can move these pairs.',
  },
  {
    to: '/app/performance',
    label: 'Performance',
    icon: 'activity',
    tip: "How the engine's signals have done: hit rate, pips and every past signal.",
  },
  {
    to: '/app/recap',
    label: 'Weekly recap',
    icon: 'chart',
    tip: 'The week in one page: results, best and worst trades, and how you did.',
  },
  {
    to: '/app/stocks',
    label: 'Stock ideas',
    icon: 'arrowUpRight',
    tip: 'Pro: AI picks of Nigerian stocks to buy this week, month and quarter.',
  },
  {
    to: '/app/journal',
    label: 'My journal',
    icon: 'book',
    tip: 'The trades you took, your results, and how they compare with the engine.',
  },
  {
    to: '/app/notifications',
    label: 'Notifications',
    icon: 'bell',
    tip: 'Every alert, kept for 30 days. Delete single ones or clear read/all.',
  },
];

const ACCOUNT_NAV: NavItem[] = [
  {
    to: '/app/billing',
    label: 'Plan & billing',
    icon: 'card',
    tip: 'Your plan and what Pro adds.',
  },
  {
    to: '/app/settings',
    label: 'Settings',
    icon: 'settings',
    tip: 'Profile, alerts, time zone and password.',
  },
  {
    to: '/app/methodology',
    label: 'Methodology',
    icon: 'info',
    tip: 'Exactly how signals are made, managed and scored.',
  },
];

const TITLES: Record<string, string> = {
  '/app': 'Overview',
  '/app/signals': 'Signals',
  '/app/outlook': 'Week ahead',
  '/app/calendar': 'Calendar',
  '/app/performance': 'Performance',
  '/app/journal': 'My journal',
  '/app/recap': 'Weekly recap',
  '/app/stocks': 'Stock ideas',
  '/app/notifications': 'Notifications',
  '/admin': 'Admin',
  '/app/billing': 'Plan & billing',
  '/app/settings': 'Settings',
  '/app/methodology': 'Methodology',
};

export { initials } from './shell/Rail';

function Sidebar({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { user, logout } = useAuth();
  const { data } = useDashboard();
  const isPro = user?.plan === 'PRO';
  const signalCount = data?.predictions.length ?? 0;
  const { data: journal } = useJournal();

  const renderItem = (item: NavItem) => (
    <RailLink
      key={item.to}
      to={item.to}
      end={item.end}
      icon={item.icon}
      label={item.label}
      tip={item.tip}
      onClick={onClose}
      meta={
        item.to === '/app/signals' && signalCount > 0 ? (
          <RailMeta>{signalCount}</RailMeta>
        ) : item.to === '/app/journal' && (journal?.summary.open ?? 0) > 0 ? (
          <RailMeta>{journal?.summary.open} open</RailMeta>
        ) : item.to === '/app/outlook' && data?.marketStatus === 'CLOSED' ? (
          <RailMeta tone="accent">Weekend</RailMeta>
        ) : null
      }
    />
  );

  return (
    <RailFrame
      open={open}
      onClose={onClose}
      label="Primary"
      home="/app"
      foot={
        <>
          <SessionCard />
          <AccountBlock
            name={user?.name}
            email={user?.email}
            onSignOut={() => void logout()}
            plan={
              <NavLink
                to="/app/billing"
                onClick={onClose}
                data-tip={
                  isPro
                    ? 'Pro: a full year of history and the performance breakdown.'
                    : 'Free plan: 7 days of history. Pro keeps a full year.'
                }
                className={
                  isPro
                    ? 'inline-flex h-8 items-center bg-white px-2.5 font-mono text-[10.5px] font-bold uppercase tracking-[0.1em] text-ink hover:text-ink'
                    : 'inline-flex h-8 items-center bg-amber px-2.5 font-mono text-[10.5px] font-bold uppercase tracking-[0.1em] text-white hover:bg-amber-deep hover:text-white'
                }
              >
                {isPro ? 'Pro' : 'Upgrade'}
              </NavLink>
            }
          />
        </>
      }
    >
      <RailGroup title="Market">{MARKET_NAV.map(renderItem)}</RailGroup>
      <RailGroup title="Account">
        {ACCOUNT_NAV.map(renderItem)}
        {user?.isAdmin &&
          renderItem({
            to: '/admin',
            label: 'Admin',
            icon: 'shield',
            tip: 'Owner console on a separate surface: users, credits, alerts, health.',
          })}
      </RailGroup>
    </RailFrame>
  );
}

/** Where we are in the trading day, at the foot of the rail. */
function SessionCard() {
  const { data } = useDashboard();
  const { timeZone } = usePrefs();
  const now = useNow(15_000);
  const open = data?.marketStatus === 'OPEN';
  const next = data ? new Date(data.stats.nextRefresh).getTime() - now : NaN;
  const showLocal = tzLabel(timeZone) !== 'UTC';
  return (
    <div className="border-l-[3px] border-amber bg-plum-deep px-4 py-3.5" aria-live="off">
      <span className="flex items-center gap-2 font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-sky">
        {open && <span className="size-1.5 animate-ledger-live rounded-full bg-amber" />}
        {!data ? 'Market' : open ? (data.killzoneLabel ?? `${data.currentSession} session`) : 'Markets closed'}
      </span>
      <span className="mt-1 block font-mono text-[26px] font-semibold leading-[1.1] tracking-[-0.03em] tabular-nums text-white">
        {time(new Date(now), 'utc')}{' '}
        <small className="text-[11px] font-semibold tracking-[0.08em] text-on-dark-3">UTC</small>
      </span>
      <span className="mt-1 block text-[12px] leading-[1.45] text-on-dark-3">
        {showLocal ? `${time(new Date(now), timeZone)} your time` : 'Signal windows run on UTC'}
        {Number.isFinite(next) && next > 0
          ? `, ${open ? 'next signal' : 'opens'} in ${duration(next)}`
          : ''}
      </span>
    </div>
  );
}

const iconBtn =
  'grid size-10 flex-none place-items-center border border-line-strong text-ink-2 transition-colors hover:border-ink hover:bg-paper-2 hover:text-ink';

function Clock({ label }: { label: string }) {
  const { timeZone } = usePrefs();
  const now = useNow(15_000);
  const local = tzLabel(timeZone) !== 'UTC';
  return (
    <div
      aria-label="Session and time"
      data-tip="The current trading session. Signal windows are scheduled in UTC; your own time is shown next to it."
      className="hidden h-11 flex-none flex-col justify-center border-l-[3px] border-amber bg-plum px-3.5 font-mono text-[10.5px] leading-[1.35] text-on-dark-3 md:flex"
    >
      <span className="whitespace-nowrap text-[9.5px] font-bold uppercase tracking-[0.14em] text-sky">{label}</span>
      <span className="whitespace-nowrap">
        <b className="font-semibold tabular-nums text-white">{time(new Date(now), 'utc')}</b> UTC
        {local && (
          <>
            {' '}· <span className="font-semibold tabular-nums text-white">{time(new Date(now), timeZone)}</span>{' '}
            {tzLabel(timeZone)}
          </>
        )}
      </span>
    </div>
  );
}

function Topbar({ onMenu }: { onMenu: () => void }) {
  const location = useLocation();
  const navigate = useNavigate();
  const { data } = useDashboard();
  const open = data?.marketStatus === 'OPEN';
  const isSubpage = location.pathname !== '/app';
  // Installed (Home Screen) apps have no browser reload button.
  const [standalone] = useState(isStandalone);

  function goBack() {
    // BrowserRouter stores an index in history.state. Using it prevents a
    // direct deep link from sending someone out of the installed app.
    const historyState = window.history.state as { idx?: number } | null;
    if (typeof historyState?.idx === 'number' && historyState.idx > 0) {
      navigate(-1);
    } else {
      navigate('/app');
    }
  }

  const title =
    TITLES[location.pathname] ??
    (location.pathname.startsWith('/app/plan/') ? 'Trade plan' : 'FXSignal');

  return (
    <header className="sticky top-0 z-30 box-content flex h-[60px] items-center gap-3 border-b border-line-strong bg-white px-[max(16px,env(safe-area-inset-left))] [border-top:env(safe-area-inset-top)_solid_var(--color-plum)] sm:h-[68px] sm:px-8">
      {isSubpage && (
        <button className={cx(iconBtn, 'lg:hidden')} onClick={goBack} aria-label="Go back" data-tip="Go back to the previous page">
          <Icon name="arrowLeft" size={18} />
        </button>
      )}
      <button className={cx(iconBtn, 'hidden sm:grid lg:hidden')} onClick={onMenu} aria-label="Open menu">
        <Icon name="menu" size={20} />
      </button>
      <div className="flex min-w-0 flex-col">
        <span className="hidden font-mono text-[10px] font-semibold uppercase tracking-[0.18em] text-ink-4 sm:block">
          FXSignal desk
        </span>
        <span className="truncate text-[17px] font-semibold tracking-[-0.01em] text-ink">{title}</span>
      </div>
      <div className="ml-auto hidden min-w-0 items-stretch md:flex" aria-label="Last prices">
        {PAIRS.map((pair, index) => {
          const quote = data?.prices.find((p) => p.pairCode === pair);
          const change = quote?.changePercent ?? null;
          return (
            <div
              key={pair}
              data-tip="Last price from the latest 15-minute candle, and the change since yesterday's daily close."
              className={cx(
                'flex h-11 flex-col justify-center border-l border-line px-4',
                index > 0 && 'hidden xl:flex'
              )}
            >
              <span className="font-mono text-[10px] font-bold tracking-[0.1em] text-ink-4">{pair}</span>
              <span className="flex items-baseline gap-2 font-mono tabular-nums">
                <span className="text-[14.5px] font-semibold tracking-[-0.02em] text-ink">{price(pair, quote?.price)}</span>
                <span
                  className={cx(
                    'text-[12px] font-semibold',
                    change === null ? 'text-ink-4' : change >= 0 ? 'text-cobalt-deep' : 'text-vermilion-deep'
                  )}
                >
                  {signedPercent(change)}
                </span>
              </span>
            </div>
          );
        })}
      </div>
      <div className="ml-auto flex items-center gap-2 md:ml-0">
        <Clock
          label={
            data
              ? open
                ? (data.killzoneLabel ?? `${data.currentSession} session`)
                : 'Market closed'
              : 'Market'
          }
        />
        {standalone && (
          <button
            className={iconBtn}
            onClick={() => window.location.reload()}
            aria-label="Refresh"
            data-tip="Refresh. You can also pull down from the top of the page."
          >
            <Icon name="refresh" size={16} />
          </button>
        )}
        <NotificationsBell />
      </div>
    </header>
  );
}

/** Phone navigation: four destinations and More (opens the full menu), like a native app. */
const TABS: { to: string; label: string; icon: IconName; end?: boolean }[] = [
  { to: '/app', label: 'Overview', icon: 'grid', end: true },
  { to: '/app/signals', label: 'Signals', icon: 'signal' },
  { to: '/app/outlook', label: 'Week', icon: 'layers' },
  { to: '/app/journal', label: 'Journal', icon: 'book' },
];

function TabBar({ onMore, moreOpen }: { onMore: () => void; moreOpen: boolean }) {
  const { data } = useDashboard();
  const live = data?.predictions.filter((p) => p.live?.state === 'running').length ?? 0;
  const tab =
    'relative flex min-w-0 flex-1 flex-col items-center justify-center gap-1 pt-2 pb-1.5 font-mono text-[10px] font-semibold uppercase tracking-[0.08em] no-underline [-webkit-touch-callout:none] select-none';
  return (
    <nav
      aria-label="Tabs"
      data-no-ptr
      className="fixed inset-x-0 bottom-0 z-40 flex border-t border-line-strong bg-white/95 pb-[env(safe-area-inset-bottom)] pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)] backdrop-blur sm:hidden"
    >
      {TABS.map((t) => (
        <NavLink
          key={t.to}
          to={t.to}
          end={t.end}
          className={({ isActive }) =>
            cx(
              tab,
              "before:absolute before:inset-x-4 before:top-0 before:h-[3px] before:content-['']",
              isActive ? 'text-ink before:bg-amber' : 'text-ink-4 hover:text-ink'
            )
          }
        >
          <span className="relative">
            <Icon name={t.icon} size={21} />
            {t.to === '/app/signals' && live > 0 && (
              <span className="absolute -right-2.5 -top-1.5 grid h-4 min-w-4 place-items-center bg-amber px-1 text-[9px] font-bold text-white">
                {live}
              </span>
            )}
          </span>
          {t.label}
        </NavLink>
      ))}
      <button
        type="button"
        onClick={onMore}
        aria-expanded={moreOpen}
        className={cx(tab, 'cursor-pointer', moreOpen ? 'text-ink' : 'text-ink-4')}
      >
        <Icon name="menu" size={21} />
        More
      </button>
    </nav>
  );
}

function Shell() {
  const [menuOpen, setMenuOpen] = useState(false);
  const location = useLocation();

  useEffect(() => {
    window.scrollTo(0, 0);
    setMenuOpen(false);
  }, [location.pathname]);

  return (
    <div className="grid min-h-screen bg-paper lg:grid-cols-[264px_minmax(0,1fr)]">
      <PullToRefresh />
      <Sidebar open={menuOpen} onClose={() => setMenuOpen(false)} />
      <div className="flex min-w-0 flex-col">
        <Topbar onMenu={() => setMenuOpen(true)} />
        <main className="content max-sm:pb-[calc(88px+env(safe-area-inset-bottom))]" id="main">
          <Outlet />
        </main>
      </div>
      <TabBar onMore={() => setMenuOpen((v) => !v)} moreOpen={menuOpen} />
    </div>
  );
}

export function AppLayout() {
  return (
    <DashboardProvider>
      <JournalProvider>
        <Shell />
      </JournalProvider>
    </DashboardProvider>
  );
}
