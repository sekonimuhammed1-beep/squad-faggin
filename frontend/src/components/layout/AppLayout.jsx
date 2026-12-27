
import { useState } from 'react';
import { NavLink } from 'react-router-dom';
import {
  LayoutDashboard,
  Package,
  Boxes,
  ShoppingCart,
  ShoppingBag,
  Bot,
  Settings,
  Menu,
  X,
  Sun,
  Moon,
} from 'lucide-react';

import Logo from '../branding/Logo.jsx';
import { useTheme } from '../../context/ThemeContext.jsx';

const NAV_ITEMS = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/products', label: 'Products', icon: Package },
  { to: '/inventory', label: 'Inventory', icon: Boxes },
  { to: '/sales', label: 'Sales', icon: ShoppingCart },
  { to: '/purchases', label: 'Purchases', icon: ShoppingBag },
  { to: '/assistant', label: 'Shop Assistant', icon: Bot },
  { to: '/settings', label: 'Settings', icon: Settings },
];

function ThemeToggle() {
  const { isDark, toggleTheme } = useTheme();

  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={`Switch to ${isDark ? 'light' : 'dark'} mode`}
      title={`Switch to ${isDark ? 'light' : 'dark'} mode`}
      className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 transition hover:bg-slate-100 focus:outline-none focus:ring-2 focus:ring-brand dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
    >
      {isDark ? <Sun size={19} /> : <Moon size={19} />}
    </button>
  );
}

function Sidebar({ onNavigate }) {
  return (
    <nav className="flex h-full flex-col bg-navy text-white">
      <div className="flex h-16 items-center gap-2 border-b border-white/10 px-5">
        <Logo variant="mark" surface="dark" size="sm" />
        <span className="font-heading text-base font-semibold tracking-tight">
          Ọja IQ
        </span>
      </div>

      <div className="px-4 pt-6">
        <p className="px-2 font-body text-xs font-semibold uppercase tracking-wider text-slate-400">
          Workspace
        </p>
      </div>

      <ul className="flex-1 space-y-1 px-3 py-3">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;

          return (
            <li key={item.to}>
              <NavLink
                to={item.to}
                onClick={onNavigate}
                className={({ isActive }) =>
                  [
                    'flex items-center gap-3 rounded-xl px-3 py-3',
                    'font-body text-sm transition-colors',
                    'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand',
                    isActive
                      ? 'bg-brand/20 text-white'
                      : 'text-slate-300 hover:bg-white/5 hover:text-white',
                  ].join(' ')
                }
              >
                <Icon size={18} aria-hidden="true" />
                <span>{item.label}</span>
              </NavLink>
            </li>
          );
        })}
      </ul>

      <div className="border-t border-white/10 p-4">
        <p className="font-body text-xs text-slate-400">
          Business workspace
        </p>
        <p className="mt-1 truncate font-body text-sm font-medium text-white">
          Ọja IQ
        </p>
      </div>
    </nav>
  );
}

export default function AppLayout({ children }) {
  const [sidebarOpen, setSidebarOpen] = useState(false);

  function closeSidebar() {
    setSidebarOpen(false);
  }

  return (
    <div className="min-h-screen bg-page transition-colors duration-200 dark:bg-slate-950">
      {/* Desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 lg:flex">
        <Sidebar />
      </aside>

      {/* Mobile sidebar */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <button
            type="button"
            aria-label="Close navigation"
            onClick={closeSidebar}
            className="absolute inset-0 bg-black/60"
          />

          <aside className="relative z-10 h-full w-72 max-w-[85vw]">
            <Sidebar onNavigate={closeSidebar} />

            <button
              type="button"
              onClick={closeSidebar}
              aria-label="Close navigation"
              className="absolute right-3 top-4 rounded-lg p-2 text-white hover:bg-white/10"
            >
              <X size={20} />
            </button>
          </aside>
        </div>
      )}

      <div className="lg:pl-64">
        {/* Shared mobile header */}
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-slate-200 bg-white px-4 dark:border-slate-800 dark:bg-slate-900 lg:hidden">
          <div className="flex items-center gap-3">
            <button
              type="button"
              aria-label="Open navigation"
              onClick={() => setSidebarOpen(true)}
              className="rounded-lg p-2 text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              <Menu size={21} />
            </button>

            <div className="flex items-center gap-2">
              <Logo variant="mark" surface="light" size="sm" />
              <span className="font-heading text-base font-semibold text-navy dark:text-white">
                Ọja IQ
              </span>
            </div>
          </div>

          <ThemeToggle />
        </header>
<div className="hidden justify-end px-8 pt-5 lg:flex">
  <ThemeToggle />
</div>

        {/* Page content */}
        <main className="px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          {children}
        </main>
      </div>
    </div>
  );
}
