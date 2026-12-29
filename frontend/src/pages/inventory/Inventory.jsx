
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  Boxes,
  Search,
  RefreshCw,
  AlertTriangle,
  PackageX,
  TrendingUp,
  ArrowDown,
  ArrowUp,
  History,
  X,
  ClipboardList,
} from 'lucide-react';

import Card from '../../components/ui/Card.jsx';
import Badge from '../../components/ui/Badge.jsx';
import Button from '../../components/ui/Button.jsx';
import { apiRequest } from '../../lib/api.js';

const inputClass =
  'h-11 w-full rounded-lg border border-slate-200 bg-white px-3 font-body text-sm text-navy placeholder:text-slate-400 outline-none transition focus:border-brand focus:ring-2 focus:ring-brand/20 dark:border-slate-700 dark:bg-slate-800 dark:text-white dark:placeholder:text-slate-400';

function money(value) {
  return `₦${Number(value || 0).toLocaleString('en-NG', {
    maximumFractionDigits: 2,
  })}`;
}

function quantity(value) {
  return Number(value || 0).toLocaleString('en-NG', {
    maximumFractionDigits: 3,
  });
}

function getStatus(item) {
  const stock = Number(item.quantity_on_hand || 0);
  const reorder = Number(item.product?.reorder_level || 0);

  if (stock <= 0) return 'out';
  if (stock <= reorder) return 'low';
  return 'healthy';
}

function StockStatus({ item }) {
  const status = getStatus(item);

  if (status === 'out') {
    return <Badge variant="danger" dot>Out of stock</Badge>;
  }

  if (status === 'low') {
    return <Badge variant="warning" dot>Low stock</Badge>;
  }

  return <Badge variant="success" dot>Healthy</Badge>;
}

function SummaryCard({ title, value, description, icon: Icon, tone }) {
  const tones = {
    blue: 'bg-brand/10 text-brand dark:bg-brand/20',
    amber: 'bg-warning/10 text-warning dark:bg-warning/15',
    red: 'bg-danger/10 text-danger dark:bg-danger/15',
    green: 'bg-success/10 text-success dark:bg-success/15',
  };

  return (
    <Card className="border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="font-body text-sm text-slate-500 dark:text-slate-400">
            {title}
          </p>
          <p className="mt-2 break-words font-heading text-2xl font-bold text-navy dark:text-white">
            {value}
          </p>
          <p className="mt-1 font-body text-xs text-slate-500 dark:text-slate-400">
            {description}
          </p>
        </div>

        <div className={`shrink-0 rounded-xl p-3 ${tones[tone]}`}>
          <Icon size={21} />
        </div>
      </div>
    </Card>
  );
}

