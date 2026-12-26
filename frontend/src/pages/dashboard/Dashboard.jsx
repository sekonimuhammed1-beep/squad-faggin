
import { useState } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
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
  Plus,
  TrendingUp,
  AlertTriangle,
  ArrowUpRight,
  Sun,
  Moon,
  Activity,
  ChevronRight,
} from 'lucide-react';

import Card from '../../components/ui/Card.jsx';
import Badge from '../../components/ui/Badge.jsx';
import Button from '../../components/ui/Button.jsx';
import Logo from '../../components/branding/Logo.jsx';
import { useTheme } from '../../context/ThemeContext.jsx';

const DEMO_BUSINESS = { name: "Ada's Provisions" };

const DEMO_STATS = {
  totalProducts: 128,
  todaySales: 27,
  revenue: 142500,
  lowStock: 5,
};

const DEMO_SALES_TREND = [
  { day: 'Mon', value: 48000 },
  { day: 'Tue', value: 62000 },
  { day: 'Wed', value: 55000 },
  { day: 'Thu', value: 71000 },
  { day: 'Fri', value: 88000 },
  { day: 'Sat', value: 105000 },
  { day: 'Sun', value: 142500 },
];

const DEMO_TRANSACTIONS = [
  { id: 't1', description: 'Indomie carton × 2', amount: 18000, time: '2 min ago', type: 'sale' },
  { id: 't2', description: 'Rice (5kg) × 1', amount: 8500, time: '15 min ago', type: 'sale' },
  { id: 't3', description: 'Cooking oil 1L × 4', amount: 7200, time: '1 hr ago', type: 'sale' },
  { id: 't4', description: 'Restock: Milo 500g × 12', amount: -54000, time: '3 hr ago', type: 'purchase' },
  { id: 't5', description: 'Water sachet × 1 bundle', amount: 1200, time: '5 hr ago', type: 'sale' },
];

const DEMO_LOW_STOCK = [
  { id: 'p1', name: 'Indomie Instant Noodles (70g)', remaining: 12, reorder: 30 },
  { id: 'p2', name: 'Peak Milk Powder (400g)', remaining: 4, reorder: 15 },
  { id: 'p3', name: 'Golden Penny Semovita (2kg)', remaining: 6, reorder: 20 },
  { id: 'p4', name: 'Coca-Cola (50cl) pack', remaining: 8, reorder: 25 },
];

const NAV_ITEMS = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/products', label: 'Products', icon: Package },
  { to: '/inventory', label: 'Inventory', icon: Boxes },
  { to: '/sales', label: 'Sales', icon: ShoppingCart },
  { to: '/purchases', label: 'Purchases', icon: ShoppingBag },
  { to: '/assistant', label: 'Shop Assistant', icon: Bot },
  { to: '/settings', label: 'Settings', icon: Settings },
];

function formatNaira(amount) {
  const abs = Math.abs(amount);
  const sign = amount < 0 ? '-' : '';
  return `${sign}₦${abs.toLocaleString('en-NG')}`;
}

function ThemeButton() {
  const { isDark, toggleTheme } = useTheme();

  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={`Switch to ${isDark ? 'light' : 'dark'} mode`}
      title={`Switch to ${isDark ? 'light' : 'dark'} mode`}
      className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 transition hover:bg-slate-100 focus:outline-none focus:ring-2 focus:ring-brand dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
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
        <p className="font-body text-xs text-slate-400">Current business</p>
        <p className="mt-1 truncate font-body text-sm font-medium text-white">
          {DEMO_BUSINESS.name}
        </p>
      </div>
    </nav>
  );
}

function StatCard({ label, value, icon: Icon, tone, description }) {
  const tones = {
    blue: 'bg-brand/10 text-brand',
    green: 'bg-success/10 text-success',
    amber: 'bg-warning/10 text-warning',
    violet: 'bg-violet/10 text-violet',
  };

  return (
    <Card className="border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="font-body text-sm font-medium text-slate-500 dark:text-slate-400">
            {label}
          </p>
          <p className="mt-3 font-heading text-2xl font-bold text-navy dark:text-white">
            {value}
          </p>
          <p className="mt-1 font-body text-xs text-slate-500 dark:text-slate-400">
            {description}
          </p>
        </div>

        <div className={`rounded-xl p-3 ${tones[tone]}`}>
          <Icon size={20} aria-hidden="true" />
        </div>
      </div>
    </Card>
  );
}

