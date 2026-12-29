
import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';

import {
  Package,
  ShoppingCart,
  Plus,
  TrendingUp,
  AlertTriangle,
  ArrowUpRight,
} from 'lucide-react';

import Card from '../../components/ui/Card.jsx';
import Badge from '../../components/ui/Badge.jsx';
import Button from '../../components/ui/Button.jsx';
import { apiRequest } from '../../lib/api.js';

const BUSINESS_TIME_ZONE = 'Africa/Lagos';

function formatNaira(amount) {
  const value = Number(amount) || 0;
  return `₦${Math.abs(value).toLocaleString('en-NG', {
    maximumFractionDigits: 2,
  })}`;
}

function getDateInLagos(date = new Date()) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: BUSINESS_TIME_ZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date);

  const values = Object.fromEntries(
    parts.map((part) => [part.type, part.value])
  );

  return `${values.year}-${values.month}-${values.day}`;
}

function getToday() {
  return getDateInLagos();
}

function getDateDaysAgo(days) {
  const today = getToday();
  const [year, month, day] = today.split('-').map(Number);

  const date = new Date(
    Date.UTC(year, month - 1, day - Number(days))
  );

  return date.toISOString().slice(0, 10);
}

function getRows(response, keys = []) {
  if (Array.isArray(response)) return response;

  for (const key of keys) {
    if (Array.isArray(response?.[key])) return response[key];
  }

  return [];
}

