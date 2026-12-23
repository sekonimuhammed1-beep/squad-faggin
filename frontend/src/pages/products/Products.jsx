
import { useEffect, useMemo, useState } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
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
  Search,
  Filter,
  AlertTriangle,
  PackageX,
  Pencil,
  RefreshCw,
} from 'lucide-react';

import Card from '../../components/ui/Card.jsx';
import Badge from '../../components/ui/Badge.jsx';
import Button from '../../components/ui/Button.jsx';
import Logo from '../../components/branding/Logo.jsx';
import { apiRequest } from '../../lib/api.js';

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
  return `₦${Number(amount || 0).toLocaleString('en-NG')}`;
}

// Backend product responses include an inventory object.
function normalizeProduct(product) {
  const inventory = product.inventory || {};

  return {
    ...product,
    price: Number(product.selling_price || 0),
    stock: Number(
      inventory.quantity ??
      inventory.current_quantity ??
      inventory.stock_quantity ??
      0
    ),
    reorderLevel: Number(product.reorder_level || 0),
    sku: product.sku || 'No SKU',
    category: product.category || 'Uncategorized',
  };
}

function getStockStatus(product) {
  if (product.stock <= 0) return 'out';
  if (product.stock <= product.reorderLevel) return 'low';
  return 'healthy';
}

function StockBadge({ product }) {
  const status = getStockStatus(product);

  if (status === 'out') {
    return <Badge variant="danger" dot>Out of stock</Badge>;
  }

  if (status === 'low') {
    return <Badge variant="warning" dot>Low stock</Badge>;
  }

  return <Badge variant="success" dot>In stock</Badge>;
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
          Your business
        </p>
      </div>
    </nav>
  );
}

function SummaryCard({ title, value, description, icon: Icon, tone }) {
  const tones = {
    blue: 'bg-brand/10 text-brand',
    green: 'bg-success/10 text-success',
    amber: 'bg-warning/10 text-warning',
    red: 'bg-danger/10 text-danger',
  };

  return (
    <Card className="p-4 sm:p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="font-body text-sm text-muted">{title}</p>
          <p className="mt-2 font-heading text-2xl font-bold text-navy">
            {value}
          </p>
          <p className="mt-1 font-body text-xs text-muted">
            {description}
          </p>
        </div>

        <div className={`rounded-xl p-2.5 ${tones[tone]}`}>
          <Icon size={20} aria-hidden="true" />
        </div>
      </div>
    </Card>
  );
}

function ProductRow({ product, onEdit }) {
  return (
    <tr className="border-b border-silver last:border-0 hover:bg-page/70">
      <td className="px-4 py-4">
        <div className="font-body text-sm font-semibold text-navy">
          {product.name}
        </div>
        <div className="mt-1 font-body text-xs text-muted">
          SKU: {product.sku}
        </div>
      </td>

      <td className="px-4 py-4 font-body text-sm text-muted">
        {product.category}
      </td>

      <td className="px-4 py-4 font-body text-sm font-semibold text-navy">
        {formatNaira(product.price)}
      </td>

      <td className="px-4 py-4 font-body text-sm text-navy">
        {product.stock} {product.unit || 'units'}
      </td>

      <td className="px-4 py-4">
        <StockBadge product={product} />
      </td>

      <td className="px-4 py-4">
        <button
          type="button"
          onClick={() => onEdit(product.id)}
          className="inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-sm font-medium text-brand hover:bg-brand/10"
          aria-label={`Edit ${product.name}`}
        >
          <Pencil size={14} />
          Edit
        </button>
      </td>
    </tr>
  );
}

function ProductMobileCard({ product, onEdit }) {
  return (
    <Card className="p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="font-body text-sm font-semibold text-navy">
            {product.name}
          </h3>
          <p className="mt-1 font-body text-xs text-muted">
            {product.sku} · {product.category}
          </p>
        </div>

        <StockBadge product={product} />
      </div>

      <div className="mt-4 grid grid-cols-2 gap-3 border-t border-silver pt-3">
        <div>
          <p className="font-body text-xs text-muted">Selling price</p>
          <p className="mt-1 font-heading text-sm font-semibold text-navy">
            {formatNaira(product.price)}
          </p>
        </div>

        <div>
          <p className="font-body text-xs text-muted">Available stock</p>
          <p className="mt-1 font-heading text-sm font-semibold text-navy">
            {product.stock} {product.unit || 'units'}
          </p>
        </div>
      </div>

      <button
        type="button"
        onClick={() => onEdit(product.id)}
        className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-lg border border-silver py-2.5 font-body text-sm font-medium text-brand hover:bg-brand/5"
      >
        <Pencil size={15} />
        Edit product
      </button>
    </Card>
  );
}

