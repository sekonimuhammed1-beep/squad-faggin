
import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import {
  Package,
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
import { apiRequest } from '../../lib/api.js';
import { useTheme } from '../../theme.jsx';

const textPrimary = 'text-navy dark:text-slate-100';
const textMuted = 'text-muted dark:text-slate-400';
const borderStyle = 'border-silver dark:border-slate-700';

const inputStyle =
  'border-silver bg-white text-navy placeholder:text-muted/70 focus:ring-brand dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:placeholder:text-slate-500';

function formatNaira(amount) {
  return `₦${Number(amount || 0).toLocaleString('en-NG')}`;
}

function normalizeProduct(product) {
  const inventory = product.inventory || {};

  return {
    ...product,
    price: Number(product.selling_price || 0),
    stock: Number(inventory.quantity_on_hand ?? 0),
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

function SummaryCard({ title, value, description, icon: Icon, tone }) {
  const tones = {
    blue: 'bg-brand/10 text-brand dark:text-blue-400',
    green: 'bg-success/10 text-success dark:text-green-400',
    amber: 'bg-warning/10 text-warning dark:text-amber-400',
    red: 'bg-danger/10 text-danger dark:text-red-400',
  };

  return (
    <Card className="p-4 transition-colors duration-200 sm:p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className={`font-body text-sm ${textMuted}`}>{title}</p>
          <p className={`mt-2 font-heading text-2xl font-bold ${textPrimary}`}>
            {value}
          </p>
          <p className={`mt-1 font-body text-xs ${textMuted}`}>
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
    <tr className={`border-b ${borderStyle} last:border-0 hover:bg-page/70 dark:hover:bg-slate-800/60`}>
      <td className="px-4 py-4">
        <div className={`font-body text-sm font-semibold ${textPrimary}`}>
          {product.name}
        </div>
        <div className={`mt-1 font-body text-xs ${textMuted}`}>
          SKU: {product.sku}
        </div>
      </td>

      <td className={`px-4 py-4 font-body text-sm ${textMuted}`}>
        {product.category}
      </td>

      <td className={`px-4 py-4 font-body text-sm font-semibold ${textPrimary}`}>
        {formatNaira(product.price)}
      </td>

      <td className={`px-4 py-4 font-body text-sm ${textPrimary}`}>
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
    <Card className="p-4 transition-colors duration-200">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className={`font-body text-sm font-semibold ${textPrimary}`}>
            {product.name}
          </h3>
          <p className={`mt-1 font-body text-xs ${textMuted}`}>
            {product.sku} · {product.category}
          </p>
        </div>

        <StockBadge product={product} />
      </div>

      <div className={`mt-4 grid grid-cols-2 gap-3 border-t pt-3 ${borderStyle}`}>
        <div>
          <p className={`font-body text-xs ${textMuted}`}>Selling price</p>
          <p className={`mt-1 font-heading text-sm font-semibold ${textPrimary}`}>
            {formatNaira(product.price)}
          </p>
        </div>

        <div>
          <p className={`font-body text-xs ${textMuted}`}>Available stock</p>
          <p className={`mt-1 font-heading text-sm font-semibold ${textPrimary}`}>
            {product.stock} {product.unit || 'units'}
          </p>
        </div>
      </div>

      <button
        type="button"
        onClick={() => onEdit(product.id)}
        className={`mt-4 inline-flex w-full items-center justify-center gap-2 rounded-lg border py-2.5 font-body text-sm font-medium text-brand transition-colors hover:bg-brand/5 ${borderStyle}`}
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
  const { dark } = useTheme();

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
      navigate(location.pathname, { replace: true, state: null });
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
        category === 'All categories' || product.category === category;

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

  function editProduct(id) {
    navigate(`/products/${id}/edit`);
  }

  return (
    <div
      className={`min-h-screen transition-colors duration-200 ${
        dark ? 'bg-[#0B1120] text-slate-100' : 'bg-page text-navy'
      }`}
    >
      <main className="px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
        <div className="mx-auto max-w-6xl space-y-6">
          <header className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h1 className={`font-heading text-2xl font-bold sm:text-3xl ${textPrimary}`}>
                Products
              </h1>
              <p className={`mt-1 font-body text-sm ${textMuted}`}>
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

          <Card className="p-4 transition-colors duration-200 sm:p-5">
            <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
              <div className="relative w-full lg:max-w-sm">
                <Search
                  size={18}
                  className={`absolute left-3 top-1/2 -translate-y-1/2 ${textMuted}`}
                  aria-hidden="true"
                />

                <input
                  type="search"
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Search products or SKU..."
                  aria-label="Search products or SKU"
                  className={`h-11 w-full rounded-lg border pl-10 pr-3 font-body text-sm focus:outline-none focus:ring-2 ${inputStyle}`}
                />
              </div>

              <div className="flex flex-col gap-3 sm:flex-row">
                <div className="flex items-center gap-2">
                  <Filter size={16} className={textMuted} />

                  <select
                    value={category}
                    onChange={(event) => setCategory(event.target.value)}
                    aria-label="Filter by category"
                    className={`h-11 min-w-0 flex-1 rounded-lg border px-3 font-body text-sm focus:outline-none focus:ring-2 sm:flex-none ${inputStyle}`}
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
                  className={`h-11 rounded-lg border px-3 font-body text-sm focus:outline-none focus:ring-2 ${inputStyle}`}
                >
                  <option>All</option>
                  <option>In stock</option>
                  <option>Low stock</option>
                  <option>Out of stock</option>
                </select>
              </div>
            </div>

            <div className={`mt-5 flex items-center justify-between border-t pt-4 ${borderStyle}`}>
              <p className={`font-body text-sm ${textMuted}`}>
                Showing{' '}
                <span className={`font-semibold ${textPrimary}`}>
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
              <RefreshCw size={25} className="mx-auto animate-spin text-brand" />
              <p className={`mt-3 font-body text-sm ${textMuted}`}>
                Loading your products...
              </p>
            </Card>
          ) : error ? (
            <Card className="px-5 py-10 text-center">
              <AlertTriangle size={30} className="mx-auto text-danger" />
              <h2 className={`mt-3 font-heading text-base font-semibold ${textPrimary}`}>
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
              <Package size={32} className={`mx-auto ${textMuted}`} />
              <h2 className={`mt-3 font-heading text-base font-semibold ${textPrimary}`}>
                Your catalogue is empty
              </h2>
              <p className={`mt-1 font-body text-sm ${textMuted}`}>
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
              <Package size={32} className={`mx-auto ${textMuted}`} />
              <h2 className={`mt-3 font-heading text-base font-semibold ${textPrimary}`}>
                No matching products
              </h2>
              <p className={`mt-1 font-body text-sm ${textMuted}`}>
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

              <Card className="hidden overflow-hidden transition-colors duration-200 md:block">
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[850px] text-left">
                    <thead className={dark ? 'bg-slate-800/80' : 'bg-page'}>
                      <tr className={`font-body text-xs uppercase tracking-wide ${textMuted}`}>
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
  );
}
