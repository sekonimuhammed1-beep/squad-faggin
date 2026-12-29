
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  ShoppingCart, Plus, Search, RefreshCw, Receipt,
  TrendingUp, X, Eye,
} from 'lucide-react';

import Card from '../../components/ui/Card.jsx';
import Badge from '../../components/ui/Badge.jsx';
import Button from '../../components/ui/Button.jsx';
import { apiRequest } from '../../lib/api.js';

const inputClass =
  'h-11 w-full rounded-lg border border-slate-200 bg-white px-3 font-body text-sm text-navy focus:outline-none focus:ring-2 focus:ring-brand dark:border-slate-700 dark:bg-slate-800 dark:text-white';

const money = (value) =>
  `₦${Number(value || 0).toLocaleString('en-NG', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

function dateLabel(value) {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';

  return date.toLocaleString('en-NG', {
    dateStyle: 'medium',
    timeStyle: 'short',
  });
}

function PaymentBadge({ status }) {
  const variants = {
    paid: 'success',
    partially_paid: 'warning',
    unpaid: 'danger',
    refunded: 'default',
  };

  return (
    <Badge variant={variants[status] || 'default'} dot>
      {String(status || 'unknown').replaceAll('_', ' ')}
    </Badge>
  );
}

function SummaryCard({ title, value, description, icon: Icon }) {
  return (
    <Card className="border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="font-body text-sm text-slate-500 dark:text-slate-400">
            {title}
          </p>
          <p className="mt-2 font-heading text-2xl font-bold text-navy dark:text-white">
            {value}
          </p>
          <p className="mt-1 font-body text-xs text-slate-500 dark:text-slate-400">
            {description}
          </p>
        </div>
        <div className="rounded-xl bg-brand/10 p-3 text-brand">
          <Icon size={21} />
        </div>
      </div>
    </Card>
  );
}

function SaleDetails({ sale, onClose }) {
  const items = sale.items || [];

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center overflow-y-auto bg-black/60 p-4">
      <Card className="my-auto w-full max-w-xl border border-slate-200 bg-white p-5 shadow-xl dark:border-slate-700 dark:bg-slate-900 sm:p-6">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="font-heading text-xl font-bold text-navy dark:text-white">
              Sale details
            </h2>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              {sale.sale_number || sale.id}
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close sale details"
            className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X size={20} />
          </button>
        </div>

        <div className="mt-5 grid grid-cols-2 gap-4 rounded-xl bg-slate-50 p-4 dark:bg-slate-800">
          <div>
            <p className="text-xs text-slate-500 dark:text-slate-400">Customer</p>
            <p className="mt-1 text-sm font-semibold text-navy dark:text-white">
              {sale.customer_name || 'Walk-in customer'}
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-500 dark:text-slate-400">Payment</p>
            <div className="mt-1">
              <PaymentBadge status={sale.payment_status} />
            </div>
          </div>
          <div>
            <p className="text-xs text-slate-500 dark:text-slate-400">Method</p>
            <p className="mt-1 text-sm font-medium capitalize text-navy dark:text-white">
              {sale.payment_method || '—'}
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-500 dark:text-slate-400">Date</p>
            <p className="mt-1 text-sm font-medium text-navy dark:text-white">
              {dateLabel(sale.sold_at)}
            </p>
          </div>
        </div>

        <h3 className="mt-6 font-heading text-sm font-semibold text-navy dark:text-white">
          Items sold
        </h3>

        <div className="mt-3 divide-y divide-slate-100 dark:divide-slate-800">
          {items.map((item) => (
            <div key={item.id} className="flex items-center justify-between gap-3 py-3">
              <div>
                <p className="text-sm font-medium text-navy dark:text-white">
                  {item.product_name || item.name || 'Product'}
                </p>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  {item.quantity} × {money(item.unit_price)}
                </p>
              </div>
              <p className="text-sm font-semibold text-navy dark:text-white">
                {money(item.line_total ?? Number(item.quantity || 0) * Number(item.unit_price || 0))}
              </p>
            </div>
          ))}
          {items.length === 0 && (
            <p className="py-4 text-sm text-slate-500 dark:text-slate-400">
              No item details available.
            </p>
          )}
        </div>

        <div className="mt-4 flex items-center justify-between border-t border-slate-200 pt-4 dark:border-slate-700">
          <span className="font-heading font-semibold text-navy dark:text-white">
            Total
          </span>
          <span className="font-heading text-xl font-bold text-navy dark:text-white">
            {money(sale.total_amount)}
          </span>
        </div>

        {sale.note && (
          <p className="mt-4 rounded-lg bg-slate-50 p-3 text-sm text-slate-600 dark:bg-slate-800 dark:text-slate-300">
            {sale.note}
          </p>
        )}
      </Card>
    </div>
  );
}

function NewSalePanel({ products, onClose, onSuccess }) {
  const [customer, setCustomer] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('cash');
  const [paymentStatus, setPaymentStatus] = useState('paid');
  const [note, setNote] = useState('');
  const [cart, setCart] = useState([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const availableProducts = products.filter(
    (product) => product.is_active !== false
  );

  const total = cart.reduce(
    (sum, item) => sum + item.quantity * item.unit_price,
    0
  );

  function addProduct(productId) {
    const product = availableProducts.find((p) => p.id === productId);
    if (!product) return;

    setCart((previous) => {
      const existing = previous.find((item) => item.product_id === productId);

      if (existing) {
        return previous.map((item) =>
          item.product_id === productId
            ? { ...item, quantity: item.quantity + 1 }
            : item
        );
      }

      return [
        ...previous,
        {
          product_id: product.id,
          name: product.name,
          stock: Number(product.inventory?.quantity_on_hand || 0),
          quantity: 1,
          unit_price: Number(product.selling_price || 0),
        },
      ];
    });
  }

  function updateCartItem(productId, field, value) {
    setCart((previous) =>
      previous.map((item) =>
        item.product_id === productId
          ? { ...item, [field]: value }
          : item
      )
    );
  }

  function removeCartItem(productId) {
    setCart((previous) =>
      previous.filter((item) => item.product_id !== productId)
    );
  }

  async function submitSale(event) {
    event.preventDefault();
    setError('');

    if (cart.length === 0) {
      setError('Add at least one product to this sale.');
      return;
    }

    for (const item of cart) {
      if (!Number.isFinite(item.quantity) || item.quantity <= 0) {
        setError(`Enter a valid quantity for ${item.name}.`);
        return;
      }

      if (!Number.isFinite(item.unit_price) || item.unit_price < 0) {
        setError(`Enter a valid price for ${item.name}.`);
        return;
      }

      if (item.quantity > item.stock) {
        setError(
          `Only ${item.stock} units of ${item.name} are currently available.`
        );
        return;
      }
    }

    const payload = {
      customer_name: customer.trim() || undefined,
      payment_method: paymentMethod,
      payment_status: paymentStatus,
      note: note.trim() || undefined,
      items: cart.map((item) => ({
        product_id: item.product_id,
        quantity: item.quantity,
        unit_price: item.unit_price,
      })),
    };

    setSaving(true);

    try {
      const idempotencyKey = crypto.randomUUID();

      await apiRequest('/sales', {
        method: 'POST',
        headers: {
          'Idempotency-Key': idempotencyKey,
        },
        body: JSON.stringify(payload),
      });

      await onSuccess();
      onClose();
    } catch (err) {
      setError(err.message || 'Unable to record sale.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center overflow-y-auto bg-black/60 p-3 sm:p-4">
      <Card className="my-auto w-full max-w-2xl border border-slate-200 bg-white p-5 shadow-xl dark:border-slate-700 dark:bg-slate-900 sm:p-6">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="font-heading text-xl font-bold text-navy dark:text-white">
              Record a sale
            </h2>
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
              Add products and payment information.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close sale form"
            className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X size={20} />
          </button>
        </div>

        <form onSubmit={submitSale} className="mt-6 space-y-5">
          <div>
            <label className="mb-1.5 block text-sm font-medium text-navy dark:text-slate-200">
              Customer name
            </label>
            <input
              className={inputClass}
              value={customer}
              onChange={(event) => setCustomer(event.target.value)}
              placeholder="Walk-in customer (optional)"
              maxLength={200}
            />
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-medium text-navy dark:text-slate-200">
              Add product
            </label>
            <select
              className={inputClass}
              value=""
              onChange={(event) => addProduct(event.target.value)}
            >
              <option value="">Select a product</option>
              {availableProducts.map((product) => (
                <option key={product.id} value={product.id}>
                  {product.name} · {money(product.selling_price)} · Stock:{' '}
                  {product.inventory?.quantity_on_hand ?? 0}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-3">
            {cart.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-300 px-4 py-8 text-center dark:border-slate-700">
                <ShoppingCart className="mx-auto text-slate-400" size={25} />
                <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
                  No products added yet.
                </p>
              </div>
            ) : (
              cart.map((item) => (
                <div
                  key={item.product_id}
                  className="rounded-xl border border-slate-200 p-3 dark:border-slate-700"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-sm font-semibold text-navy dark:text-white">
                        {item.name}
                      </p>
                      <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                        Available stock: {item.stock}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => removeCartItem(item.product_id)}
                      aria-label={`Remove ${item.name}`}
                      className="rounded-lg p-2 text-danger hover:bg-danger/10"
                    >
                      <X size={17} />
                    </button>
                  </div>

                  <div className="mt-3 grid grid-cols-2 gap-3">
                    <div>
                      <label className="mb-1 block text-xs text-slate-500 dark:text-slate-400">
                        Quantity
                      </label>
                      <input
                        type="number"
                        min="0.001"
                        step="0.001"
                        value={item.quantity}
                        onChange={(event) =>
                          updateCartItem(
                            item.product_id,
                            'quantity',
                            Number(event.target.value)
                          )
                        }
                        className={inputClass}
                      />
                    </div>

                    <div>
                      <label className="mb-1 block text-xs text-slate-500 dark:text-slate-400">
                        Unit price (₦)
                      </label>
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        value={item.unit_price}
                        onChange={(event) =>
                          updateCartItem(
                            item.product_id,
                            'unit_price',
                            Number(event.target.value)
                          )
                        }
                        className={inputClass}
                      />
                    </div>
                  </div>

                  <div className="mt-3 text-right text-sm font-semibold text-navy dark:text-white">
                    Subtotal: {money(item.quantity * item.unit_price)}
                  </div>
                </div>
              ))
            )}
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-sm font-medium text-navy dark:text-slate-200">
                Payment method
              </label>
              <select
                className={inputClass}
                value={paymentMethod}
                onChange={(event) => setPaymentMethod(event.target.value)}
              >
                <option value="cash">Cash</option>
                <option value="transfer">Bank transfer</option>
                <option value="card">Card</option>
                <option value="credit">Credit</option>
                <option value="split">Split payment</option>
                <option value="other">Other</option>
              </select>
            </div>

            <div>
              <label className="mb-1.5 block text-sm font-medium text-navy dark:text-slate-200">
                Payment status
              </label>
              <select
                className={inputClass}
                value={paymentStatus}
                onChange={(event) => setPaymentStatus(event.target.value)}
              >
                <option value="paid">Paid</option>
                <option value="partially_paid">Partially paid</option>
                <option value="unpaid">Unpaid</option>
              </select>
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-medium text-navy dark:text-slate-200">
              Note
            </label>
            <textarea
              className={`${inputClass} h-20 py-3`}
              value={note}
              onChange={(event) => setNote(event.target.value)}
              placeholder="Optional sale note..."
            />
          </div>

          <div className="rounded-xl bg-brand/5 p-4 dark:bg-brand/10">
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium text-navy dark:text-slate-200">
                Sale total
              </span>
              <span className="font-heading text-xl font-bold text-navy dark:text-white">
                {money(total)}
              </span>
            </div>
          </div>

          {error && (
            <div role="alert" className="rounded-lg bg-danger/10 p-3 text-sm text-danger">
              {error}
            </div>
          )}

          <div className="flex flex-col-reverse gap-3 border-t border-slate-100 pt-4 dark:border-slate-800 sm:flex-row sm:justify-end">
            <Button
              type="button"
              variant="secondary"
              onClick={onClose}
              disabled={saving}
              className="dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            >
              Cancel
            </Button>
            <Button type="submit" disabled={saving || cart.length === 0}>
              {saving ? 'Recording sale...' : 'Complete sale'}
            </Button>
          </div>
        </form>
      </Card>
    </div>
  );
}

export default function Sales() {
  const location = useLocation();
  const navigate = useNavigate();

  const [sales, setSales] = useState([]);
  const [products, setProducts] = useState([]);
  const [search, setSearch] = useState('');
  const [paymentFilter, setPaymentFilter] = useState('all');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [refreshing, setRefreshing] = useState(false);
  const [saleOpen, setSaleOpen] = useState(false);
  const [selectedSale, setSelectedSale] = useState(null);
  const [detailsLoading, setDetailsLoading] = useState(false);

  const loadSales = useCallback(async () => {
    setError('');
    try {
      const result = await apiRequest('/sales?limit=100');
      if (!Array.isArray(result)) {
        throw new Error('Unexpected sales response from server.');
      }
      setSales(result);
    } catch (err) {
      setError(err.message || 'Unable to load sales.');
    } finally {
      setLoading(false);
    }
  }, []);

  const loadProducts = useCallback(async () => {
    const result = await apiRequest('/products');
    if (!Array.isArray(result)) {
      throw new Error('Unexpected products response from server.');
    }
    setProducts(result);
  }, []);

  const refreshAll = useCallback(async () => {
    setRefreshing(true);
    await Promise.all([loadSales(), loadProducts()]);
    setRefreshing(false);
  }, [loadSales, loadProducts]);

  useEffect(() => {
    loadSales();
    loadProducts().catch((err) => {
      setError(err.message || 'Unable to load products for sales.');
    });
  }, [loadSales, loadProducts]);

  async function openSale(sale) {
    setSelectedSale(sale);
    setDetailsLoading(true);

    try {
      const result = await apiRequest(`/sales/${sale.id}`);
      setSelectedSale(result);
    } catch {
      // Keep the list response available if detail retrieval fails.
    } finally {
      setDetailsLoading(false);
    }
  }

  useEffect(() => {
    const saleId = location.state?.openSaleId;

    if (!saleId) return;

    navigate('/sales', { replace: true, state: null });
    openSale({ id: saleId });
  }, [location.state, navigate]);

  const todaySales = useMemo(() => {
    const today = new Date().toDateString();
    return sales.filter(
      (sale) => new Date(sale.sold_at).toDateString() === today
    );
  }, [sales]);

  const todayRevenue = todaySales.reduce(
    (sum, sale) => sum + Number(sale.total_amount || 0),
    0
  );

  const filteredSales = useMemo(() => {
    const term = search.toLowerCase();

    return sales.filter((sale) => {
      const matchesSearch =
        String(sale.sale_number || '').toLowerCase().includes(term) ||
        String(sale.customer_name || '').toLowerCase().includes(term) ||
        String(sale.id || '').toLowerCase().includes(term);

      const matchesPayment =
        paymentFilter === 'all' || sale.payment_status === paymentFilter;

      return matchesSearch && matchesPayment;
    });
  }, [sales, search, paymentFilter]);

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6 lg:px-8">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="font-body text-xs font-semibold uppercase tracking-wider text-brand">
            Transactions
          </p>
          <h1 className="mt-2 font-heading text-2xl font-bold text-navy dark:text-white sm:text-3xl">
            Sales
          </h1>
          <p className="mt-2 font-body text-sm text-slate-500 dark:text-slate-400">
            Record sales and review your transaction history.
          </p>
        </div>

        <div className="flex gap-2">
          <Button
            variant="secondary"
            onClick={refreshAll}
            disabled={refreshing}
            className="dark:border-slate-700 dark:bg-slate-800 dark:text-white"
          >
            <RefreshCw size={16} className={refreshing ? 'animate-spin' : ''} />
            Refresh
          </Button>
          <Button onClick={() => setSaleOpen(true)}>
            <Plus size={17} />
            Record sale
          </Button>
        </div>
      </header>

      {error && (
        <div className="flex flex-col gap-3 rounded-xl border border-danger/20 bg-danger/5 p-4 sm:flex-row sm:items-center sm:justify-between">
          <p role="alert" className="text-sm text-danger">{error}</p>
          <Button size="sm" variant="secondary" onClick={refreshAll}>
            Retry
          </Button>
        </div>
      )}

      <section className="grid gap-4 sm:grid-cols-2">
        <SummaryCard
          title="Today's sales"
          value={todaySales.length}
          description="Recorded transactions today"
          icon={Receipt}
        />
        <SummaryCard
          title="Today's revenue"
          value={money(todayRevenue)}
          description="Total value of today's recorded sales"
          icon={TrendingUp}
        />
      </section>

      <Card className="overflow-hidden border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-col gap-4 border-b border-slate-100 p-5 dark:border-slate-800 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="font-heading text-base font-semibold text-navy dark:text-white">
              Transaction history
            </h2>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Your latest recorded sales.
            </p>
          </div>

          <div className="flex flex-col gap-3 sm:flex-row">
            <div className="relative">
              <Search size={17} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search transactions..."
                aria-label="Search sales"
                className={`${inputClass} pl-9 sm:w-56`}
              />
            </div>

            <select
              value={paymentFilter}
              onChange={(event) => setPaymentFilter(event.target.value)}
              aria-label="Filter by payment status"
              className={inputClass}
            >
              <option value="all">All payments</option>
              <option value="paid">Paid</option>
              <option value="partially_paid">Partially paid</option>
              <option value="unpaid">Unpaid</option>
              <option value="refunded">Refunded</option>
            </select>
          </div>
        </div>

        {loading ? (
          <div className="py-14 text-center">
            <RefreshCw size={25} className="mx-auto animate-spin text-brand" />
            <p className="mt-3 text-sm text-slate-500 dark:text-slate-400">
              Loading sales...
            </p>
          </div>
        ) : filteredSales.length === 0 ? (
          <div className="px-5 py-14 text-center">
            <ShoppingCart size={30} className="mx-auto text-slate-400" />
            <h3 className="mt-3 font-heading font-semibold text-navy dark:text-white">
              {sales.length === 0 ? 'No sales recorded yet' : 'No matching sales'}
            </h3>
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
              {sales.length === 0
                ? 'Your completed transactions will appear here.'
                : 'Try changing your search or payment filter.'}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-left">
              <thead className="bg-slate-50 dark:bg-slate-800/70">
                <tr className="font-body text-xs uppercase tracking-wide text-slate-500 dark:text-slate-400">
                  <th className="px-5 py-4 font-semibold">Reference</th>
                  <th className="px-5 py-4 font-semibold">Customer</th>
                  <th className="px-5 py-4 font-semibold">Date</th>
                  <th className="px-5 py-4 font-semibold">Payment</th>
                  <th className="px-5 py-4 font-semibold">Total</th>
                  <th className="px-5 py-4 font-semibold">Details</th>
                </tr>
              </thead>
              <tbody>
                {filteredSales.map((sale) => (
                  <tr
                    key={sale.id}
                    className="border-t border-slate-100 dark:border-slate-800"
                  >
                    <td className="px-5 py-4 text-sm font-semibold text-navy dark:text-white">
                      {sale.sale_number || String(sale.id).slice(0, 8)}
                    </td>
                    <td className="px-5 py-4 text-sm text-slate-600 dark:text-slate-300">
                      {sale.customer_name || 'Walk-in customer'}
                    </td>
                    <td className="px-5 py-4 text-sm text-slate-600 dark:text-slate-300">
                      {dateLabel(sale.sold_at)}
                    </td>
                    <td className="px-5 py-4">
                      <PaymentBadge status={sale.payment_status} />
                    </td>
                    <td className="px-5 py-4 text-sm font-semibold text-navy dark:text-white">
                      {money(sale.total_amount)}
                    </td>
                    <td className="px-5 py-4">
                      <button
                        type="button"
                        onClick={() => openSale(sale)}
                        className="inline-flex items-center gap-1.5 text-sm font-medium text-brand hover:underline"
                      >
                        <Eye size={15} />
                        View
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {selectedSale && (
        <SaleDetails
          sale={selectedSale}
          onClose={() => setSelectedSale(null)}
        />
      )}

      {detailsLoading && (
        <div className="fixed bottom-5 right-5 z-[70] rounded-lg bg-navy px-4 py-3 text-sm text-white shadow-lg">
          Loading sale details...
        </div>
      )}

      {saleOpen && (
        <NewSalePanel
          products={products}
          onClose={() => setSaleOpen(false)}
          onSuccess={refreshAll}
        />
      )}
    </div>
  );
}