function SalesTrendChart({ data }) {
  const width = 600;
  const height = 210;
  const padX = 24;
  const padTop = 20;
  const padBottom = 34;

  const maxValue = Math.max(...data.map((item) => item.value));
  const chartW = width - padX * 2;
  const chartH = height - padTop - padBottom;

  const points = data.map((item, index) => ({
    x: padX + (index / (data.length - 1)) * chartW,
    y: padTop + chartH - (item.value / maxValue) * chartH,
  }));

  const linePath = points
    .map((point, index) =>
      `${index === 0 ? 'M' : 'L'} ${point.x.toFixed(1)} ${point.y.toFixed(1)}`
    )
    .join(' ');

  const baselineY = padTop + chartH;
  const areaPath = `${linePath} L ${points[points.length - 1].x} ${baselineY} L ${points[0].x} ${baselineY} Z`;

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      role="img"
      aria-label="Illustrative sales trend over seven days"
      className="h-auto w-full"
    >
      <defs>
        <linearGradient id="oja-sales-fill" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#3AA0FF" stopOpacity="0.25" />
          <stop offset="100%" stopColor="#3AA0FF" stopOpacity="0" />
        </linearGradient>
      </defs>

      {[0, 1, 2].map((line) => {
        const y = padTop + (chartH / 2) * line;

        return (
          <line
            key={line}
            x1={padX}
            y1={y}
            x2={width - padX}
            y2={y}
            stroke="currentColor"
            opacity="0.12"
            strokeDasharray="4 5"
          />
        );
      })}

      <path d={areaPath} fill="url(#oja-sales-fill)" />

      <path
        d={linePath}
        fill="none"
        stroke="#3AA0FF"
        strokeWidth="3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      {points.map((point, index) => (
        <circle
          key={index}
          cx={point.x}
          cy={point.y}
          r="4"
          fill="#FFFFFF"
          stroke="#3AA0FF"
          strokeWidth="2.5"
        />
      ))}

      {data.map((item, index) => (
        <text
          key={item.day}
          x={points[index].x}
          y={height - 10}
          textAnchor="middle"
          fontSize="12"
          fill="currentColor"
          opacity="0.65"
          fontFamily="Inter, system-ui, sans-serif"
        >
          {item.day}
        </text>
      ))}
    </svg>
  );
}