export default function Products() {
  const navigate = useNavigate();
  const location = useLocation();

  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [products, setProducts] = useState([]);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('All categories');
  const [stockFilter, setStockFilter] = useState('All');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [successMessage, setSuccessMessage] = useState(
    location.state?.successMessage || ''
  );

  async function loadProducts() {
    setLoading(true);
    setError('');

    try {
      const result = await apiRequest('/products');

      if (!Array.isArray(result)) {
        throw new Error('The server returned an unexpected products response.');
      }

      setProducts(result.map(normalizeProduct));
    } catch (err) {
      setError(err.message || 'Unable to load products.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadProducts();
  }, []);

  useEffect(() => {
    if (!successMessage) return undefined;

    const timeout = setTimeout(() => {
      setSuccessMessage('');
      navigate(location.pathname, {
        replace: true,
        state: null,
      });
    }, 5000);

    return () => clearTimeout(timeout);
  }, [successMessage, navigate, location.pathname]);

  const categories = useMemo(
    () => [
      'All categories',
      ...new Set(products.map((product) => product.category)),
    ],
    [products]
  );

  const filteredProducts = useMemo(() => {
    return products.filter((product) => {
      const searchTerm = search.toLowerCase();

      const matchesSearch =
        product.name.toLowerCase().includes(searchTerm) ||
        product.sku.toLowerCase().includes(searchTerm) ||
        product.category.toLowerCase().includes(searchTerm);

      const matchesCategory =
        category === 'All categories' ||
        product.category === category;

      const status = getStockStatus(product);

      const matchesStock =
        stockFilter === 'All' ||
        (stockFilter === 'In stock' && status === 'healthy') ||
        (stockFilter === 'Low stock' && status === 'low') ||
        (stockFilter === 'Out of stock' && status === 'out');

      return matchesSearch && matchesCategory && matchesStock;
    });
  }, [products, search, category, stockFilter]);

  const lowStockCount = products.filter(
    (product) => getStockStatus(product) === 'low'
  ).length;

  const outOfStockCount = products.filter(
    (product) => getStockStatus(product) === 'out'
  ).length;

  const closeSidebar = () => setSidebarOpen(false);

  function editProduct(id) {
    navigate(`/products/${id}/edit`);
  }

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
              className="absolute right-3 top-4 rounded-md p-1 text-white/80 hover:text-white"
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
            className="rounded-md p-1.5 text-navy hover:bg-silver/40"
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
            <header className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h1 className="font-heading text-2xl font-bold text-navy sm:text-3xl">
                  Products
                </h1>
                <p className="mt-1 font-body text-sm text-muted">
                  Manage and monitor the products in your shop.
                </p>
              </div>

              <Button
                variant="primary"
                size="md"
                onClick={() => navigate('/products/new')}
              >
                <Plus size={17} aria-hidden="true" />
                Add product
              </Button>
            </header>

            {successMessage && (
              <div
                role="status"
                className="rounded-lg border border-success/20 bg-success/5 px-4 py-3 font-body text-sm text-success"
              >
                {successMessage}
              </div>
            )}

            <section
              aria-label="Product summary"
              className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3"
            >
              <SummaryCard
                title="Total products"
                value={products.length}
                description="Products in your catalogue"
                icon={Package}
                tone="blue"
              />

              <SummaryCard
                title="Low stock"
                value={lowStockCount}
                description="Products needing attention"
                icon={AlertTriangle}
                tone="amber"
              />

              <SummaryCard
                title="Out of stock"
                value={outOfStockCount}
                description="Products with zero quantity"
                icon={PackageX}
                tone="red"
              />
            </section>

            <Card className="p-4 sm:p-5">
              <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                <div className="relative w-full lg:max-w-sm">
                  <Search
                    size={18}
                    className="absolute left-3 top-1/2 -translate-y-1/2 text-muted"
                    aria-hidden="true"
                  />

                  <input
                    type="search"
                    value={search}
                    onChange={(event) => setSearch(event.target.value)}
                    placeholder="Search products or SKU..."
                    aria-label="Search products or SKU"
                    className="h-11 w-full rounded-lg border border-silver bg-white pl-10 pr-3 font-body text-sm text-navy placeholder:text-muted/70 focus:outline-none focus:ring-2 focus:ring-brand"
                  />
                </div>

                <div className="flex flex-col gap-3 sm:flex-row">
                  <div className="flex items-center gap-2">
                    <Filter size={16} className="text-muted" />

                    <select
                      value={category}
                      onChange={(event) => setCategory(event.target.value)}
                      aria-label="Filter by category"
                      className="h-11 min-w-0 flex-1 rounded-lg border border-silver bg-white px-3 font-body text-sm text-navy focus:outline-none focus:ring-2 focus:ring-brand sm:flex-none"
                    >
                      {categories.map((item) => (
                        <option key={item} value={item}>
                          {item}
                        </option>
                      ))}
                    </select>
                  </div>

                  <select
                    value={stockFilter}
                    onChange={(event) => setStockFilter(event.target.value)}
                    aria-label="Filter by stock status"
                    className="h-11 rounded-lg border border-silver bg-white px-3 font-body text-sm text-navy focus:outline-none focus:ring-2 focus:ring-brand"
                  >
                    <option>All</option>
                    <option>In stock</option>
                    <option>Low stock</option>
                    <option>Out of stock</option>
                  </select>
                </div>
              </div>

              <div className="mt-5 flex items-center justify-between border-t border-silver pt-4">
                <p className="font-body text-sm text-muted">
                  Showing{' '}
                  <span className="font-semibold text-navy">
                    {filteredProducts.length}
                  </span>{' '}
                  of {products.length} products
                </p>

                <button
                  type="button"
                  onClick={() => {
                    setSearch('');
                    setCategory('All categories');
                    setStockFilter('All');
                  }}
                  className="font-body text-sm font-medium text-brand hover:underline"
                >
                  Clear filters
                </button>
              </div>
            </Card>

            {loading ? (
              <Card className="px-5 py-12 text-center">
                <RefreshCw
                  size={25}
                  className="mx-auto animate-spin text-brand"
                />
                <p className="mt-3 font-body text-sm text-muted">
                  Loading your products...
                </p>
              </Card>
            ) : error ? (
              <Card className="px-5 py-10 text-center">
                <AlertTriangle
                  size={30}
                  className="mx-auto text-danger"
                />
                <h2 className="mt-3 font-heading text-base font-semibold text-navy">
                  Could not load products
                </h2>
                <p role="alert" className="mt-2 font-body text-sm text-danger">
                  {error}
                </p>
                <div className="mt-5">
                  <Button variant="primary" onClick={loadProducts}>
                    <RefreshCw size={16} />
                    Try again
                  </Button>
                </div>
              </Card>
            ) : products.length === 0 ? (
              <Card className="px-5 py-12 text-center">
                <Package size={32} className="mx-auto text-muted" />
                <h2 className="mt-3 font-heading text-base font-semibold text-navy">
                  Your catalogue is empty
                </h2>
                <p className="mt-1 font-body text-sm text-muted">
                  Add your first product to start managing your inventory.
                </p>
                <div className="mt-5">
                  <Button
                    variant="primary"
                    onClick={() => navigate('/products/new')}
                  >
                    <Plus size={16} />
                    Add your first product
                  </Button>
                </div>
              </Card>
            ) : filteredProducts.length === 0 ? (
              <Card className="px-5 py-12 text-center">
                <Package size={32} className="mx-auto text-muted" />
                <h2 className="mt-3 font-heading text-base font-semibold text-navy">
                  No matching products
                </h2>
                <p className="mt-1 font-body text-sm text-muted">
                  Try changing your search or filters.
                </p>
              </Card>
            ) : (
              <section aria-label="Product list">
                <div className="space-y-3 md:hidden">
                  {filteredProducts.map((product) => (
                    <ProductMobileCard
                      key={product.id}
                      product={product}
                      onEdit={editProduct}
                    />
                  ))}
                </div>

                <Card className="hidden overflow-hidden md:block">
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[850px] text-left">
                      <thead className="bg-page">
                        <tr className="font-body text-xs uppercase tracking-wide text-muted">
                          <th className="px-4 py-3 font-semibold">Product</th>
                          <th className="px-4 py-3 font-semibold">Category</th>
                          <th className="px-4 py-3 font-semibold">Price</th>
                          <th className="px-4 py-3 font-semibold">Stock</th>
                          <th className="px-4 py-3 font-semibold">Status</th>
                          <th className="px-4 py-3 font-semibold">Action</th>
                        </tr>
                      </thead>

                      <tbody>
                        {filteredProducts.map((product) => (
                          <ProductRow
                            key={product.id}
                            product={product}
                            onEdit={editProduct}
                          />
                        ))}
                      </tbody>
                    </table>
                  </div>
                </Card>
              </section>
            )}
          </div>
        </main>
      </div>
    </div>
  );
}
