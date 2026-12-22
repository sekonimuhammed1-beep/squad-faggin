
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
  Plus,
  TrendingUp,
  AlertTriangle,
  ArrowUpRight,
} from 'lucide-react';
import Card from '../../components/ui/Card.jsx';
import Badge from '../../components/ui/Badge.jsx';
import Button from '../../components/ui/Button.jsx';
import Logo from '../../components/branding/Logo.jsx';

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

function Sidebar({ onNavigate }) {
  return (
    <nav className="flex h-full flex-col bg-navy text-white">
      <div className="flex h-16 items-center gap-2 border-b border-white/10 px-5">
        <Logo variant="mark" surface="dark" size="sm" />
        <span className="font-heading text-base font-semibold tracking-tight">
          Ọja IQ
        </span>
      </div>

      <ul className="flex-1 space-y-1 px-3 py-4">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          return (
            <li key={item.to}>
              <NavLink
                to={item.to}
                onClick={onNavigate}
                className={({ isActive }) =>
                  [
                    'flex items-center gap-3 rounded-lg px-3 py-2',
                    'font-body text-sm transition-colors',
                    'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand',
                    isActive
                      ? 'bg-brand/20 text-white'
                      : 'text-silver hover:bg-white/5 hover:text-white',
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
        <p className="font-body text-xs text-silver/60">Shop</p>
        <p className="mt-0.5 truncate font-body text-sm text-white">
          {DEMO_BUSINESS.name}
        </p>
      </div>
    </nav>
  );
}

function StatCard({ label, value, icon: Icon, tone = 'default' }) {
  const valueTone = {
    default: 'text-navy',
    success: 'text-success',
    warning: 'text-warning',
    danger: 'text-danger',
    brand: 'text-brand',
  };

  const iconTone = {
    default: 'text-muted',
    success: 'text-success',
    warning: 'text-warning',
    danger: 'text-danger',
    brand: 'text-brand',
  };

  return (
    <Card className="p-5">
      <div className="flex items-start justify-between gap-3">
        <p className="font-body text-xs font-medium uppercase tracking-wide text-muted">
          {label}
        </p>
        {Icon && (
          <Icon size={18} className={iconTone[tone]} aria-hidden="true" />
        )}
      </div>
      <p className={`mt-3 font-heading text-2xl font-bold ${valueTone[tone]}`}>
        {value}
      </p>
    </Card>
  );
}

function SalesTrendChart({ data }) {
  const width = 600;
  const height = 200;
  const padX = 24;
  const padTop = 20;
  const padBottom = 32;

  const maxValue = Math.max(...data.map((d) => d.value));
  const chartW = width - padX * 2;
  const chartH = height - padTop - padBottom;

  const points = data.map((d, i) => ({
    x: padX + (i / (data.length - 1)) * chartW,
    y: padTop + chartH - (d.value / maxValue) * chartH,
  }));

  const linePath = points
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
    .join(' ');

  const baselineY = padTop + chartH;
  const areaPath = `${linePath} L ${points[points.length - 1].x.toFixed(1)} ${baselineY} L ${points[0].x.toFixed(1)} ${baselineY} Z`;

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      role="img"
      aria-label="Sales trend over the last 7 days"
      className="h-auto w-full"
      preserveAspectRatio="xMidYMid meet"
    >
      <defs>
        <linearGradient id="ojaiq-trend-fill" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#3AA0FF" stopOpacity="0.28" />
          <stop offset="100%" stopColor="#3AA0FF" stopOpacity="0" />
        </linearGradient>
      </defs>

      <path d={areaPath} fill="url(#ojaiq-trend-fill)" />
      <path
        d={linePath}
        fill="none"
        stroke="#3AA0FF"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      {points.map((p, i) => (
        <circle
          key={i}
          cx={p.x}
          cy={p.y}
          r="3.5"
          fill="#FFFFFF"
          stroke="#3AA0FF"
          strokeWidth="2"
        />
      ))}

      {data.map((d, i) => (
        <text
          key={i}
          x={points[i].x}
          y={height - 10}
          textAnchor="middle"
          fontSize="12"
          fill="#4A5A7A"
          fontFamily="Inter, system-ui, sans-serif"
        >
          {d.day}
        </text>
      ))}
    </svg>
  );
}

function TransactionRow({ tx }) {
  const isSale = tx.type === 'sale';

  return (
    <li className="flex items-center justify-between gap-3 py-3">
      <div className="min-w-0 flex-1">
        <p className="truncate font-body text-sm text-navy">
          {tx.description}
        </p>
        <p className="mt-0.5 font-body text-xs text-muted">{tx.time}</p>
      </div>

      <div className="text-right">
        <p
          className={`font-heading text-sm font-semibold ${
            isSale ? 'text-success' : 'text-navy'
          }`}
        >
          {isSale ? '+' : ''}
          {formatNaira(tx.amount)}
        </p>
        <p className="mt-0.5 font-body text-xs uppercase tracking-wide text-muted">
          {tx.type}
        </p>
      </div>
    </li>
  );
}

function LowStockRow({ product }) {
  return (
    <li className="flex items-start justify-between gap-3 py-3">
      <div className="min-w-0 flex-1">
        <p className="truncate font-body text-sm text-navy">{product.name}</p>
        <p className="mt-0.5 font-body text-xs text-muted">
          {product.remaining} units remaining · reorder at {product.reorder}
        </p>
      </div>
      <Badge variant="warning" dot>
        Low
      </Badge>
    </li>
  );
}

export default function Dashboard() {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const closeSidebar = () => setSidebarOpen(false);

  return (
    <div className="min-h-screen bg-page">
      <aside className="hidden lg:fixed lg:inset-y-0 lg:left-0 lg:flex lg:w-64">
        <Sidebar />
      </aside>

      {sidebarOpen && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <button
            type="button"
            aria-label="Close sidebar"
            className="absolute inset-0 bg-navy/60"
            onClick={closeSidebar}
          />
          <aside className="relative z-50 h-full w-64">
            <Sidebar onNavigate={closeSidebar} />
            <button
              type="button"
              aria-label="Close sidebar"
              onClick={closeSidebar}
              className="absolute right-3 top-4 rounded-md p-1 text-white/80 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
            >
              <X size={20} aria-hidden="true" />
            </button>
          </aside>
        </div>
      )}

      <div className="lg:pl-64">
        <header className="sticky top-0 z-30 flex h-14 items-center gap-3 border-b border-silver bg-white px-4 lg:hidden">
          <button
            type="button"
            aria-label="Open sidebar"
            onClick={() => setSidebarOpen(true)}
            className="rounded-md p-1.5 text-navy hover:bg-silver/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
          >
            <Menu size={20} aria-hidden="true" />
          </button>

          <div className="flex items-center gap-2">
            <Logo variant="mark" surface="light" size="sm" />
            <span className="font-heading text-base font-semibold text-navy">
              Ọja IQ
            </span>
          </div>
        </header>

        <main className="px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          <div className="mx-auto max-w-6xl space-y-6">
            <header className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h1 className="font-heading text-2xl font-bold text-navy sm:text-3xl">
                  Welcome back, {DEMO_BUSINESS.name}
                </h1>
                <p className="mt-1 font-body text-sm text-muted">
                  Here&rsquo;s what&rsquo;s happening with your shop today.
                </p>
              </div>

              <div className="flex flex-wrap gap-2">
                <Button variant="secondary" size="md">
                  <Plus size={16} aria-hidden="true" />
                  Add product
                </Button>
                <Button variant="primary" size="md">
                  <ShoppingCart size={16} aria-hidden="true" />
                  Record sale
                </Button>
              </div>
            </header>

            <section aria-labelledby="overview-heading">
              <h2 id="overview-heading" className="sr-only">
                Overview
              </h2>

              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <StatCard
                  label="Total Products"
                  value={DEMO_STATS.totalProducts}
                  icon={Package}
                />
                <StatCard
                  label="Today's Sales"
                  value={DEMO_STATS.todaySales}
                  icon={ShoppingCart}
                  tone="brand"
                />
                <StatCard
                  label="Revenue"
                  value={formatNaira(DEMO_STATS.revenue)}
                  icon={TrendingUp}
                  tone="success"
                />
                <StatCard
                  label="Low Stock"
                  value={DEMO_STATS.lowStock}
                  icon={AlertTriangle}
                  tone="warning"
                />
              </div>
            </section>

            <section aria-labelledby="trend-heading">
              <Card className="p-5">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <h2
                      id="trend-heading"
                      className="font-heading text-base font-semibold text-navy"
                    >
                      Sales performance
                    </h2>
                    <p className="mt-0.5 font-body text-xs text-muted">
                      Last 7 days
                    </p>
                  </div>

                  <Badge variant="success" dot>
                    Trending up
                  </Badge>
                </div>

                <div className="mt-4">
                  <SalesTrendChart data={DEMO_SALES_TREND} />
                </div>
              </Card>
            </section>

            <section className="grid gap-6 lg:grid-cols-2">
              <Card className="p-5">
                <div className="flex items-center justify-between gap-3">
                  <h2 className="font-heading text-base font-semibold text-navy">
                    Recent transactions
                  </h2>
                  <ArrowUpRight
                    size={16}
                    className="text-muted"
                    aria-hidden="true"
                  />
                </div>

                <ul className="mt-2 divide-y divide-silver">
                  {DEMO_TRANSACTIONS.map((tx) => (
                    <TransactionRow key={tx.id} tx={tx} />
                  ))}
                </ul>
              </Card>

              <Card className="p-5">
                <div className="flex items-center justify-between gap-3">
                  <h2 className="font-heading text-base font-semibold text-navy">
                    Low-stock alerts
                  </h2>
                  <AlertTriangle
                    size={16}
                    className="text-warning"
                    aria-hidden="true"
                  />
                </div>

                <ul className="mt-2 divide-y divide-silver">
                  {DEMO_LOW_STOCK.map((product) => (
                    <LowStockRow key={product.id} product={product} />
                  ))}
                </ul>
              </Card>
            </section>
          </div>
        </main>
      </div>
    </div>
  );
}