function TransactionRow({ transaction }) {
  const isSale = transaction.type === 'sale';

  return (
    <li className="flex items-center justify-between gap-3 py-4">
      <div className="flex min-w-0 items-center gap-3">
        <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
          isSale
            ? 'bg-success/10 text-success'
            : 'bg-violet/10 text-violet'
        }`}>
          {isSale ? (
            <ShoppingCart size={18} />
          ) : (
            <ShoppingBag size={18} />
          )}
        </div>

        <div className="min-w-0">
          <p className="truncate font-body text-sm font-medium text-slate-800 dark:text-slate-100">
            {transaction.description}
          </p>
          <p className="mt-1 font-body text-xs text-slate-500 dark:text-slate-400">
            {transaction.time}
          </p>
        </div>
      </div>

      <div className="shrink-0 text-right">
        <p className={`font-heading text-sm font-semibold ${
          isSale
            ? 'text-success'
            : 'text-slate-800 dark:text-slate-100'
        }`}>
          {isSale ? '+' : ''}{formatNaira(transaction.amount)}
        </p>
        <p className="mt-1 font-body text-xs capitalize text-slate-500 dark:text-slate-400">
          {transaction.type}
        </p>
      </div>
    </li>
  );
}

function LowStockRow({ product }) {
  return (
    <li className="flex items-center justify-between gap-3 py-4">
      <div className="min-w-0">
        <p className="truncate font-body text-sm font-medium text-slate-800 dark:text-slate-100">
          {product.name}
        </p>
        <p className="mt-1 font-body text-xs text-slate-500 dark:text-slate-400">
          {product.remaining} remaining · Reorder at {product.reorder}
        </p>
      </div>

      <Badge variant="warning" dot>
        Low stock
      </Badge>
    </li>
  );
}

export default function Dashboard() {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const navigate = useNavigate();

  const closeSidebar = () => setSidebarOpen(false);

  return (
    <div className="min-h-screen bg-page transition-colors duration-200 dark:bg-slate-950">
      {/* Desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 hidden w-64 lg:flex">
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
        {/* Mobile top navigation */}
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

          <ThemeButton />
        </header>

        <main className="px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          <div className="mx-auto max-w-7xl space-y-7">
            {/* Page heading */}
            <section className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <div className="flex items-center gap-2">
                  <p className="font-body text-xs font-semibold uppercase tracking-wider text-brand">
                    Business overview
                  </p>
                  <Badge variant="warning">Preview data</Badge>
                </div>

                <h1 className="mt-2 font-heading text-2xl font-bold text-navy dark:text-white sm:text-3xl">
                  Welcome back, {DEMO_BUSINESS.name}
                </h1>

                <p className="mt-2 font-body text-sm text-slate-500 dark:text-slate-400">
                  Here's what's happening with your business.
                </p>
              </div>

              <div className="hidden items-center gap-2 lg:flex">
                <ThemeButton />

                <Button
                  variant="secondary"
                  size="md"
                  onClick={() => navigate('/products/new')}
                >
                  <Plus size={16} />
                  Add product
                </Button>

                <Button
                  variant="primary"
                  size="md"
                  onClick={() => navigate('/sales')}
                >
                  <ShoppingCart size={16} />
                  Record sale
                </Button>
              </div>

              <div className="flex gap-2 lg:hidden">
                <Button
                  variant="secondary"
                  size="md"
                  onClick={() => navigate('/products/new')}
                >
                  <Plus size={16} />
                  Add product
                </Button>

                <Button
                  variant="primary"
                  size="md"
                  onClick={() => navigate('/sales')}
                >
                  <ShoppingCart size={16} />
                  Record sale
                </Button>
              </div>
            </section>

            {/* Demo data notice */}
            <div className="flex items-start gap-3 rounded-xl border border-warning/20 bg-warning/5 p-4">
              <Activity size={19} className="mt-0.5 shrink-0 text-warning" />

              <div>
                <p className="font-body text-sm font-semibold text-slate-800 dark:text-slate-100">
                  Dashboard preview
                </p>
                <p className="mt-1 font-body text-xs leading-5 text-slate-600 dark:text-slate-400">
                  These figures are illustrative sample data, not verified business records.
                  Live dashboard analytics will be connected to the backend.
                </p>
              </div>
            </div>

            {/* Summary cards */}
            <section aria-label="Business statistics">
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                <StatCard
                  label="Total products"
                  value={DEMO_STATS.totalProducts}
                  icon={Package}
                  tone="blue"
                  description="Products in catalogue"
                />

                <StatCard
                  label="Today's sales"
                  value={DEMO_STATS.todaySales}
                  icon={ShoppingCart}
                  tone="violet"
                  description="Illustrative transactions"
                />

                <StatCard
                  label="Revenue"
                  value={formatNaira(DEMO_STATS.revenue)}
                  icon={TrendingUp}
                  tone="green"
                  description="Illustrative daily revenue"
                />

                <StatCard
                  label="Low stock"
                  value={DEMO_STATS.lowStock}
                  icon={AlertTriangle}
                  tone="amber"
                  description="Items needing attention"
                />
              </div>
            </section>

            {/* Sales chart */}
            <section>
              <Card className="border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-6">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <h2 className="font-heading text-base font-semibold text-navy dark:text-white">
                      Sales performance
                    </h2>
                    <p className="mt-1 font-body text-xs text-slate-500 dark:text-slate-400">
                      Illustrative activity over the last seven days
                    </p>
                  </div>

                  <Badge variant="success" dot>
                    Sample trend
                  </Badge>
                </div>

                <div className="mt-6 text-slate-400 dark:text-slate-500">
                  <SalesTrendChart data={DEMO_SALES_TREND} />
                </div>
              </Card>
            </section>

            {/* Transactions and stock alerts */}
            <section className="grid gap-6 xl:grid-cols-2">
              <Card className="border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-6">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <h2 className="font-heading text-base font-semibold text-navy dark:text-white">
                      Recent transactions
                    </h2>
                    <p className="mt-1 font-body text-xs text-slate-500 dark:text-slate-400">
                      Sample sales and purchases
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => navigate('/sales')}
                    className="inline-flex items-center gap-1 font-body text-xs font-semibold text-brand hover:underline"
                  >
                    View all
                    <ChevronRight size={15} />
                  </button>
                </div>

                <ul className="mt-3 divide-y divide-slate-100 dark:divide-slate-800">
                  {DEMO_TRANSACTIONS.map((transaction) => (
                    <TransactionRow
                      key={transaction.id}
                      transaction={transaction}
                    />
                  ))}
                </ul>
              </Card>

              <Card className="border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-6">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <h2 className="font-heading text-base font-semibold text-navy dark:text-white">
                      Low-stock alerts
                    </h2>
                    <p className="mt-1 font-body text-xs text-slate-500 dark:text-slate-400">
                      Sample products requiring attention
                    </p>
                  </div>

                  <div className="rounded-xl bg-warning/10 p-2.5 text-warning">
                    <AlertTriangle size={19} />
                  </div>
                </div>

                <ul className="mt-3 divide-y divide-slate-100 dark:divide-slate-800">
                  {DEMO_LOW_STOCK.map((product) => (
                    <LowStockRow key={product.id} product={product} />
                  ))}
                </ul>

                <button
                  type="button"
                  onClick={() => navigate('/inventory')}
                  className="mt-4 inline-flex items-center gap-1 font-body text-sm font-semibold text-brand hover:underline"
                >
                  View inventory
                  <ArrowUpRight size={16} />
                </button>
              </Card>
            </section>

            {/* Quick actions */}
            <section>
              <h2 className="mb-4 font-heading text-base font-semibold text-navy dark:text-white">
                Quick actions
              </h2>

              <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                {[
                  {
                    label: 'Add a product',
                    description: 'Expand your catalogue',
                    icon: Package,
                    action: () => navigate('/products/new'),
                  },
                  {
                    label: 'View inventory',
                    description: 'Check available stock',
                    icon: Boxes,
                    action: () => navigate('/inventory'),
                  },
                  {
                    label: 'Record a sale',
                    description: 'Track a customer purchase',
                    icon: ShoppingCart,
                    action: () => navigate('/sales'),
                  },
                  {
                    label: 'Shop Assistant',
                    description: 'Get business insights',
                    icon: Bot,
                    action: () => navigate('/assistant'),
                  },
                ].map((item) => {
                  const Icon = item.icon;

                  return (
                    <button
                      key={item.label}
                      type="button"
                      onClick={item.action}
                      className="group flex items-center gap-3 rounded-xl border border-slate-200 bg-white p-4 text-left transition hover:border-brand/50 hover:shadow-sm dark:border-slate-800 dark:bg-slate-900 dark:hover:border-brand/50"
                    >
                      <div className="rounded-xl bg-brand/10 p-3 text-brand">
                        <Icon size={20} />
                      </div>

                      <div className="min-w-0 flex-1">
                        <p className="font-body text-sm font-semibold text-slate-800 dark:text-slate-100">
                          {item.label}
                        </p>
                        <p className="mt-1 font-body text-xs text-slate-500 dark:text-slate-400">
                          {item.description}
                        </p>
                      </div>

                      <ChevronRight
                        size={17}
                        className="text-slate-400 transition group-hover:translate-x-1 group-hover:text-brand"
                      />
                    </button>
                  );
                })}
              </div>
            </section>
          </div>
        </main>
      </div>
    </div>
  );
}
