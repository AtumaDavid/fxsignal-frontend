import { useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { Icon, type IconName } from './Icon';
import { BrandGlyph } from './ui/Brand';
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

export function initials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join('');
}

function Sidebar({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { user, logout } = useAuth();
  const { data } = useDashboard();
  const isPro = user?.plan === 'PRO';
  const signalCount = data?.predictions.length ?? 0;
  const { data: journal } = useJournal();

  const renderItem = (item: NavItem) => (
    <NavLink
      key={item.to}
      to={item.to}
      end={item.end}
      data-tip={item.tip}
      className={({ isActive }) => `nav-link${isActive ? ' active' : ''}`}
      onClick={onClose}
    >
      <Icon name={item.icon} size={16} />
      {item.label}
      {item.to === '/app/signals' && signalCount > 0 && (
        <span className="nav-meta">{signalCount}</span>
      )}
      {item.to === '/app/journal' && (journal?.summary.open ?? 0) > 0 && (
        <span className="nav-meta">{journal?.summary.open} open</span>
      )}
      {item.to === '/app/outlook' && data?.marketStatus === 'CLOSED' && (
        <span className="nav-meta-pill">Weekend</span>
      )}
    </NavLink>
  );

  return (
    <>
      {open && (
        <div className="sidebar-scrim" onClick={onClose} aria-hidden="true" />
      )}
      <aside className={`sidebar${open ? ' open' : ''}`} aria-label="Primary">
        <div className="sidebar-top">
          <NavLink to="/app" className="brand" onClick={onClose}>
            <BrandGlyph />
            FXSignal
          </NavLink>
          <button
            className="icon-btn sidebar-close"
            onClick={onClose}
            aria-label="Close menu"
          >
            <Icon name="close" size={16} />
          </button>
        </div>

        <nav className="nav-group" aria-label="Market">
          {MARKET_NAV.map(renderItem)}
        </nav>
        <nav className="nav-group" aria-label="Account">
          <div className="nav-heading">Account</div>
          {ACCOUNT_NAV.map(renderItem)}
          {user?.isAdmin &&
            renderItem({
              to: '/admin',
              label: 'Admin',
              icon: 'shield',
              tip: 'Owner console on a separate surface: users, credits, alerts, health.',
            })}
        </nav>

        <div className="sidebar-foot">
          <SessionCard />
          <div className="account-card">
            <div className="account-card-who">
              <span className="avatar">{initials(user?.name ?? '')}</span>
              <span className="account-chip-copy">
                <strong>{user?.name}</strong>
                <span>{user?.email}</span>
              </span>
            </div>
            <div className="account-card-actions">
              <NavLink
                to="/app/billing"
                className={`plan-pill${isPro ? '' : ' free'}`}
                onClick={onClose}
                data-tip={
                  isPro
                    ? 'Pro: a full year of history and the performance breakdown.'
                    : 'Free plan: 7 days of history. Pro keeps a full year.'
                }
              >
                {isPro ? 'Pro' : 'Free · See Pro'}
              </NavLink>
              <button
                type="button"
                className="signout-pill"
                onClick={() => void logout()}
              >
                <Icon name="logout" size={16} /> Sign out
              </button>
            </div>
          </div>
        </div>
      </aside>
    </>
  );
}

/** The coral "where are we in the day" card at the foot of the sidebar. */
function SessionCard() {
  const { data } = useDashboard();
  const { timeZone } = usePrefs();
  const now = useNow(15_000);
  const open = data?.marketStatus === 'OPEN';
  const next = data ? new Date(data.stats.nextRefresh).getTime() - now : NaN;
  const showLocal = tzLabel(timeZone) !== 'UTC';
  return (
    <div className="session-card" aria-live="off">
      <span className="session-card-title">
        {!data ? 'Market' : open ? (data.killzoneLabel ?? `${data.currentSession} session`) : 'Markets closed'}
      </span>
      <span className="session-card-time num">
        {time(new Date(now), 'utc')} <small>UTC</small>
      </span>
      <span className="session-card-sub">
        {showLocal ? `${time(new Date(now), timeZone)} your time` : 'Signal windows run on UTC'}
        {Number.isFinite(next) && next > 0
          ? ` · ${open ? 'next signal' : 'opens'} in ${duration(next)}`
          : ''}
      </span>
    </div>
  );
}

function Clock({ label }: { label: string }) {
  const { timeZone } = usePrefs();
  const now = useNow(15_000);
  const local = tzLabel(timeZone) !== 'UTC';
  return (
    <div
      className="tb-session"
      aria-label="Session and time"
      data-tip="The current trading session. Signal windows are scheduled in UTC; your own time is shown next to it."
    >
      <span className="tb-session-name">{label}</span>
      <span className="tb-session-time">
        <b className="num">{time(new Date(now), 'utc')}</b> UTC
        {local && (
          <>
            {' '}· <span className="num">{time(new Date(now), timeZone)}</span>{' '}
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

  return (
    <header className="topbar">
      {isSubpage && (
        <button
          className="icon-btn topbar-back"
          onClick={goBack}
          aria-label="Go back"
          data-tip="Go back to the previous page"
        >
          <Icon name="arrowLeft" size={18} />
        </button>
      )}
      <button
        className="icon-btn topbar-menu"
        onClick={onMenu}
        aria-label="Open menu"
      >
        <Icon name="menu" size={22} />
      </button>
      <span className="topbar-title">
        {TITLES[location.pathname] ??
          (location.pathname.startsWith('/app/plan/') ? 'Trade plan' : 'FXSignal')}
      </span>
      <div className="ticker" aria-label="Last prices">
        {PAIRS.map((pair, index) => {
          const quote = data?.prices.find((p) => p.pairCode === pair);
          const change = quote?.changePercent ?? null;
          return (
            <div
              key={pair}
              className={`ticker-item${index > 0 ? ' secondary' : ''}`}
              data-tip="Last price from the latest 15-minute candle, and the change since yesterday's daily close."
            >
              <b>{pair}</b>
              <span className="num">{price(pair, quote?.price)}</span>
              <span
                className={`num ${change === null ? 'faint' : change >= 0 ? 'up' : 'down'}`}
              >
                {signedPercent(change)}
              </span>
            </div>
          );
        })}
      </div>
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
          className="icon-btn"
          onClick={() => window.location.reload()}
          aria-label="Refresh"
          data-tip="Refresh. You can also pull down from the top of the page."
        >
          <Icon name="refresh" size={16} />
        </button>
      )}
      <NotificationsBell />
    </header>
  );
}

function Shell() {
  const [menuOpen, setMenuOpen] = useState(false);
  const location = useLocation();

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [location.pathname]);

  return (
    <div className="shell">
      <PullToRefresh />
      <Sidebar open={menuOpen} onClose={() => setMenuOpen(false)} />
      <div className="main">
        <Topbar onMenu={() => setMenuOpen(true)} />
        <main className="content" id="main">
          <Outlet />
        </main>
      </div>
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
