
import { useCallback, useEffect, useState } from 'react';
import { apiRequest } from '../../lib/api.js';
import Card from '../../components/ui/Card.jsx';
import Badge from '../../components/ui/Badge.jsx';
import Button from '../../components/ui/Button.jsx';

function formatNaira(value) {
  return `₦${Number(value || 0).toLocaleString('en-NG', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function formatDate(value) {
  if (!value) return '—';

  return new Date(value).toLocaleDateString('en-NG', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

const inputClass =
  'w-full rounded-lg border border-silver bg-white px-3 py-2.5 text-sm text-navy placeholder:text-muted/70 focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:placeholder:text-slate-500';

const labelClass =
  'mb-1.5 block text-sm font-medium text-navy dark:text-slate-200';

function PaymentBadge({ status }) {
  const styles = {
    paid: 'success',
    pending: 'warning',
    partial: 'info',
    cancelled: 'danger',
  };

  return (
    <Badge variant={styles[status] || 'default'}>
      {status || 'unknown'}
    </Badge>
  );
}

function SummaryCard({ title, value, description }) {
  return (
    <Card className="p-4 sm:p-5">
      <p className="text-sm text-muted dark:text-slate-400">{title}</p>
      <p className="mt-2 break-words text-xl font-bold text-navy dark:text-slate-100 sm:text-2xl">
        {value}
      </p>
      {description && (
        <p className="mt-1 text-xs text-muted dark:text-slate-500">
          {description}
        </p>
      )}
    </Card>
  );
}

function PurchaseDetails({ purchase, onClose }) {
  if (!purchase) return null;

  const items = purchase.items || purchase.purchase_items || [];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/60 p-4 backdrop-blur-sm">
      <div className="my-auto w-full max-w-2xl rounded-2xl border border-silver bg-white p-5 shadow-xl dark:border-slate-700 dark:bg-slate-900 sm:p-6">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="text-lg font-bold text-navy dark:text-slate-100">
              Purchase details
            </h2>
            <p className="mt-1 text-sm text-muted dark:text-slate-400">
              {purchase.reference || purchase.purchase_number || 'Purchase'}
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="rounded-lg px-3 py-1.5 text-sm text-muted hover:bg-page dark:text-slate-300 dark:hover:bg-slate-800"
          >
            Close
          </button>
        </div>

        <div className="mt-5 grid grid-cols-2 gap-4">
          <div>
            <p className="text-xs text-muted dark:text-slate-400">Supplier</p>
            <p className="mt-1 break-words text-sm font-medium text-navy dark:text-slate-100">
              {purchase.supplier_name || purchase.supplier?.name || '—'}
            </p>
          </div>

          <div>
            <p className="text-xs text-muted dark:text-slate-400">Date</p>
            <p className="mt-1 text-sm font-medium text-navy dark:text-slate-100">
              {formatDate(purchase.purchase_date || purchase.created_at)}
            </p>
          </div>

          <div>
            <p className="text-xs text-muted dark:text-slate-400">Payment status</p>
            <div className="mt-1">
              <PaymentBadge status={purchase.payment_status} />
            </div>
          </div>

          <div>
            <p className="text-xs text-muted dark:text-slate-400">Total amount</p>
            <p className="mt-1 text-sm font-bold text-navy dark:text-slate-100">
              {formatNaira(purchase.total_amount)}
            </p>
          </div>
        </div>

        <div className="mt-6">
          <h3 className="mb-3 text-sm font-semibold text-navy dark:text-slate-100">
            Purchased items
          </h3>

          {items.length === 0 ? (
            <p className="rounded-lg bg-page p-4 text-sm text-muted dark:bg-slate-800 dark:text-slate-400">
              No item details available.
            </p>
          ) : (
            <div className="overflow-x-auto rounded-lg border border-silver dark:border-slate-700">
              <table className="w-full min-w-[420px] text-left text-sm">
                <thead className="bg-page text-xs text-muted dark:bg-slate-800 dark:text-slate-400">
                  <tr>
                    <th className="px-3 py-3">Product</th>
                    <th className="px-3 py-3">Quantity</th>
                    <th className="px-3 py-3">Unit cost</th>
                    <th className="px-3 py-3 text-right">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-silver dark:divide-slate-700">
                  {items.map((item, index) => (
                    <tr key={item.id || index}>
                      <td className="px-3 py-3 text-navy dark:text-slate-200">
                        {item.product_name || item.product?.name || 'Product'}
                      </td>
                      <td className="px-3 py-3 text-navy dark:text-slate-200">
                        {item.quantity}
                      </td>
                      <td className="px-3 py-3 text-navy dark:text-slate-200">
                        {formatNaira(item.unit_cost || item.cost_price)}
                      </td>
                      <td className="px-3 py-3 text-right font-medium text-navy dark:text-slate-100">
                        {formatNaira(item.total_cost || item.subtotal)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {purchase.notes && (
          <div className="mt-5">
            <p className="text-xs text-muted dark:text-slate-400">Notes</p>
            <p className="mt-1 text-sm text-navy dark:text-slate-200">
              {purchase.notes}
            </p>
          </div>
        )}

        <div className="mt-6 flex justify-end">
          <Button variant="secondary" onClick={onClose}>
            Close
          </Button>
        </div>
      </div>
    </div>
  );
}

function NewPurchasePanel({ products, onClose, onCreated }) {
  const [items, setItems] = useState([
    { product_id: '', quantity: '1', unit_cost: '' },
  ]);
  const [supplierName, setSupplierName] = useState('');
  const [notes, setNotes] = useState('');
  const [paymentStatus, setPaymentStatus] = useState('pending');
  const [amountPaid, setAmountPaid] = useState('0');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  function updateItem(index, field, value) {
    setItems((previous) =>
      previous.map((item, itemIndex) =>
        itemIndex === index ? { ...item, [field]: value } : item
      )
    );
  }

  function addItem() {
    setItems((previous) => [
      ...previous,
      { product_id: '', quantity: '1', unit_cost: '' },
    ]);
  }

  function removeItem(index) {
    setItems((previous) => previous.filter((_, i) => i !== index));
  }

  const total = items.reduce(
    (sum, item) =>
      sum + Number(item.quantity || 0) * Number(item.unit_cost || 0),
    0
  );

  async function handleSubmit(event) {
    event.preventDefault();
    setError('');

    const validItems = items.filter(
      (item) =>
        item.product_id &&
        Number(item.quantity) > 0 &&
        Number(item.unit_cost) >= 0 &&
        item.unit_cost !== ''
    );

    if (validItems.length === 0) {
      setError('Add at least one valid purchase item.');
      return;
    }

    if (Number(amountPaid) < 0 || Number(amountPaid) > total) {
      setError('Amount paid must be between zero and the purchase total.');
      return;
    }

    setSaving(true);

    try {
      const payload = {
        supplier_name: supplierName.trim() || null,
        notes: notes.trim() || null,
        payment_status: paymentStatus,
        amount_paid: Number(amountPaid),
        items: validItems.map((item) => ({
          product_id: item.product_id,
          quantity: Number(item.quantity),
          unit_cost: Number(item.unit_cost),
        })),
      };

      await apiRequest('/purchases', {
        method: 'POST',
        headers: {
          'Idempotency-Key': `purchase-${Date.now()}-${Math.random().toString(36).slice(2)}`,
        },
        body: JSON.stringify(payload),
      });

      onCreated();
    } catch (err) {
      setError(err.message || 'Unable to create purchase.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/60 p-4 backdrop-blur-sm">
      <div className="my-auto w-full max-w-2xl rounded-2xl border border-silver bg-white p-5 shadow-xl dark:border-slate-700 dark:bg-slate-900 sm:p-6">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="text-lg font-bold text-navy dark:text-slate-100">
              Record new purchase
            </h2>
            <p className="mt-1 text-sm text-muted dark:text-slate-400">
              Add stock received from a supplier.
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="rounded-lg px-3 py-1.5 text-sm text-muted hover:bg-page dark:text-slate-300 dark:hover:bg-slate-800"
          >
            Close
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-5">
          <div>
            <label className={labelClass}>Supplier name</label>
            <input
              value={supplierName}
              onChange={(event) => setSupplierName(event.target.value)}
              placeholder="Enter supplier name (optional)"
              className={inputClass}
            />
          </div>

          <div>
            <div className="mb-3 flex items-center justify-between gap-3">
              <label className="text-sm font-medium text-navy dark:text-slate-200">
                Purchase items
              </label>
              <button
                type="button"
                onClick={addItem}
                className="text-sm font-medium text-brand hover:underline"
              >
                + Add item
              </button>
            </div>

            <div className="space-y-3">
              {items.map((item, index) => (
                <div
                  key={index}
                  className="grid gap-3 rounded-xl border border-silver bg-page p-3 dark:border-slate-700 dark:bg-slate-800 sm:grid-cols-2"
                >
                  <div className="sm:col-span-2">
                    <label className={labelClass}>Product</label>
                    <select
                      value={item.product_id}
                      onChange={(event) =>
                        updateItem(index, 'product_id', event.target.value)
                      }
                      className={inputClass}
                      required
                    >
                      <option value="">Select product</option>
                      {products.map((product) => (
                        <option key={product.id} value={product.id}>
                          {product.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className={labelClass}>Quantity</label>
                    <input
                      type="number"
                      min="0.001"
                      step="0.001"
                      value={item.quantity}
                      onChange={(event) =>
                        updateItem(index, 'quantity', event.target.value)
                      }
                      className={inputClass}
                      required
                    />
                  </div>

                  <div>
                    <label className={labelClass}>Unit cost (₦)</label>
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      value={item.unit_cost}
                      onChange={(event) =>
                        updateItem(index, 'unit_cost', event.target.value)
                      }
                      className={inputClass}
                      placeholder="0.00"
                      required
                    />
                  </div>

                  <div className="flex items-center justify-between sm:col-span-2">
                    <p className="text-sm text-muted dark:text-slate-400">
                      Line total:{' '}
                      <span className="font-semibold text-navy dark:text-slate-100">
                        {formatNaira(
                          Number(item.quantity || 0) *
                            Number(item.unit_cost || 0)
                        )}
                      </span>
                    </p>

                    {items.length > 1 && (
                      <button
                        type="button"
                        onClick={() => removeItem(index)}
                        className="text-xs font-medium text-danger hover:underline"
                      >
                        Remove
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className={labelClass}>Payment status</label>
              <select
                value={paymentStatus}
                onChange={(event) => setPaymentStatus(event.target.value)}
                className={inputClass}
              >
                <option value="pending">Pending</option>
                <option value="partial">Partial</option>
                <option value="paid">Paid</option>
              </select>
            </div>

            <div>
              <label className={labelClass}>Amount paid (₦)</label>
              <input
                type="number"
                min="0"
                step="0.01"
                value={amountPaid}
                onChange={(event) => setAmountPaid(event.target.value)}
                className={inputClass}
              />
            </div>
          </div>

          <div>
            <label className={labelClass}>Notes</label>
            <textarea
              rows={2}
              value={notes}
              onChange={(event) => setNotes(event.target.value)}
              placeholder="Optional purchase notes..."
              className={inputClass}
            />
          </div>

          <div className="rounded-xl border border-brand/20 bg-brand/5 p-4 dark:border-brand/30 dark:bg-brand/10">
            <p className="text-sm text-muted dark:text-slate-400">
              Purchase total
            </p>
            <p className="mt-1 text-2xl font-bold text-navy dark:text-slate-100">
              {formatNaira(total)}
            </p>
          </div>

          {error && (
            <div className="rounded-lg border border-danger/20 bg-danger/5 p-3 text-sm text-danger">
              {error}
            </div>
          )}

          <div className="flex flex-col-reverse gap-3 border-t border-silver pt-4 dark:border-slate-700 sm:flex-row sm:justify-end">
            <Button
              type="button"
              variant="secondary"
              onClick={onClose}
              disabled={saving}
            >
              Cancel
            </Button>

            <Button type="submit" disabled={saving}>
              {saving ? 'Saving...' : 'Save purchase'}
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
  const [filter, setFilter] = useState('all');
  const [showNewPurchase, setShowNewPurchase] = useState(false);
  const [selectedPurchase, setSelectedPurchase] = useState(null);
  const [successMessage, setSuccessMessage] = useState('');

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');

    try {
      const [purchaseData, productData] = await Promise.all([
        apiRequest('/purchases?limit=100'),
        apiRequest('/products?limit=200'),
      ]);

      setPurchases(
        Array.isArray(purchaseData)
          ? purchaseData
          : purchaseData.purchases || []
      );

      setProducts(
        Array.isArray(productData)
          ? productData
          : productData.products || []
      );
    } catch (err) {
      setError(err.message || 'Unable to load purchases.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  function handleCreated() {
    setShowNewPurchase(false);
    setSuccessMessage('Purchase recorded successfully. Inventory has been updated.');
    loadData();
  }

  const filteredPurchases = purchases.filter((purchase) => {
    const matchesSearch = [
      purchase.reference,
      purchase.purchase_number,
      purchase.supplier_name,
      purchase.supplier?.name,
    ]
      .filter(Boolean)
      .join(' ')
      .toLowerCase()
      .includes(search.toLowerCase());

    const matchesFilter =
      filter === 'all' || purchase.payment_status === filter;

    return matchesSearch && matchesFilter;
  });

  const totalValue = purchases.reduce(
    (sum, purchase) => sum + Number(purchase.total_amount || 0),
    0
  );

  const pendingValue = purchases
    .filter((purchase) => purchase.payment_status === 'pending')
    .reduce((sum, purchase) => sum + Number(purchase.total_amount || 0), 0);

  const currentMonthPurchases = purchases.filter((purchase) => {
    const date = new Date(purchase.purchase_date || purchase.created_at);
    const now = new Date();

    return (
      date.getMonth() === now.getMonth() &&
      date.getFullYear() === now.getFullYear()
    );
  });

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6 lg:px-8">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold text-navy dark:text-slate-100">
            Purchases
          </h1>
          <p className="mt-1 text-sm text-muted dark:text-slate-400">
            Track stock purchases and supplier deliveries.
          </p>
        </div>

        <Button onClick={() => setShowNewPurchase(true)}>
          + Record purchase
        </Button>
      </div>

      {successMessage && (
        <div className="flex flex-col justify-between gap-2 rounded-xl border border-success/20 bg-success/5 p-4 text-sm text-success sm:flex-row sm:items-center">
          <span>{successMessage}</span>
          <button
            type="button"
            onClick={() => setSuccessMessage('')}
            className="self-start font-medium hover:underline sm:self-auto"
          >
            Dismiss
          </button>
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <SummaryCard
          title="Total purchases"
          value={purchases.length}
          description="All recorded purchases"
        />
        <SummaryCard
          title="Total purchase value"
          value={formatNaira(totalValue)}
          description="Combined purchase value"
        />
        <SummaryCard
          title="Pending payments"
          value={formatNaira(pendingValue)}
          description="Outstanding purchase payments"
        />
        <SummaryCard
          title="This month"
          value={currentMonthPurchases.length}
          description="Purchases recorded this month"
        />
      </div>

      <Card className="p-4 sm:p-5">
        <div className="flex flex-col gap-3 sm:flex-row">
          <input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search supplier or reference..."
            className={inputClass}
          />

          <select
            value={filter}
            onChange={(event) => setFilter(event.target.value)}
            className={`${inputClass} sm:max-w-48`}
          >
            <option value="all">All payments</option>
            <option value="paid">Paid</option>
            <option value="partial">Partial</option>
            <option value="pending">Pending</option>
            <option value="cancelled">Cancelled</option>
          </select>
        </div>
      </Card>

      <Card className="overflow-hidden">
        <div className="border-b border-silver p-4 dark:border-slate-700 sm:p-5">
          <h2 className="font-semibold text-navy dark:text-slate-100">
            Purchase history
          </h2>
          <p className="mt-1 text-sm text-muted dark:text-slate-400">
            {filteredPurchases.length} purchase
            {filteredPurchases.length === 1 ? '' : 's'} found
          </p>
        </div>

        {loading ? (
          <div className="p-10 text-center text-sm text-muted dark:text-slate-400">
            Loading purchases...
          </div>
        ) : error ? (
          <div className="p-8 text-center">
            <p className="text-sm text-danger">{error}</p>
            <Button className="mt-4" onClick={loadData}>
              Try again
            </Button>
          </div>
        ) : filteredPurchases.length === 0 ? (
          <div className="p-10 text-center">
            <p className="font-medium text-navy dark:text-slate-100">
              No purchases found
            </p>
            <p className="mt-1 text-sm text-muted dark:text-slate-400">
              Record a purchase to start tracking incoming stock.
            </p>
          </div>
        ) : (
          <>
            <div className="space-y-3 p-4 md:hidden">
              {filteredPurchases.map((purchase) => (
                <button
                  key={purchase.id}
                  type="button"
                  onClick={() => setSelectedPurchase(purchase)}
                  className="w-full rounded-xl border border-silver bg-white p-4 text-left transition hover:border-brand/40 dark:border-slate-700 dark:bg-slate-800"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="break-words font-semibold text-navy dark:text-slate-100">
                        {purchase.reference ||
                          purchase.purchase_number ||
                          'Purchase'}
                      </p>
                      <p className="mt-1 truncate text-sm text-muted dark:text-slate-400">
                        {purchase.supplier_name ||
                          purchase.supplier?.name ||
                          'No supplier'}
                      </p>
                    </div>
                    <PaymentBadge status={purchase.payment_status} />
                  </div>

                  <div className="mt-4 flex items-center justify-between gap-3">
                    <span className="text-xs text-muted dark:text-slate-400">
                      {formatDate(
                        purchase.purchase_date || purchase.created_at
                      )}
                    </span>
                    <span className="font-bold text-navy dark:text-slate-100">
                      {formatNaira(purchase.total_amount)}
                    </span>
                  </div>
                </button>
              ))}
            </div>

            <div className="hidden overflow-x-auto md:block">
              <table className="w-full text-left text-sm">
                <thead className="bg-page text-xs uppercase text-muted dark:bg-slate-800 dark:text-slate-400">
                  <tr>
                    <th className="px-5 py-3 font-medium">Reference</th>
                    <th className="px-5 py-3 font-medium">Supplier</th>
                    <th className="px-5 py-3 font-medium">Date</th>
                    <th className="px-5 py-3 font-medium">Payment</th>
                    <th className="px-5 py-3 text-right font-medium">Total</th>
                  </tr>
                </thead>

                <tbody className="divide-y divide-silver dark:divide-slate-700">
                  {filteredPurchases.map((purchase) => (
                    <tr
                      key={purchase.id}
                      onClick={() => setSelectedPurchase(purchase)}
                      className="cursor-pointer transition hover:bg-page/70 dark:hover:bg-slate-800/70"
                    >
                      <td className="px-5 py-4 font-medium text-navy dark:text-slate-100">
                        {purchase.reference ||
                          purchase.purchase_number ||
                          'Purchase'}
                      </td>
                      <td className="px-5 py-4 text-muted dark:text-slate-300">
                        {purchase.supplier_name ||
                          purchase.supplier?.name ||
                          '—'}
                      </td>
                      <td className="px-5 py-4 text-muted dark:text-slate-300">
                        {formatDate(
                          purchase.purchase_date || purchase.created_at
                        )}
                      </td>
                      <td className="px-5 py-4">
                        <PaymentBadge status={purchase.payment_status} />
                      </td>
                      <td className="px-5 py-4 text-right font-semibold text-navy dark:text-slate-100">
                        {formatNaira(purchase.total_amount)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </Card>

      {showNewPurchase && (
        <NewPurchasePanel
          products={products}
          onClose={() => setShowNewPurchase(false)}
          onCreated={handleCreated}
        />
      )}

      {selectedPurchase && (
        <PurchaseDetails
          purchase={selectedPurchase}
          onClose={() => setSelectedPurchase(null)}
        />
      )}
    </div>
  );
}
