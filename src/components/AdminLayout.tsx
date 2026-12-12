import { NavLink, Navigate, Outlet } from 'react-router-dom';
import { Icon } from './Icon';
import { BrandGlyph } from './ui/Brand';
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

function initials(name: string) {
  return (
    name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((p) => p[0]?.toUpperCase())
      .join('') || '?'
  );
}

export function AdminLayout() {
  const { user, logout } = useAuth();
  if (user && !user.isAdmin) return <Navigate to="/app" replace />;

  return (
    <div className="shell admin-shell">
      <aside className="sidebar" aria-label="Admin">
        <div className="sidebar-top">
          <NavLink to="/admin" className="brand">
            <BrandGlyph />
            FXSignal
          </NavLink>
          <span className="chip chip-plum">Admin</span>
        </div>
        <nav className="nav-group" aria-label="Admin">
          {LINKS.map((l) => (
            <NavLink
              key={l.to}
              to={l.to}
              end={l.end}
              className={({ isActive }) => `nav-link${isActive ? ' active' : ''}`}
            >
              <Icon name={l.icon} size={18} />
              {l.label}
            </NavLink>
          ))}
          <NavLink to="/app" className="nav-link">
            <Icon name="arrowLeft" size={18} />
            Back to app
          </NavLink>
        </nav>
        <div className="sidebar-foot">
          <div className="account-card">
            <div className="account-card-who">
              <span className="avatar">{initials(user?.name ?? '')}</span>
              <span className="account-chip-copy">
                <strong>{user?.name}</strong>
                <span>{user?.email}</span>
              </span>
            </div>
            <div className="account-card-actions">
              <span className="plan-pill">Owner</span>
              <button type="button" className="signout-pill" onClick={() => void logout()}>
                <Icon name="logout" size={16} /> Sign out
              </button>
            </div>
          </div>
        </div>
      </aside>
      <div className="main">
        <main className="content" id="main">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
