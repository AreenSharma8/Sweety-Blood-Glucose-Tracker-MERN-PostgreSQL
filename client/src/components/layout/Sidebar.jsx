import { useEffect, useRef, useState } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import { ChartColumn, ClipboardList, LogOut, Menu, Users, X } from 'lucide-react';
import { useAuth } from '../../auth/AuthContext';
import Brand from '../ui/Brand';
import { TrendLine } from '../auth/Illustrations';

const NAV = {
  PATIENT: [
    { to: '/', label: 'Readings', icon: ClipboardList, end: true },
    { to: '/reports', label: 'Reports', icon: ChartColumn },
  ],
  DOCTOR: [{ to: '/patients', label: 'Patients', icon: Users }],
};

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
  const menuButtonRef = useRef(null);
  const closeButtonRef = useRef(null);
  const wasOpen = useRef(false);

  useEffect(() => setOpen(false), [location.pathname]); // close the drawer after navigating

  // Mobile drawer: move focus in on open and back to the menu button on close,
  // close on Escape, and stop the page behind it from scrolling.
  useEffect(() => {
    if (!open) {
      if (wasOpen.current) menuButtonRef.current?.focus();
      wasOpen.current = false;
      return undefined;
    }
    wasOpen.current = true;
    closeButtonRef.current?.focus();
    const onKey = (e) => e.key === 'Escape' && setOpen(false);
    const { overflow } = document.body.style;
    document.body.style.overflow = 'hidden';
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = overflow;
    };
  }, [open]);

  async function handleLogout() {
    await logout();
    navigate('/login', { replace: true });
  }

  return (
    <>
      {/* menu button sits on the left, the side the drawer slides in from */}
      <header className="mobile-bar">
        <button
          ref={menuButtonRef}
          type="button"
          className="mobile-menu-btn"
          onClick={() => setOpen(true)}
          aria-label="Open menu"
          aria-expanded={open}
          aria-controls="app-sidebar"
        >
          <Menu size={22} />
        </button>
        <Brand tone="light" size="md" />
      </header>
      {open && <div className="sidebar-scrim" onClick={() => setOpen(false)} aria-hidden="true" />}

      <aside id="app-sidebar" className={`sidebar${open ? ' is-open' : ''}`}>
        <div className="sidebar-brand">
          <Brand tone="light" size="md" />
          <button
            ref={closeButtonRef}
            type="button"
            className="sidebar-close"
            onClick={() => setOpen(false)}
            aria-label="Close menu"
            tabIndex={open ? 0 : -1}
          >
            <X size={20} />
          </button>
        </div>

        <nav className="sidebar-nav" aria-label="Main">
          {(NAV[user?.role] ?? NAV.PATIENT).map(({ to, label, icon: Icon, end }) => (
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
              <span className="sidebar-user-email">{user?.role === 'DOCTOR' ? 'Doctor · ' : ''}{user?.email}</span>
            </span>
          </div>
        </div>
      </aside>
    </>
  );
}
