
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Plus,
  Search,
  ShoppingBag,
  RefreshCw,
  X,
  Package,
  CalendarDays,
  Receipt,
  AlertCircle,
  CheckCircle2,
} from 'lucide-react';

import AppLayout from '../../components/layout/AppLayout.jsx';
import Card from '../../components/ui/Card.jsx';
import Badge from '../../components/ui/Badge.jsx';
import Button from '../../components/ui/Button.jsx';
import { apiRequest } from '../../lib/api.js';

const PAYMENT_METHODS = [
  'cash',
  'transfer',
  'card',
  'credit',
  'split',
  'other',
];

const PAYMENT_STATUSES = [
  'paid',
  'partially_paid',
  'unpaid',
  'refunded',
];

const money = (value) =>
  new Intl.NumberFormat('en-NG', {
    style: 'currency',
    currency: 'NGN',
    maximumFractionDigits: 2,
  }).format(Number(value) || 0);

const dateLabel = (value) => {
  if (!value) return '—';
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? '—'
    : date.toLocaleDateString('en-NG', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      });
};

const getPurchaseTotal = (purchase) => {
  if (purchase.total_amount != null) return Number(purchase.total_amount) || 0;
  if (purchase.total_cost != null) return Number(purchase.total_cost) || 0;

  return (purchase.items || []).reduce(
    (sum, item) =>
      sum +
      Number(item.quantity || 0) * Number(item.unit_cost || 0),
    0
  );
};

const getPaymentVariant = (status) => {
  if (status === 'paid') return 'success';
  if (status === 'partially_paid') return 'warning';
  if (status === 'refunded') return 'danger';
  return 'default';
};

const createIdempotencyKey = () => {
  if (globalThis.crypto?.randomUUID) {
    return globalThis.crypto.randomUUID();
  }

  return `purchase-${Date.now()}-${Math.random().toString(36).slice(2)}`;
};

function StatCard({ label, value, helper, icon: Icon }) {
  return (
    <Card className="p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm text-muted">{label}</p>
          <p className="mt-2 truncate text-2xl font-semibold text-navy dark:text-white">
            {value}
          </p>
          {helper && (
            <p className="mt-1 text-xs text-muted">{helper}</p>
          )}
        </div>
        <div className="rounded-xl bg-brand/10 p-3 text-brand">
          <Icon size={21} />
        </div>
      </div>
    </Card>
  );
}

