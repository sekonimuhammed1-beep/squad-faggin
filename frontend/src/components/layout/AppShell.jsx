
import { useEffect, useState } from 'react';
import {
  Navigate,
  NavLink,
  Outlet,
  useLocation,
  useNavigate,
} from 'react-router-dom';

import {
  LayoutDashboard,
  LogOut,
  Menu,
  Moon,
  Package,
  Sun,
  X,
  Boxes,
  ShoppingCart,
  Truck,
  Sparkles,
  Settings,
} from 'lucide-react';

import Logo from '../branding/Logo.jsx';
import { useTheme } from '../../theme.jsx';
import {
  apiRequest,
  clearAccessToken,
  getAccessToken,
} from '../../lib/api.js';

const NAV = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/products', label: 'Products', icon: Package },
  { to: '/inventory', label: 'Inventory', icon: Boxes },
  { to: '/sales', label: 'Sales', icon: ShoppingCart },
  { to: '/purchases', label: 'Purchases', icon: Truck },
  { to: '/assistant', label: 'AI Assistant', icon: Sparkles },
  { to: '/settings', label: 'Settings', icon: Settings },
];

const item =
  'flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan';

export function ProtectedRoute() {
  return getAccessToken()
    ? <Outlet />
    : <Navigate to="/login" replace />;
}

export default function AppShell() {
  const [open, setOpen] = useState(false);
  const [business, setBusiness] = useState(null);

  const { dark, toggle } = useTheme();
  const navigate = useNavigate();
  const { pathname } = useLocation();

  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  useEffect(() => {
    apiRequest('/auth/me')
      .then((me) => {
        if (me.business) {
          setBusiness(me.business);
        } else {
          navigate('/onboarding', { replace: true });
        }
      })
      .catch(() => {});
  }, [navigate]);

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') setOpen(false);
    };

    window.addEventListener('keydown', onKey);

    return () => window.removeEventListener('keydown', onKey);
  }, []);

  async function logout() {
    try {
      await apiRequest('/auth/logout', { method: 'POST' });
    } catch {
      // Sign out locally even if the server request fails.
    }

    clearAccessToken();
    navigate('/login', { replace: true });
  }

  const sidebarClass = dark
    ? 'bg-[#111B2D] border-r border-slate-800'
    : 'bg-[#0A1330]';

  const mainClass = dark
    ? 'bg-[#0B1120] text-slate-100'
    : 'bg-page text-navy';

  return (
    <div className={`min-h-screen transition-colors duration-200 ${mainClass}`}>

      {/* Mobile header */}
      <header className={`sticky top-0 z-30 flex h-14 items-center gap-3 border-b px-4 transition-colors duration-200 lg:hidden ${
        dark
          ? 'border-slate-800 bg-[#111B2D]'
          : 'border-silver bg-white'
      }`}>
        <button
          type="button"
          aria-label="Open menu"
          aria-expanded={open}
          onClick={() => setOpen(true)}
          className="rounded-md p-2 text-current hover:bg-slate-500/10"
        >
          <Menu size={20} />
        </button>

        <Logo variant="mark" size="sm" />

        <span className="font-semibold">
          Ọja IQ
        </span>
      </header>

      {/* Mobile overlay */}
      {open && (
        <button
          type="button"
          aria-label="Close menu"
          onClick={() => setOpen(false)}
          className="fixed inset-0 z-40 bg-black/60 lg:hidden"
        />
      )}

      {/* Sidebar */}
      <nav
        aria-label="Main navigation"
        className={`fixed inset-y-0 left-0 z-50 flex w-64 flex-col p-3 text-white transition-colors duration-200 ${sidebarClass} ${
          open ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}
      >
        <div className="mb-4 flex h-12 items-center gap-2 px-2">
          <Logo variant="mark" surface="dark" size="sm" />

          <span className="font-semibold">
            Ọja IQ
          </span>

          <button
            type="button"
            aria-label="Close menu"
            onClick={() => setOpen(false)}
            className="ml-auto p-1 lg:hidden"
          >
            <X size={20} />
          </button>
        </div>

        <div className="flex-1 space-y-1">
          {NAV.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              className={({ isActive }) =>
                `${item} ${
                  isActive
                    ? 'bg-brand text-white shadow-sm'
                    : 'text-white/70 hover:bg-white/10 hover:text-white'
                }`
              }
            >
              <Icon size={18} aria-hidden="true" />
              {label}
            </NavLink>
          ))}
        </div>

        {business && (
          <p className="truncate border-t border-white/10 px-3 py-3 text-sm font-medium text-white/80">
            {business.name}
          </p>
        )}

        {/* Theme toggle */}
        <button
          type="button"
          onClick={toggle}
          aria-label={`Switch to ${dark ? 'light' : 'dark'} theme`}
          className={`${item} text-white/80 hover:bg-white/10 hover:text-white`}
        >
          {dark ? <Sun size={18} /> : <Moon size={18} />}
          {dark ? 'Light theme' : 'Dark theme'}
        </button>

        {/* Logout */}
        <button
          type="button"
          onClick={logout}
          className={`${item} text-white/80 hover:bg-red-500/15 hover:text-red-300`}
        >
          <LogOut size={18} />
          Log out
        </button>
      </nav>

      {/* Main application */}
      <main
        className={`min-h-screen transition-colors duration-200 lg:ml-64 ${mainClass}`}
      >
        <Outlet />
      </main>
    </div>
  );
}
