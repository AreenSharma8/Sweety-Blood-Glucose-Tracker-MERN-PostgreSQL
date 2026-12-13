import { useEffect, useState } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import { ChartColumn, ClipboardList, LogOut, Menu, X } from 'lucide-react';
import { useAuth } from '../../auth/AuthContext';
import Brand from '../ui/Brand';
import { TrendLine } from '../auth/Illustrations';

const NAV = [
  { to: '/', label: 'Readings', icon: ClipboardList, end: true },
  { to: '/reports', label: 'Reports', icon: ChartColumn },
];

const initials = (name = '') =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0].toUpperCase())
    .join('');

/** Burgundy app sidebar; on small screens a top bar with a slide-in drawer. */
export default function Sidebar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [open, setOpen] = useState(false);

  useEffect(() => setOpen(false), [location.pathname]); // close the drawer after navigating

  async function handleLogout() {
    await logout();
    navigate('/login', { replace: true });
  }

  return (
    <>
      <header className="mobile-bar">
        <Brand tone="light" size="md" />
        <button
          type="button"
          className="mobile-menu-btn"
          onClick={() => setOpen((o) => !o)}
          aria-label={open ? 'Close menu' : 'Open menu'}
          aria-expanded={open}
          aria-controls="app-sidebar"
        >
          {open ? <X size={22} /> : <Menu size={22} />}
        </button>
      </header>
      {open && <div className="sidebar-scrim" onClick={() => setOpen(false)} aria-hidden="true" />}

      <aside id="app-sidebar" className={`sidebar${open ? ' is-open' : ''}`}>
        <div className="sidebar-brand">
          <Brand tone="light" size="md" />
        </div>

        <nav className="sidebar-nav" aria-label="Main">
          {NAV.map(({ to, label, icon: Icon, end }) => (
            <NavLink key={to} to={to} end={end} className="sidebar-link">
              <Icon size={19} aria-hidden="true" />
              <span>{label}</span>
            </NavLink>
          ))}
          <button type="button" className="sidebar-link" onClick={handleLogout}>
            <LogOut size={19} aria-hidden="true" />
            <span>Logout</span>
          </button>
        </nav>

        <div className="sidebar-foot">
          <TrendLine className="sidebar-trend" />
          <div className="sidebar-user">
            <span className="avatar" aria-hidden="true">
              {initials(user?.name)}
            </span>
            <span className="sidebar-user-text">
              <span className="sidebar-user-name">{user?.name}</span>
              <span className="sidebar-user-email">{user?.email}</span>
            </span>
          </div>
        </div>
      </aside>
    </>
  );
}
