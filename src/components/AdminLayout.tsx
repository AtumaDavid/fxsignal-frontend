import { useState } from 'react';
import { Navigate, Outlet } from 'react-router-dom';
import { Icon } from './Icon';
import { AccountBlock, RailFrame, RailGroup, RailLink } from './shell/Rail';
import { useAuth } from '../lib/auth';

/**
 * Isolated admin shell, mounted at /admin — outside the main /app layout on
 * purpose. Admins get a separate surface with no market nav, no journal and
 * no upsell, so the owner console never shares chrome with the trading app.
 * Access is still enforced by the API (ADMIN_EMAILS + requireAdmin): this
 * layout only hides the UI, the server is the gate.
 *
 * To run it as a truly separate site (recommended), deploy a second frontend
 * with VITE_ADMIN_ONLY=1 on an admin-only domain (e.g.
 * admin.fxsignal.example) and add that origin to the API's FRONTEND_URL.
 * The API rejects every /api/admin call from non-admin accounts either way.
 */
const LINKS = [
  { to: '/admin', end: true, icon: 'shield', label: 'Overview' },
  { to: '/admin/ngx', end: true, icon: 'globe', label: 'Nigerian stocks' },
  { to: '/admin/ngx/picks', end: false, icon: 'activity', label: 'AI stock picks' },
] as const;

export function AdminLayout() {
  const { user, logout } = useAuth();
  const [open, setOpen] = useState(false);
  if (user && !user.isAdmin) return <Navigate to="/app" replace />;
  const close = () => setOpen(false);

  return (
    <div className="grid min-h-screen bg-paper lg:grid-cols-[264px_minmax(0,1fr)]">
      <RailFrame
        open={open}
        onClose={close}
        label="Admin"
        home="/admin"
        foot={
          <AccountBlock
            name={user?.name}
            email={user?.email}
            onSignOut={() => void logout()}
            plan={
              <span className="inline-flex h-8 items-center bg-amber px-2.5 font-mono text-[10.5px] font-bold uppercase tracking-[0.1em] text-white">
                Owner
              </span>
            }
          />
        }
      >
        <RailGroup title="Admin console">
          {LINKS.map((l) => (
            <RailLink key={l.to} to={l.to} end={l.end} icon={l.icon} label={l.label} onClick={close} />
          ))}
        </RailGroup>
        <RailGroup title="Switch">
          <RailLink to="/app" icon="arrowLeft" label="Back to app" onClick={close} />
        </RailGroup>
      </RailFrame>
      <div className="flex min-w-0 flex-col">
        <header className="sticky top-0 z-30 box-content flex h-[60px] items-center gap-3 border-b border-line-strong bg-white px-[max(16px,env(safe-area-inset-left))] [border-top:env(safe-area-inset-top)_solid_var(--color-plum)] sm:h-[68px] sm:px-8">
          <button
            className="grid size-10 place-items-center border border-line-strong text-ink-2 hover:border-ink hover:text-ink lg:hidden"
            onClick={() => setOpen(true)}
            aria-label="Open menu"
          >
            <Icon name="menu" size={20} />
          </button>
          <div className="flex flex-col">
            <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.18em] text-ink-4">Owner console</span>
            <span className="text-[17px] font-semibold text-ink">Admin</span>
          </div>
          <span className="ml-auto bg-plum px-2.5 py-1.5 font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-sky">
            Restricted
          </span>
        </header>
        <main className="content" id="main">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