function PurchaseModal({ purchase, onClose }) {
  if (!purchase) return null;

  const items = purchase.items || [];

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/50 p-3 sm:p-5">
      <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white p-5 shadow-xl dark:bg-slate-900 sm:p-6">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-xs font-medium uppercase tracking-wide text-muted">
              Purchase record
            </p>
            <h2 className="mt-1 text-xl font-semibold text-navy dark:text-white">
              Purchase details
            </h2>
            <p className="mt-1 text-sm text-muted">
              {dateLabel(purchase.purchased_at || purchase.created_at)}
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close details"
            className="rounded-lg p-2 text-muted hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X size={20} />
          </button>
        </div>

        <div className="mt-5 grid grid-cols-2 gap-3">
          <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-800">
            <p className="text-xs text-muted">Supplier</p>
            <p className="mt-1 font-medium text-navy dark:text-white">
              {purchase.supplier_name || 'Not specified'}
            </p>
          </div>
          <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-800">
            <p className="text-xs text-muted">Payment</p>
            <div className="mt-1">
              <Badge variant={getPaymentVariant(purchase.payment_status)}>
                {(purchase.payment_status || 'unpaid').replaceAll('_', ' ')}
              </Badge>
            </div>
          </div>
        </div>

        <div className="mt-6">
          <h3 className="font-semibold text-navy dark:text-white">
            Purchased items
          </h3>

          {items.length === 0 ? (
            <p className="mt-3 rounded-xl bg-slate-50 p-4 text-sm text-muted dark:bg-slate-800">
              No line items were returned for this purchase.
            </p>
          ) : (
            <div className="mt-3 overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-700">
              <table className="w-full min-w-[440px] text-sm">
                <thead className="bg-slate-50 text-left text-xs text-muted dark:bg-slate-800">
                  <tr>
                    <th className="px-4 py-3">Product</th>
                    <th className="px-4 py-3 text-right">Quantity</th>
                    <th className="px-4 py-3 text-right">Unit cost</th>
                    <th className="px-4 py-3 text-right">Subtotal</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {items.map((item, index) => (
                    <tr key={item.id || `${item.product_id}-${index}`}>
                      <td className="px-4 py-3 text-navy dark:text-white">
                        {item.product_name || item.name || 'Product'}
                      </td>
                      <td className="px-4 py-3 text-right text-muted">
                        {Number(item.quantity || 0)}
                      </td>
                      <td className="px-4 py-3 text-right text-muted">
                        {money(item.unit_cost)}
                      </td>
                      <td className="px-4 py-3 text-right font-medium text-navy dark:text-white">
                        {money(Number(item.quantity || 0) * Number(item.unit_cost || 0))}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {purchase.note && (
          <div className="mt-5 rounded-xl bg-slate-50 p-4 dark:bg-slate-800">
            <p className="text-xs text-muted">Note</p>
            <p className="mt-1 text-sm text-navy dark:text-white">
              {purchase.note}
            </p>
          </div>
        )}

        <div className="mt-5 flex items-center justify-between border-t border-slate-200 pt-4 dark:border-slate-700">
          <span className="text-sm text-muted">Purchase total</span>
          <span className="text-xl font-bold text-navy dark:text-white">
            {money(getPurchaseTotal(purchase))}
          </span>
        </div>
      </div>
    </div>
  );
}

function NewPurchaseModal({ products, onClose, onCreated }) {
  const [supplierName, setSupplierName] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('cash');
  const [paymentStatus, setPaymentStatus] = useState('paid');
  const [note, setNote] = useState('');
  const [purchasedAt, setPurchasedAt] = useState(
    new Date().toISOString().slice(0, 10)
  );
  const [items, setItems] = useState([
    { product_id: '', quantity: '1', unit_cost: '' },
  ]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const activeProducts = products.filter(
    (product) => product.is_active !== false
  );

  const total = items.reduce(
    (sum, item) =>
      sum +
      Math.max(0, Number(item.quantity) || 0) *
        Math.max(0, Number(item.unit_cost) || 0),
    0
  );

  function updateItem(index, field, value) {
    setItems((current) =>
      current.map((item, itemIndex) =>
        itemIndex === index ? { ...item, [field]: value } : item
      )
    );
  }

  function addItem() {
    setItems((current) => [
      ...current,
      { product_id: '', quantity: '1', unit_cost: '' },
    ]);
  }

  function removeItem(index) {
    setItems((current) =>
      current.length === 1
        ? current
        : current.filter((_, itemIndex) => itemIndex !== index)
    );
  }

  async function submit(event) {
    event.preventDefault();
    setError('');

    const validItems = items.map((item) => ({
      product_id: item.product_id,
      quantity: Number(item.quantity),
      unit_cost: Number(item.unit_cost),
    }));

    if (validItems.some((item) => !item.product_id)) {
      setError('Select a product for every purchase line.');
      return;
    }

    if (
      validItems.some(
        (item) =>
          !Number.isFinite(item.quantity) ||
          item.quantity <= 0 ||
          !Number.isFinite(item.unit_cost) ||
          item.unit_cost < 0
      )
    ) {
      setError('Enter a valid quantity and a non-negative unit cost for every item.');
      return;
    }

    setSaving(true);

    try {
      const idempotencyKey = createIdempotencyKey();

      await apiRequest('/purchases', {
        method: 'POST',
        headers: { 'Idempotency-Key': idempotencyKey },
        body: JSON.stringify({
          supplier_name: supplierName.trim() || undefined,
          payment_method: paymentMethod,
          payment_status: paymentStatus,
          note: note.trim() || undefined,
          purchased_at: purchasedAt
            ? new Date(`${purchasedAt}T12:00:00`).toISOString()
            : undefined,
          items: validItems,
        }),
      });

      onCreated();
    } catch (err) {
      setError(err.message || 'Unable to record this purchase.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/50 p-3 sm:p-5">
      <div className="max-h-[92vh] w-full max-w-3xl overflow-y-auto rounded-2xl bg-white p-5 shadow-xl dark:bg-slate-900 sm:p-6">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="text-xl font-semibold text-navy dark:text-white">
              Record a purchase
            </h2>
            <p className="mt-1 text-sm text-muted">
              Add purchased stock and its supplier cost.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close form"
            className="rounded-lg p-2 text-muted hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X size={20} />
          </button>
        </div>

        <form onSubmit={submit} className="mt-6 space-y-5">
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block">
              <span className="mb-1.5 block text-sm font-medium text-navy dark:text-slate-200">
                Supplier name
              </span>
              <input
                value={supplierName}
                onChange={(event) => setSupplierName(event.target.value)}
                placeholder="e.g. Ade Stores"
                maxLength={200}
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm text-navy outline-none focus:border-brand focus:ring-2 focus:ring-brand/20 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </label>

            <label className="block">
              <span className="mb-1.5 block text-sm font-medium text-navy dark:text-slate-200">
                Purchase date
              </span>
              <input
                type="date"
                value={purchasedAt}
                onChange={(event) => setPurchasedAt(event.target.value)}
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm text-navy outline-none focus:border-brand focus:ring-2 focus:ring-brand/20 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </label>

            <label className="block">
              <span className="mb-1.5 block text-sm font-medium text-navy dark:text-slate-200">
                Payment method
              </span>
              <select
                value={paymentMethod}
                onChange={(event) => setPaymentMethod(event.target.value)}
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm capitalize text-navy outline-none focus:border-brand dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              >
                {PAYMENT_METHODS.map((method) => (
                  <option key={method} value={method}>
                    {method.replaceAll('_', ' ')}
                  </option>
                ))}
              </select>
            </label>

            <label className="block">
              <span className="mb-1.5 block text-sm font-medium text-navy dark:text-slate-200">
                Payment status
              </span>
              <select
                value={paymentStatus}
                onChange={(event) => setPaymentStatus(event.target.value)}
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm capitalize text-navy outline-none focus:border-brand dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              >
                {PAYMENT_STATUSES.map((status) => (
                  <option key={status} value={status}>
                    {status.replaceAll('_', ' ')}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div>
            <div className="mb-3 flex items-center justify-between gap-3">
              <h3 className="font-semibold text-navy dark:text-white">
                Purchase items
              </h3>
              <Button type="button" size="sm" variant="secondary" onClick={addItem}>
                <Plus size={15} />
                Add item
              </Button>
            </div>

            {activeProducts.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-300 p-5 text-center dark:border-slate-700">
                <Package className="mx-auto text-muted" size={25} />
                <p className="mt-2 text-sm font-medium text-navy dark:text-white">
                  No products available
                </p>
                <p className="mt-1 text-xs text-muted">
                  Create a product before recording a purchase.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {items.map((item, index) => (
                  <div
                    key={index}
                    className="grid grid-cols-1 gap-3 rounded-xl border border-slate-200 p-3 dark:border-slate-700 sm:grid-cols-[minmax(0,1.6fr)_0.7fr_0.9fr_auto]"
                  >
                    <label className="block">
                      <span className="mb-1 block text-xs text-muted">Product</span>
                      <select
                        required
                        value={item.product_id}
                        onChange={(event) =>
                          updateItem(index, 'product_id', event.target.value)
                        }
                        className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm text-navy outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                      >
                        <option value="">Select product</option>
                        {activeProducts.map((product) => (
                          <option key={product.id} value={product.id}>
                            {product.name}
                            {product.sku ? ` (${product.sku})` : ''}
                          </option>
                        ))}
                      </select>
                    </label>

                    <label className="block">
                      <span className="mb-1 block text-xs text-muted">Quantity</span>
                      <input
                        type="number"
                        min="0.001"
                        step="any"
                        required
                        value={item.quantity}
                        onChange={(event) =>
                          updateItem(index, 'quantity', event.target.value)
                        }
                        className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm text-navy outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                      />
                    </label>

                    <label className="block">
                      <span className="mb-1 block text-xs text-muted">Unit cost (₦)</span>
                      <input
                        type="number"
                        min="0"
                        step="any"
                        required
                        value={item.unit_cost}
                        onChange={(event) =>
                          updateItem(index, 'unit_cost', event.target.value)
                        }
                        placeholder="0.00"
                        className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm text-navy outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                      />
                    </label>

                    <div className="flex items-end sm:pb-0.5">
                      <button
                        type="button"
                        onClick={() => removeItem(index)}
                        disabled={items.length === 1}
                        aria-label="Remove item"
                        className="rounded-lg p-2.5 text-muted hover:bg-red-50 hover:text-red-600 disabled:opacity-30 dark:hover:bg-red-950/30"
                      >
                        <X size={18} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <label className="block">
            <span className="mb-1.5 block text-sm font-medium text-navy dark:text-slate-200">
              Note (optional)
            </span>
            <textarea
              rows="2"
              value={note}
              onChange={(event) => setNote(event.target.value)}
              placeholder="Add any useful purchase details..."
              className="w-full resize-y rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm text-navy outline-none focus:border-brand dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </label>

          <div className="flex items-center justify-between rounded-xl bg-slate-50 p-4 dark:bg-slate-800">
            <span className="text-sm font-medium text-muted">Estimated total</span>
            <span className="text-xl font-bold text-navy dark:text-white">
              {money(total)}
            </span>
          </div>

          {error && (
            <div role="alert" className="flex items-start gap-2 rounded-lg bg-red-50 p-3 text-sm text-red-700 dark:bg-red-950/30 dark:text-red-300">
              <AlertCircle size={18} className="mt-0.5 shrink-0" />
              {error}
            </div>
          )}

          <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
            <Button type="button" variant="secondary" onClick={onClose}>
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={saving || activeProducts.length === 0}
            >
              {saving ? 'Recording...' : 'Record purchase'}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default function Purchases() {
  const [purchases, setPurchases] = useState([]);
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [paymentFilter, setPaymentFilter] = useState('all');
  const [showCreate, setShowCreate] = useState(false);
  const [selectedPurchase, setSelectedPurchase] = useState(null);
  const [notice, setNotice] = useState('');

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');

    try {
      const [purchaseData, productData] = await Promise.all([
        apiRequest('/purchases?limit=100'),
        apiRequest('/products?limit=200'),
      ]);

      setPurchases(Array.isArray(purchaseData) ? purchaseData : []);
      setProducts(Array.isArray(productData) ? productData : []);
    } catch (err) {
      setError(err.message || 'Unable to load purchases.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const filteredPurchases = useMemo(() => {
    const query = search.trim().toLowerCase();

    return purchases.filter((purchase) => {
      const matchesSearch =
        !query ||
        String(purchase.supplier_name || '').toLowerCase().includes(query) ||
        String(purchase.id || '').toLowerCase().includes(query) ||
        (purchase.items || []).some((item) =>
          String(item.product_name || item.name || '').toLowerCase().includes(query)
        );

      const matchesPayment =
        paymentFilter === 'all' ||
        purchase.payment_status === paymentFilter;

      return matchesSearch && matchesPayment;
    });
  }, [purchases, search, paymentFilter]);

  const totalSpend = purchases.reduce(
    (sum, purchase) => sum + getPurchaseTotal(purchase),
    0
  );

  const currentMonthSpend = purchases
    .filter((purchase) => {
      const date = new Date(purchase.purchased_at || purchase.created_at);
      const now = new Date();
      return (
        !Number.isNaN(date.getTime()) &&
        date.getMonth() === now.getMonth() &&
        date.getFullYear() === now.getFullYear()
      );
    })
    .reduce((sum, purchase) => sum + getPurchaseTotal(purchase), 0);

  const unpaidCount = purchases.filter((purchase) =>
    ['unpaid', 'partially_paid'].includes(purchase.payment_status)
  ).length;

  async function handleCreated() {
    setShowCreate(false);
    setNotice('Purchase recorded successfully. Inventory has been updated.');
    await loadData();
    window.setTimeout(() => setNotice(''), 4500);
  }

  return (
    <AppLayout>
      <div className="mx-auto max-w-7xl space-y-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <p className="text-sm text-muted">Inventory procurement</p>
            <h1 className="mt-1 text-2xl font-bold text-navy dark:text-white sm:text-3xl">
              Purchases
            </h1>
            <p className="mt-1 text-sm text-muted">
              Track supplier purchases and stock replenishment.
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" onClick={loadData} disabled={loading}>
              <RefreshCw size={16} className={loading ? 'animate-spin' : ''} />
              Refresh
            </Button>
            <Button onClick={() => setShowCreate(true)}>
              <Plus size={17} />
              Record purchase
            </Button>
          </div>
        </div>

        {notice && (
          <div className="flex items-center gap-2 rounded-xl bg-emerald-50 p-3 text-sm text-emerald-700 dark:bg-emerald-950/30 dark:text-emerald-300">
            <CheckCircle2 size={18} />
            {notice}
          </div>
        )}

        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard
            label="Total purchases"
            value={purchases.length}
            helper="Records loaded"
            icon={ShoppingBag}
          />
          <StatCard
            label="Total purchase value"
            value={money(totalSpend)}
            helper="Across loaded records"
            icon={Receipt}
          />
          <StatCard
            label="This month's spend"
            value={money(currentMonthSpend)}
            helper="Based on purchase date"
            icon={CalendarDays}
          />
          <StatCard
            label="Outstanding payments"
            value={unpaidCount}
            helper="Unpaid or partially paid"
            icon={AlertCircle}
          />
        </div>

        <Card className="overflow-hidden">
          <div className="flex flex-col gap-3 border-b border-slate-100 p-4 dark:border-slate-800 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="font-semibold text-navy dark:text-white">
                Purchase history
              </h2>
              <p className="mt-1 text-xs text-muted">
                {filteredPurchases.length} matching records
              </p>
            </div>

            <div className="flex flex-col gap-2 sm:flex-row">
              <div className="relative">
                <Search
                  size={17}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-muted"
                />
                <input
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Search supplier or product..."
                  className="w-full rounded-lg border border-slate-200 bg-white py-2.5 pl-9 pr-3 text-sm text-navy outline-none focus:border-brand sm:w-64 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </div>

              <select
                value={paymentFilter}
                onChange={(event) => setPaymentFilter(event.target.value)}
                className="rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm text-navy outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              >
                <option value="all">All payment statuses</option>
                {PAYMENT_STATUSES.map((status) => (
                  <option key={status} value={status}>
                    {status.replaceAll('_', ' ')}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {loading ? (
            <div className="flex flex-col items-center justify-center py-16 text-muted">
              <RefreshCw size={25} className="animate-spin" />
              <p className="mt-3 text-sm">Loading purchase records...</p>
            </div>
          ) : error ? (
            <div className="p-8 text-center">
              <AlertCircle size={28} className="mx-auto text-red-500" />
              <p className="mt-3 text-sm text-navy dark:text-white">{error}</p>
              <Button className="mt-4" variant="secondary" onClick={loadData}>
                Try again
              </Button>
            </div>
          ) : filteredPurchases.length === 0 ? (
            <div className="px-5 py-16 text-center">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-brand/10 text-brand">
                <ShoppingBag size={25} />
              </div>
              <h3 className="mt-4 font-semibold text-navy dark:text-white">
                {purchases.length ? 'No matching purchases' : 'No purchases yet'}
              </h3>
              <p className="mx-auto mt-1 max-w-sm text-sm text-muted">
                {purchases.length
                  ? 'Try changing your search or payment filter.'
                  : 'Record your first supplier purchase to add stock to your inventory.'}
              </p>
              {purchases.length === 0 && (
                <Button className="mt-5" onClick={() => setShowCreate(true)}>
                  <Plus size={16} />
                  Record first purchase
                </Button>
              )}
            </div>
          ) : (
            <>
              <div className="hidden overflow-x-auto md:block">
                <table className="w-full min-w-[760px] text-sm">
                  <thead className="bg-slate-50 text-left text-xs uppercase tracking-wide text-muted dark:bg-slate-800/70">
                    <tr>
                      <th className="px-5 py-3">Purchase</th>
                      <th className="px-5 py-3">Supplier</th>
                      <th className="px-5 py-3">Items</th>
                      <th className="px-5 py-3">Date</th>
                      <th className="px-5 py-3">Payment</th>
                      <th className="px-5 py-3 text-right">Total</th>
                      <th className="px-5 py-3 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {filteredPurchases.map((purchase) => (
                      <tr key={purchase.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                        <td className="px-5 py-4 font-medium text-navy dark:text-white">
                          #{String(purchase.id || '').slice(0, 8)}
                        </td>
                        <td className="px-5 py-4 text-navy dark:text-white">
                          {purchase.supplier_name || '—'}
                        </td>
                        <td className="px-5 py-4 text-muted">
                          {(purchase.items || []).length} item(s)
                        </td>
                        <td className="px-5 py-4 text-muted">
                          {dateLabel(purchase.purchased_at || purchase.created_at)}
                        </td>
                        <td className="px-5 py-4">
                          <Badge variant={getPaymentVariant(purchase.payment_status)}>
                            {(purchase.payment_status || 'unpaid').replaceAll('_', ' ')}
                          </Badge>
                        </td>
                        <td className="px-5 py-4 text-right font-semibold text-navy dark:text-white">
                          {money(getPurchaseTotal(purchase))}
                        </td>
                        <td className="px-5 py-4 text-right">
                          <Button
                            size="sm"
                            variant="secondary"
                            onClick={() => setSelectedPurchase(purchase)}
                          >
                            View
                          </Button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="space-y-3 p-3 md:hidden">
                {filteredPurchases.map((purchase) => (
                  <button
                    type="button"
                    key={purchase.id}
                    onClick={() => setSelectedPurchase(purchase)}
                    className="w-full rounded-xl border border-slate-200 p-4 text-left transition hover:border-brand/50 dark:border-slate-700"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="truncate font-semibold text-navy dark:text-white">
                          {purchase.supplier_name || 'Supplier not specified'}
                        </p>
                        <p className="mt-1 text-xs text-muted">
                          #{String(purchase.id || '').slice(0, 8)} ·{' '}
                          {dateLabel(purchase.purchased_at || purchase.created_at)}
                        </p>
                      </div>
                      <Badge variant={getPaymentVariant(purchase.payment_status)}>
                        {(purchase.payment_status || 'unpaid').replaceAll('_', ' ')}
                      </Badge>
                    </div>
                    <div className="mt-4 flex items-center justify-between">
                      <span className="text-xs text-muted">
                        {(purchase.items || []).length} item(s)
                      </span>
                      <span className="font-bold text-navy dark:text-white">
                        {money(getPurchaseTotal(purchase))}
                      </span>
                    </div>
                  </button>
                ))}
              </div>
            </>
          )}
        </Card>
      </div>

      {showCreate && (
        <NewPurchaseModal
          products={products}
          onClose={() => setShowCreate(false)}
          onCreated={handleCreated}
        />
      )}

      <PurchaseModal
        purchase={selectedPurchase}
        onClose={() => setSelectedPurchase(null)}
      />
    </AppLayout>
  );
}