function AdjustmentPanel({ items, onClose, onSuccess }) {
  const [productId, setProductId] = useState('');
  const [adjustmentType, setAdjustmentType] = useState('increase');
  const [mode, setMode] = useState('change');
  const [amount, setAmount] = useState('');
  const [reason, setReason] = useState('');
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const selectedItem = items.find(
    (item) => item.product_id === productId
  );

  const currentStock = Number(selectedItem?.quantity_on_hand || 0);

  async function submitAdjustment(event) {
    event.preventDefault();
    setError('');

    if (!productId) {
      setError('Select a product first.');
      return;
    }

    if (!reason.trim()) {
      setError('A reason is required.');
      return;
    }

    const value = Number(amount);

    if (!amount || !Number.isFinite(value) || value <= 0) {
      setError('Enter a quantity greater than zero.');
      return;
    }

    let payload;

    if (mode === 'new') {
      payload = {
        product_id: productId,
        new_quantity: value,
        adjustment_type: 'stocktake',
        reason: reason.trim(),
        note: note.trim() || undefined,
      };
    } else {
      const signedChange =
        adjustmentType === 'decrease' ? -value : value;

      if (currentStock + signedChange < 0) {
        setError('This adjustment cannot make stock negative.');
        return;
      }

      payload = {
        product_id: productId,
        quantity_change: signedChange,
        adjustment_type: adjustmentType,
        reason: reason.trim(),
        note: note.trim() || undefined,
      };
    }

    setSaving(true);

    try {
      await apiRequest('/inventory/adjustments', {
        method: 'POST',
        body: JSON.stringify(payload),
      });

      await onSuccess();
      onClose();
    } catch (err) {
      setError(err.message || 'Unable to record adjustment.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center overflow-y-auto bg-black/60 p-4 backdrop-blur-sm">
      <Card className="my-auto w-full max-w-lg border border-slate-200 bg-white p-5 shadow-xl dark:border-slate-700 dark:bg-slate-900 sm:p-6">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="font-heading text-xl font-bold text-navy dark:text-white">
              Adjust stock
            </h2>
            <p className="mt-1 font-body text-sm text-slate-500 dark:text-slate-400">
              Record a stock change for a product.
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close adjustment form"
            className="rounded-lg p-2 text-slate-500 transition hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
          >
            <X size={20} />
          </button>
        </div>

        <form onSubmit={submitAdjustment} className="mt-6 space-y-4">
          <div>
            <label className="mb-1.5 block font-body text-sm font-medium text-navy dark:text-slate-200">
              Product *
            </label>

            <select
              className={inputClass}
              value={productId}
              onChange={(event) => setProductId(event.target.value)}
              required
            >
              <option value="">Choose a product</option>
              {items.map((item) => (
                <option key={item.product_id} value={item.product_id}>
                  {item.product?.name || 'Unnamed product'}
                </option>
              ))}
            </select>
          </div>

          {selectedItem && (
            <div className="rounded-lg bg-slate-50 p-3 dark:bg-slate-800">
              <p className="font-body text-xs text-slate-500 dark:text-slate-400">
                Current available stock
              </p>
              <p className="mt-1 font-heading text-lg font-bold text-navy dark:text-white">
                {quantity(currentStock)} {selectedItem.product?.unit || 'units'}
              </p>
            </div>
          )}

          <div>
            <label className="mb-1.5 block font-body text-sm font-medium text-navy dark:text-slate-200">
              Adjustment method
            </label>

            <select
              className={inputClass}
              value={mode}
              onChange={(event) => {
                setMode(event.target.value);
                setAmount('');
              }}
            >
              <option value="change">Increase or decrease by quantity</option>
              <option value="new">Set an exact counted quantity</option>
            </select>
          </div>

          {mode === 'change' && (
            <div>
              <label className="mb-1.5 block font-body text-sm font-medium text-navy dark:text-slate-200">
                Adjustment direction
              </label>

              <select
                className={inputClass}
                value={adjustmentType}
                onChange={(event) => setAdjustmentType(event.target.value)}
              >
                <option value="increase">Increase stock</option>
                <option value="decrease">Decrease stock</option>
              </select>
            </div>
          )}

          <div>
            <label className="mb-1.5 block font-body text-sm font-medium text-navy dark:text-slate-200">
              {mode === 'new' ? 'New total quantity *' : 'Quantity to adjust *'}
            </label>

            <input
              type="number"
              min="0.001"
              step="0.001"
              className={inputClass}
              value={amount}
              onChange={(event) => setAmount(event.target.value)}
              placeholder="Enter quantity"
              required
            />
          </div>

          <div>
            <label className="mb-1.5 block font-body text-sm font-medium text-navy dark:text-slate-200">
              Reason *
            </label>

            <input
              className={inputClass}
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              maxLength={500}
              placeholder="e.g. Physical stock count"
              required
            />
          </div>

          <div>
            <label className="mb-1.5 block font-body text-sm font-medium text-navy dark:text-slate-200">
              Additional note
            </label>

            <textarea
              className={`${inputClass} h-20 py-3`}
              value={note}
              onChange={(event) => setNote(event.target.value)}
              placeholder="Optional details..."
            />
          </div>

          {error && (
            <p role="alert" className="rounded-lg bg-danger/10 p-3 text-sm text-danger">
              {error}
            </p>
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

            <Button type="submit" disabled={saving}>
              {saving ? 'Recording...' : 'Save adjustment'}
            </Button>
          </div>
        </form>
      </Card>
    </div>
  );
}

export default function Inventory() {
  const location = useLocation();
  const navigate = useNavigate();

  const [items, setItems] = useState([]);
  const [movements, setMovements] = useState([]);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('all');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [movementError, setMovementError] = useState('');
  const [adjustmentOpen, setAdjustmentOpen] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const loadInventory = useCallback(async () => {
    setError('');

    try {
      const result = await apiRequest('/inventory?limit=100');

      if (!Array.isArray(result)) {
        throw new Error('Unexpected inventory response from server.');
      }

      setItems(result);
    } catch (err) {
      setError(err.message || 'Unable to load inventory.');
    } finally {
      setLoading(false);
    }
  }, []);

  const loadMovements = useCallback(async () => {
    setMovementError('');

    try {
      const result = await apiRequest('/inventory/movements?limit=10');

      if (!Array.isArray(result)) {
        throw new Error('Unexpected movement history response.');
      }

      setMovements(result);
    } catch (err) {
      setMovementError(err.message || 'Unable to load stock history.');
    }
  }, []);

  const refreshAll = useCallback(async () => {
    setRefreshing(true);
    await Promise.all([loadInventory(), loadMovements()]);
    setRefreshing(false);
  }, [loadInventory, loadMovements]);

  useEffect(() => {
    loadInventory();
    loadMovements();
  }, [loadInventory, loadMovements]);

  useEffect(() => {
    const productId = location.state?.openProductId;

    if (!productId || items.length === 0) return;

    const target = items.find(
      (item) => item.product_id === productId
    );

    if (target) {
      setSearch(target.product?.name || '');
      setFilter('all');
    }

    navigate('/inventory', { replace: true, state: null });
  }, [location.state, items, navigate]);

  const lowStock = items.filter((item) => getStatus(item) === 'low');
  const outOfStock = items.filter((item) => getStatus(item) === 'out');

  const totalUnits = items.reduce(
    (sum, item) => sum + Number(item.quantity_on_hand || 0),
    0
  );

  const stockValue = items.reduce(
    (sum, item) =>
      sum +
      Number(item.quantity_on_hand || 0) *
      Number(item.average_cost || 0),
    0
  );

  const filteredItems = useMemo(() => {
    const term = search.toLowerCase();

    return items.filter((item) => {
      const name = String(item.product?.name || '').toLowerCase();
      const sku = String(item.product?.sku || '').toLowerCase();
      const status = getStatus(item);

      const matchesSearch =
        name.includes(term) || sku.includes(term);

      const matchesFilter =
        filter === 'all' ||
        (filter === 'healthy' && status === 'healthy') ||
        (filter === 'low' && status === 'low') ||
        (filter === 'out' && status === 'out');

      return matchesSearch && matchesFilter;
    });
  }, [items, search, filter]);

  function formatDate(value) {
    if (!value) return '—';

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) return '—';

    return date.toLocaleString('en-NG', {
      dateStyle: 'medium',
      timeStyle: 'short',
    });
  }

  return (
    <>
      <div className="mx-auto w-full max-w-7xl space-y-6 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
        <header className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="font-body text-xs font-semibold uppercase tracking-wider text-brand">
              Stock management
            </p>
            <h1 className="mt-2 font-heading text-2xl font-bold text-navy dark:text-white sm:text-3xl">
              Inventory
            </h1>
            <p className="mt-2 font-body text-sm text-slate-500 dark:text-slate-400">
              Monitor stock levels and track inventory changes.
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <Button
              variant="secondary"
              onClick={refreshAll}
              disabled={refreshing}
              className="dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            >
              <RefreshCw
                size={16}
                className={refreshing ? 'animate-spin' : ''}
              />
              Refresh
            </Button>

            <Button onClick={() => setAdjustmentOpen(true)}>
              <TrendingUp size={17} />
              Adjust stock
            </Button>
          </div>
        </header>

        {error && (
          <div className="flex flex-col gap-3 rounded-xl border border-danger/20 bg-danger/5 p-4 sm:flex-row sm:items-center sm:justify-between">
            <p role="alert" className="text-sm text-danger">{error}</p>
            <Button size="sm" variant="secondary" onClick={loadInventory}>
              Retry
            </Button>
          </div>
        )}

        <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <SummaryCard
            title="Tracked products"
            value={items.length}
            description="Products with inventory records"
            icon={Boxes}
            tone="blue"
          />

          <SummaryCard
            title="Total units"
            value={quantity(totalUnits)}
            description="Current quantity on hand"
            icon={ClipboardList}
            tone="green"
          />

          <SummaryCard
            title="Low stock"
            value={lowStock.length}
            description="At or below reorder level"
            icon={AlertTriangle}
            tone="amber"
          />

          <SummaryCard
            title="Out of stock"
            value={outOfStock.length}
            description="Products with zero quantity"
            icon={PackageX}
            tone="red"
          />
        </section>

        <Card className="border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="font-heading text-base font-semibold text-navy dark:text-white">
                Estimated stock value
              </h2>
              <p className="mt-1 font-body text-xs text-slate-500 dark:text-slate-400">
                Based on quantity on hand × backend average cost.
              </p>
            </div>

            <p className="break-words font-heading text-2xl font-bold text-navy dark:text-white">
              {money(stockValue)}
            </p>
          </div>
        </Card>

        {!loading && (lowStock.length > 0 || outOfStock.length > 0) && (
          <Card className="border border-warning/20 bg-warning/5 p-5 dark:border-warning/20">
            <div className="flex items-center gap-2">
              <AlertTriangle size={19} className="text-warning" />
              <h2 className="font-heading text-base font-semibold text-navy dark:text-white">
                Stock attention required
              </h2>
            </div>

            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              {outOfStock.slice(0, 4).map((item) => (
                <div key={item.id} className="rounded-lg bg-white p-3 dark:bg-slate-900">
                  <p className="font-body text-sm font-semibold text-navy dark:text-white">
                    {item.product?.name || 'Unnamed product'}
                  </p>
                  <p className="mt-1 text-xs text-danger">
                    Out of stock
                  </p>
                </div>
              ))}

              {lowStock.slice(0, 4).map((item) => (
                <div key={item.id} className="rounded-lg bg-white p-3 dark:bg-slate-900">
                  <p className="font-body text-sm font-semibold text-navy dark:text-white">
                    {item.product?.name || 'Unnamed product'}
                  </p>
                  <p className="mt-1 text-xs text-warning">
                    {quantity(item.quantity_on_hand)} remaining · reorder at{' '}
                    {quantity(item.product?.reorder_level)}
                  </p>
                </div>
              ))}
            </div>
          </Card>
        )}

        <Card className="overflow-hidden border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
          <div className="flex flex-col gap-4 border-b border-slate-100 p-5 dark:border-slate-800 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="font-heading text-base font-semibold text-navy dark:text-white">
                Stock overview
              </h2>
              <p className="mt-1 font-body text-xs text-slate-500 dark:text-slate-400">
                Current stock levels for your products.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="relative">
                <Search
                  size={17}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                />
                <input
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Search products..."
                  aria-label="Search inventory"
                  className={`${inputClass} pl-9 sm:w-56`}
                />
              </div>

              <select
                value={filter}
                onChange={(event) => setFilter(event.target.value)}
                aria-label="Filter inventory status"
                className={inputClass}
              >
                <option value="all">All stock</option>
                <option value="healthy">Healthy</option>
                <option value="low">Low stock</option>
                <option value="out">Out of stock</option>
              </select>
            </div>
          </div>

          {loading ? (
            <div className="py-14 text-center">
              <RefreshCw size={25} className="mx-auto animate-spin text-brand" />
              <p className="mt-3 text-sm text-slate-500 dark:text-slate-400">
                Loading inventory...
              </p>
            </div>
          ) : filteredItems.length === 0 ? (
            <div className="px-5 py-14 text-center">
              <PackageX size={30} className="mx-auto text-slate-400" />
              <h3 className="mt-3 font-heading font-semibold text-navy dark:text-white">
                {items.length === 0 ? 'No inventory records yet' : 'No matching products'}
              </h3>
              <p className="mt-1 font-body text-sm text-slate-500 dark:text-slate-400">
                {items.length === 0
                  ? 'Create products first to start tracking stock.'
                  : 'Try changing your search or filters.'}
              </p>
            </div>
          ) : (
            <>
              <div className="divide-y divide-slate-100 dark:divide-slate-800 md:hidden">
                {filteredItems.map((item) => (
                  <div key={item.id} className="space-y-3 p-4">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="break-words font-body text-sm font-semibold text-navy dark:text-white">
                          {item.product?.name || 'Unnamed product'}
                        </p>
                        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                          {item.product?.sku || 'No SKU'}
                        </p>
                      </div>
                      <StockStatus item={item} />
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <p className="text-xs text-slate-500 dark:text-slate-400">Quantity</p>
                        <p className="mt-1 text-sm font-semibold text-navy dark:text-white">
                          {quantity(item.quantity_on_hand)} {item.product?.unit || 'units'}
                        </p>
                      </div>
                      <div>
                        <p className="text-xs text-slate-500 dark:text-slate-400">Average cost</p>
                        <p className="mt-1 text-sm font-semibold text-navy dark:text-white">
                          {money(item.average_cost)}
                        </p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              <div className="hidden overflow-x-auto md:block">
                <table className="w-full min-w-[850px] text-left">
                  <thead className="bg-slate-50 dark:bg-slate-800/70">
                    <tr className="font-body text-xs uppercase tracking-wide text-slate-500 dark:text-slate-400">
                      <th className="px-5 py-4 font-semibold">Product</th>
                      <th className="px-5 py-4 font-semibold">Quantity</th>
                      <th className="px-5 py-4 font-semibold">Reserved</th>
                      <th className="px-5 py-4 font-semibold">Average cost</th>
                      <th className="px-5 py-4 font-semibold">Stock value</th>
                      <th className="px-5 py-4 font-semibold">Status</th>
                    </tr>
                  </thead>

                  <tbody>
                    {filteredItems.map((item) => (
                      <tr
                        key={item.id}
                        className="border-t border-slate-100 dark:border-slate-800"
                      >
                        <td className="px-5 py-4">
                          <p className="font-body text-sm font-semibold text-navy dark:text-white">
                            {item.product?.name || 'Unnamed product'}
                          </p>
                          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                            {item.product?.sku || 'No SKU'}
                          </p>
                        </td>

                        <td className="px-5 py-4 text-sm text-navy dark:text-slate-200">
                          {quantity(item.quantity_on_hand)} {item.product?.unit || 'units'}
                        </td>

                        <td className="px-5 py-4 text-sm text-slate-600 dark:text-slate-300">
                          {quantity(item.quantity_reserved)}
                        </td>

                        <td className="px-5 py-4 text-sm text-navy dark:text-slate-200">
                          {money(item.average_cost)}
                        </td>

                        <td className="px-5 py-4 text-sm font-semibold text-navy dark:text-white">
                          {money(
                            Number(item.quantity_on_hand || 0) *
                            Number(item.average_cost || 0)
                          )}
                        </td>

                        <td className="px-5 py-4">
                          <StockStatus item={item} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </Card>

        <Card className="overflow-hidden border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center gap-3 border-b border-slate-100 p-5 dark:border-slate-800">
            <div className="rounded-lg bg-brand/10 p-2 text-brand">
              <History size={19} />
            </div>
            <div>
              <h2 className="font-heading text-base font-semibold text-navy dark:text-white">
                Recent stock movements
              </h2>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Latest recorded inventory changes.
              </p>
            </div>
          </div>

          {movementError ? (
            <div className="p-5">
              <p role="alert" className="text-sm text-danger">{movementError}</p>
              <button
                type="button"
                onClick={loadMovements}
                className="mt-2 text-sm font-medium text-brand"
              >
                Retry
              </button>
            </div>
          ) : movements.length === 0 ? (
            <div className="px-5 py-10 text-center">
              <History size={27} className="mx-auto text-slate-400" />
              <p className="mt-3 text-sm text-slate-500 dark:text-slate-400">
                No stock movements recorded yet.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {movements.map((movement) => {
                const change = Number(movement.quantity_change || 0);
                const positive = change > 0;

                return (
                  <div
                    key={movement.id}
                    className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <div className={`shrink-0 rounded-lg p-2 ${positive ? 'bg-success/10 text-success' : 'bg-danger/10 text-danger'}`}>
                        {positive ? <ArrowUp size={17} /> : <ArrowDown size={17} />}
                      </div>

                      <div className="min-w-0">
                        <p className="break-words font-body text-sm font-semibold text-navy dark:text-white">
                          {movement.product_name || movement.product?.name || 'Inventory movement'}
                        </p>
                        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                          {String(movement.movement_type || 'movement').replaceAll('_', ' ')}
                          {' · '}
                          {formatDate(movement.created_at)}
                        </p>
                      </div>
                    </div>

                    <div className="sm:text-right">
                      <p className={`font-heading text-sm font-bold ${positive ? 'text-success' : 'text-danger'}`}>
                        {positive ? '+' : ''}{quantity(change)}
                      </p>
                      <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                        {quantity(movement.quantity_before)} → {quantity(movement.quantity_after)}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </Card>
      </div>

      {adjustmentOpen && (
        <AdjustmentPanel
          items={items}
          onClose={() => setAdjustmentOpen(false)}
          onSuccess={refreshAll}
        />
      )}
    </>
  );
}