function getRelativeTime(value) {
  if (!value) return 'Recently';

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'Recently';

  const minutes = Math.floor((Date.now() - date.getTime()) / 60000);

  if (minutes < 1) return 'Just now';
  if (minutes < 60) return `${minutes} min ago`;

  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} hr ago`;

  const days = Math.floor(hours / 24);
  if (days === 1) return 'Yesterday';

  return `${days} days ago`;
}

function getSaleDate(sale) {
  // Prefer the timestamp's actual date in the business timezone.
  const value = sale.sold_at || sale.created_at;
  if (!value) return null;

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;

  return getDateInLagos(date);
}

function getTrendData(rows, sales, period) {
  const trendMap = new Map();

  // Prefer the analytics endpoint when it returns usable revenue data.
  rows.forEach((item) => {
    const dateValue = item.sale_date || item.date;
    if (!dateValue) return;

    const date = String(dateValue).slice(0, 10);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return;

    const revenue = Number(
      item.revenue ??
      item.total_revenue ??
      item.total_amount ??
      item.sales ??
      0
    );

    trendMap.set(date, (trendMap.get(date) || 0) + revenue);
  });

  // If analytics has no usable revenue, aggregate actual sales records.
  const analyticsHasRevenue = [...trendMap.values()].some(
    (value) => value > 0
  );

  if (!analyticsHasRevenue) {
    trendMap.clear();

    sales.forEach((sale) => {
      const date = getSaleDate(sale);
      if (!date) return;

      const amount = Number(
        sale.total_amount ?? sale.total ?? sale.amount ?? 0
      );

      trendMap.set(date, (trendMap.get(date) || 0) + amount);
    });
  }

  const days = Number(period);
  const result = [];

  for (let i = days - 1; i >= 0; i--) {
    const date = getDateDaysAgo(i);

    // Use UTC midday to avoid browser timezone shifting the calendar label.
    const parsed = new Date(`${date}T12:00:00Z`);

    result.push({
      date,
      day: days === 7
        ? parsed.toLocaleDateString('en-NG', {
            weekday: 'short',
            timeZone: 'UTC',
          })
        : parsed.toLocaleDateString('en-NG', {
            day: 'numeric',
            month: 'short',
            timeZone: 'UTC',
          }),
      value: trendMap.get(date) || 0,
    });
  }

  return result;
}

function StatCard({ label, value, icon: Icon, tone = 'default', onClick }) {
  const valueTone = {
    default: 'text-navy dark:text-slate-100',
    success: 'text-success dark:text-green-400',
    warning: 'text-warning dark:text-amber-400',
    danger: 'text-danger dark:text-red-400',
    brand: 'text-brand dark:text-blue-400',
  };

  const iconTone = {
    default: 'text-muted dark:text-slate-400',
    success: 'text-success dark:text-green-400',
    warning: 'text-warning dark:text-amber-400',
    danger: 'text-danger dark:text-red-400',
    brand: 'text-brand dark:text-blue-400',
  };

  return (
    <Card className="p-5 transition-colors duration-200">
      <button
        type="button"
        onClick={onClick}
        className="w-full rounded-lg text-left transition-opacity hover:opacity-80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2"
        aria-label={`Open ${label}`}
      >
        <div className="flex items-start justify-between gap-3">
          <p className="font-body text-xs font-medium uppercase tracking-wide text-muted dark:text-slate-400">
            {label}
          </p>

          {Icon && (
            <Icon size={18} className={iconTone[tone]} aria-hidden="true" />
          )}
        </div>

        <p className={`mt-3 font-heading text-2xl font-bold ${valueTone[tone]}`}>
          {value}
        </p>
      </button>
    </Card>
  );
}

function SalesTrendChart({ data, period }) {
  const totalRevenue = data.reduce((sum, item) => sum + item.value, 0);
  const hasSales = data.some((item) => item.value > 0);

  if (!data.length || !hasSales) {
    return (
      <div className="flex h-48 flex-col items-center justify-center text-center">
        <TrendingUp
          size={28}
          className="mb-3 text-muted dark:text-slate-500"
        />
        <p className="text-sm font-medium text-navy dark:text-slate-200">
          No sales recorded in this period
        </p>
        <p className="mt-1 text-xs text-muted dark:text-slate-400">
          Record a sale to start tracking your performance.
        </p>
      </div>
    );
  }

  const width = 600;
  const height = 220;
  const padX = 28;
  const padTop = 24;
  const padBottom = 36;

  const maxValue = Math.max(...data.map((item) => item.value), 1);
  const chartW = width - padX * 2;
  const chartH = height - padTop - padBottom;

  const points = data.map((item, index) => ({
    x: data.length === 1
      ? width / 2
      : padX + (index / (data.length - 1)) * chartW,
    y: padTop + chartH - (item.value / maxValue) * chartH,
  }));

  const linePath = points
    .map((point, index) =>
      `${index === 0 ? 'M' : 'L'} ${point.x.toFixed(1)} ${point.y.toFixed(1)}`
    )
    .join(' ');

  const baselineY = padTop + chartH;

  const areaPath = `${linePath} L ${points[points.length - 1].x} ${baselineY} L ${points[0].x} ${baselineY} Z`;

  const labelInterval = period === '7' ? 1 : period === '30' ? 5 : 15;

  return (
    <div>
      <div className="mb-4">
        <p className="text-xs text-muted dark:text-slate-400">
          Total revenue in selected period
        </p>
        <p className="mt-1 font-heading text-xl font-bold text-navy dark:text-white">
          {formatNaira(totalRevenue)}
        </p>
      </div>

      <svg
        viewBox={`0 0 ${width} ${height}`}
        role="img"
        aria-label={`Sales revenue performance over ${period} days`}
        className="h-auto w-full"
        preserveAspectRatio="xMidYMid meet"
      >
        <defs>
          <linearGradient id="ojaiq-trend-fill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#3AA0FF" stopOpacity="0.28" />
            <stop offset="100%" stopColor="#3AA0FF" stopOpacity="0" />
          </linearGradient>
        </defs>

        {[0, 1, 2, 3].map((line) => {
          const y = padTop + (chartH / 3) * line;

          return (
            <line
              key={line}
              x1={padX}
              y1={y}
              x2={width - padX}
              y2={y}
              stroke="currentColor"
              opacity="0.10"
              strokeDasharray="4 5"
            />
          );
        })}

        <path d={areaPath} fill="url(#ojaiq-trend-fill)" />

        <path
          d={linePath}
          fill="none"
          stroke="#3AA0FF"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        {points.map((point, index) => (
          <circle
            key={data[index].date}
            cx={point.x}
            cy={point.y}
            r="3.5"
            className="fill-white dark:fill-slate-800"
            stroke="#3AA0FF"
            strokeWidth="2"
          >
            <title>
              {data[index].date}: {formatNaira(data[index].value)}
            </title>
          </circle>
        ))}

        {data.map((item, index) => {
          if (
            index % labelInterval !== 0 &&
            index !== data.length - 1
          ) {
            return null;
          }

          return (
            <text
              key={item.date}
              x={points[index].x}
              y={height - 10}
              textAnchor="middle"
              fontSize="11"
              className="fill-muted dark:fill-slate-400"
              fontFamily="Inter, system-ui, sans-serif"
            >
              {item.day}
            </text>
          );
        })}
      </svg>
    </div>
  );
}

function TransactionRow({ tx, onClick }) {
  return (
    <li>
      <button
        type="button"
        onClick={onClick}
        className="flex w-full items-center justify-between gap-3 rounded-lg py-3 text-left transition-colors hover:bg-slate-50 dark:hover:bg-slate-800/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
      >
        <div className="min-w-0 flex-1">
          <p className="truncate font-body text-sm text-navy dark:text-slate-100">
            {tx.description}
          </p>

          <p className="mt-0.5 font-body text-xs text-muted dark:text-slate-400">
            {tx.time}
          </p>
        </div>

        <div className="text-right">
          <p className="font-heading text-sm font-semibold text-success dark:text-green-400">
            +{formatNaira(tx.amount)}
          </p>

          <p className="mt-0.5 font-body text-xs uppercase tracking-wide text-muted dark:text-slate-400">
            Sale
          </p>
        </div>
      </button>
    </li>
  );
}

function LowStockRow({ product, onClick }) {
  const isOutOfStock = Number(product.quantity_on_hand) <= 0;

  return (
    <li>
      <button
        type="button"
        onClick={onClick}
        className="flex w-full items-start justify-between gap-3 rounded-lg py-3 text-left transition-colors hover:bg-slate-50 dark:hover:bg-slate-800/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
      >
        <div className="min-w-0 flex-1">
          <p className="truncate font-body text-sm text-navy dark:text-slate-100">
            {product.product_name || 'Unnamed product'}
          </p>

          <p className="mt-0.5 font-body text-xs text-muted dark:text-slate-400">
            {Number(product.quantity_on_hand) || 0} units remaining
            {' · '}
            reorder at {Number(product.reorder_level) || 0}
          </p>
        </div>

        <Badge variant={isOutOfStock ? 'danger' : 'warning'} dot>
          {isOutOfStock ? 'Out of stock' : 'Low'}
        </Badge>
      </button>
    </li>
  );
}

function getTransactionDescription(sale) {
  const items = sale.items || [];

  if (!items.length) return 'Sales transaction';

  const firstItem = items[0];
  const name = firstItem.product_name || 'Product';
  const quantity = Number(firstItem.quantity) || 0;

  if (items.length === 1) {
    return `${name} × ${quantity}`;
  }

  return `${name} × ${quantity} + ${items.length - 1} more item(s)`;
}

export default function Dashboard() {
  const navigate = useNavigate();

  const [dashboard, setDashboard] = useState({
    user: null,
    business: null,
    overview: null,
    todaySales: [],
    trends: [],
    lowStock: [],
    transactions: [],
  });

  const [trendPeriod, setTrendPeriod] = useState('7');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError('');

    const today = getToday();
    const days = Number(trendPeriod);
    const startDate = getDateDaysAgo(days - 1);

    try {
      const results = await Promise.all([
        apiRequest('/auth/me'),
        apiRequest('/analytics/overview'),
        apiRequest(`/analytics/sales-trends?from=${startDate}&to=${today}`),
        apiRequest('/analytics/stock-alerts'),
        apiRequest(`/sales?from=${today}&to=${today}&limit=200`),
        apiRequest('/sales?limit=5'),
        apiRequest(`/sales?from=${startDate}&to=${today}&limit=500`),
      ]);

      const [
        me,
        overview,
        trendsResponse,
        stockResponse,
        todayResponse,
        recentResponse,
        periodSalesResponse,
      ] = results;

      const todaySales = getRows(todayResponse, ['sales', 'data']);
      const recentSales = getRows(recentResponse, ['sales', 'data']);
      const periodSales = getRows(periodSalesResponse, ['sales', 'data']);
      const stockAlerts = getRows(stockResponse, ['alerts', 'products', 'data']);
      const trendRows = getRows(trendsResponse, ['trends', 'sales', 'data']);

      const trendData = getTrendData(trendRows, periodSales, trendPeriod);

      const transactions = recentSales.map((sale) => ({
        id: sale.id,
        description: getTransactionDescription(sale),
        amount: Number(sale.total_amount ?? sale.total ?? sale.amount ?? 0),
        time: getRelativeTime(sale.sold_at || sale.created_at),
      }));

      setDashboard({
        user: me.user || null,
        business: me.business || null,
        overview: overview || {},
        todaySales,
        trends: trendData,
        lowStock: stockAlerts,
        transactions,
      });
    } catch (err) {
      setError(err.message || 'Unable to load dashboard data.');
    } finally {
      setLoading(false);
    }
  }, [trendPeriod]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const firstName =
    dashboard.user?.full_name?.trim()?.split(/\s+/)[0] ||
    dashboard.business?.name ||
    'there';

  const overview = dashboard.overview || {};

  const totalProducts = Number(
    overview.total_products ?? overview.active_products ?? 0
  );

  const lowStockCount =
    Number(overview.low_stock_count || 0) +
    Number(overview.out_of_stock_count || 0);

  const revenueLast30Days = Number(overview.revenue_last_30d || 0);

  return (
    <div className="min-h-screen bg-page text-navy transition-colors duration-200 dark:bg-[#0B1120] dark:text-slate-100">
      <main className="px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
        <div className="mx-auto max-w-6xl space-y-6">

          <header className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h1 className="font-heading text-2xl font-bold text-navy dark:text-white sm:text-3xl">
                Welcome back, {firstName}
              </h1>

              <p className="mt-1 font-body text-sm text-muted dark:text-slate-400">
                Here's what's happening with your shop today.
              </p>
            </div>

            <div className="flex flex-wrap gap-2">
              <Button
                variant="primary"
                size="md"
                onClick={() => navigate('/products/new')}
              >
                <Plus size={16} aria-hidden="true" />
                Add product
              </Button>

              <Button
                variant="secondary"
                size="md"
                onClick={() => navigate('/sales')}
              >
                <ShoppingCart size={16} aria-hidden="true" />
                Record sale
              </Button>
            </div>
          </header>

          {error && (
            <Card className="border border-red-300 p-4 dark:border-red-900">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <p className="text-sm text-danger dark:text-red-400">
                  {error}
                </p>

                <Button
                  variant="secondary"
                  size="sm"
                  onClick={loadDashboard}
                >
                  Try again
                </Button>
              </div>
            </Card>
          )}

          <div className="flex justify-end">
            <Button
              variant="secondary"
              size="sm"
              onClick={loadDashboard}
              disabled={loading}
            >
              Refresh dashboard
            </Button>
          </div>

          <section aria-labelledby="overview-heading">
            <h2 id="overview-heading" className="sr-only">
              Overview
            </h2>

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <StatCard
                label="Total Products"
                value={loading ? '...' : totalProducts.toLocaleString('en-NG')}
                icon={Package}
                onClick={() => navigate('/products')}
              />

              <StatCard
                label="Today's Sales"
                value={loading ? '...' : dashboard.todaySales.length.toLocaleString('en-NG')}
                icon={ShoppingCart}
                tone="brand"
                onClick={() => navigate('/sales')}
              />

              <StatCard
                label="Revenue (30 Days)"
                value={loading ? '...' : formatNaira(revenueLast30Days)}
                icon={TrendingUp}
                tone="success"
                onClick={() => navigate('/sales')}
              />

              <StatCard
                label="Low Stock"
                value={loading ? '...' : lowStockCount.toLocaleString('en-NG')}
                icon={AlertTriangle}
                tone="warning"
                onClick={() => navigate('/inventory')}
              />
            </div>
          </section>

          <section aria-labelledby="trend-heading">
            <Card className="p-5 transition-colors duration-200">
              <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h2
                    id="trend-heading"
                    className="font-heading text-base font-semibold text-navy dark:text-white"
                  >
                    Sales performance
                  </h2>

                  <p className="mt-0.5 font-body text-xs text-muted dark:text-slate-400">
                    Revenue generated over time
                  </p>
                </div>

                <div className="flex flex-wrap gap-2" aria-label="Sales period">
                  {[
                    { label: '7 Days', value: '7' },
                    { label: '30 Days', value: '30' },
                    { label: '90 Days', value: '90' },
                  ].map((option) => (
                    <button
                      key={option.value}
                      type="button"
                      onClick={() => setTrendPeriod(option.value)}
                      aria-pressed={trendPeriod === option.value}
                      className={`rounded-lg px-3 py-2 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand ${
                        trendPeriod === option.value
                          ? 'bg-brand text-white'
                          : 'bg-slate-100 text-muted hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700'
                      }`}
                    >
                      {option.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="mt-5">
                {loading ? (
                  <div className="flex h-48 items-center justify-center text-sm text-muted dark:text-slate-400">
                    Loading sales performance...
                  </div>
                ) : (
                  <SalesTrendChart
                    data={dashboard.trends}
                    period={trendPeriod}
                  />
                )}
              </div>
            </Card>
          </section>

          <section className="grid gap-6 lg:grid-cols-2">
            <Card className="p-5 transition-colors duration-200">
              <div className="flex items-center justify-between gap-3">
                <h2 className="font-heading text-base font-semibold text-navy dark:text-white">
                  Recent transactions
                </h2>

                <ArrowUpRight
                  size={16}
                  className="text-muted dark:text-slate-400"
                  aria-hidden="true"
                />
              </div>

              {loading ? (
                <p className="py-8 text-center text-sm text-muted dark:text-slate-400">
                  Loading transactions...
                </p>
              ) : dashboard.transactions.length ? (
                <ul className="mt-2 divide-y divide-silver dark:divide-slate-700">
                  {dashboard.transactions.map((tx) => (
                    <TransactionRow
                      key={tx.id}
                      tx={tx}
                      onClick={() =>
                        navigate('/sales', {
                          state: { openSaleId: tx.id },
                        })
                      }
                    />
                  ))}
                </ul>
              ) : (
                <p className="py-8 text-center text-sm text-muted dark:text-slate-400">
                  No transactions yet.
                </p>
              )}
            </Card>

            <Card className="p-5 transition-colors duration-200">
              <div className="flex items-center justify-between gap-3">
                <h2 className="font-heading text-base font-semibold text-navy dark:text-white">
                  Low-stock alerts
                </h2>

                <AlertTriangle
                  size={16}
                  className="text-warning dark:text-amber-400"
                  aria-hidden="true"
                />
              </div>

              {loading ? (
                <p className="py-8 text-center text-sm text-muted dark:text-slate-400">
                  Loading stock alerts...
                </p>
              ) : dashboard.lowStock.length ? (
                <ul className="mt-2 divide-y divide-silver dark:divide-slate-700">
                  {dashboard.lowStock.slice(0, 6).map((product) => (
                    <LowStockRow
                      key={product.product_id}
                      product={product}
                      onClick={() =>
                        navigate('/inventory', {
                          state: { openProductId: product.product_id },
                        })
                      }
                    />
                  ))}
                </ul>
              ) : (
                <p className="py-8 text-center text-sm text-muted dark:text-slate-400">
                  No low-stock products. Your inventory looks good.
                </p>
              )}
            </Card>
          </section>

        </div>
      </main>
    </div>
  );
}
