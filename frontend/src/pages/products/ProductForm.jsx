
import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Package, Save, AlertTriangle, RefreshCw } from 'lucide-react';

import AppLayout from '../../components/layout/AppLayout.jsx';
import Card from '../../components/ui/Card.jsx';
import Button from '../../components/ui/Button.jsx';
import Input from '../../components/ui/Input.jsx';
import { apiRequest } from '../../lib/api.js';

const INITIAL_FORM = {
  name: '',
  sku: '',
  barcode: '',
  category: '',
  description: '',
  unit: 'pcs',
  cost_price: '',
  selling_price: '',
  reorder_level: '5',
  image_url: '',
  is_active: true,
};

const UNITS = [
  'pcs', 'pack', 'box', 'bag', 'kg', 'g',
  'litre', 'ml', 'bottle', 'carton', 'tin', 'crate',
];

const fieldClass =
  'dark:border-slate-700 dark:bg-slate-800 dark:text-white dark:placeholder:text-slate-500';

const labelClass =
  'mb-1.5 block font-body text-sm font-medium text-navy dark:text-slate-200';

export default function ProductForm() {
  const navigate = useNavigate();
  const { id } = useParams();
  const isEditing = Boolean(id);

  const [form, setForm] = useState(INITIAL_FORM);
  const [errors, setErrors] = useState({});
  const [loading, setLoading] = useState(isEditing);
  const [saving, setSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  useEffect(() => {
    if (!isEditing) return undefined;

    let cancelled = false;

    async function loadProduct() {
      try {
        const product = await apiRequest(`/products/${id}`);

        if (cancelled) return;

        setForm({
          name: product.name ?? '',
          sku: product.sku ?? '',
          barcode: product.barcode ?? '',
          category: product.category ?? '',
          description: product.description ?? '',
          unit: product.unit ?? 'pcs',
          cost_price: String(product.cost_price ?? 0),
          selling_price: String(product.selling_price ?? 0),
          reorder_level: String(product.reorder_level ?? 5),
          image_url: product.image_url ?? '',
          is_active: product.is_active ?? true,
        });
      } catch (error) {
        if (!cancelled) {
          setErrorMessage(error.message || 'Unable to load this product.');
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    loadProduct();

    return () => {
      cancelled = true;
    };
  }, [id, isEditing]);

  function updateField(event) {
    const { name, value, type, checked } = event.target;

    setForm((previous) => ({
      ...previous,
      [name]: type === 'checkbox' ? checked : value,
    }));

    setErrors((previous) => ({
      ...previous,
      [name]: undefined,
    }));

    setErrorMessage('');
  }

  function validate() {
    const nextErrors = {};

    if (!form.name.trim()) {
      nextErrors.name = 'Product name is required.';
    } else if (form.name.trim().length > 200) {
      nextErrors.name = 'Product name cannot exceed 200 characters.';
    }

    if (!form.unit.trim()) {
      nextErrors.unit = 'Please select a unit.';
    }

    const numericFields = [
      ['cost_price', 'Cost price'],
      ['selling_price', 'Selling price'],
      ['reorder_level', 'Reorder level'],
    ];

    numericFields.forEach(([field, label]) => {
      const value = Number(form[field]);

      if (
        form[field] === '' ||
        !Number.isFinite(value) ||
        value < 0
      ) {
        nextErrors[field] =
          `${label} must be a valid non-negative number.`;
      }
    });

    if (
      form.image_url.trim() &&
      !/^https?:\/\/.+/i.test(form.image_url.trim())
    ) {
      nextErrors.image_url =
        'Enter a valid HTTP or HTTPS image URL.';
    }

    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  }

  async function handleSubmit(event) {
    event.preventDefault();

    if (saving || !validate()) return;

    setSaving(true);
    setErrorMessage('');

    const payload = {
      name: form.name.trim(),
      sku: form.sku.trim() || null,
      barcode: form.barcode.trim() || null,
      category: form.category.trim() || null,
      description: form.description.trim() || null,
      unit: form.unit.trim(),
      cost_price: Number(form.cost_price),
      selling_price: Number(form.selling_price),
      reorder_level: Number(form.reorder_level),
      image_url: form.image_url.trim() || null,
      is_active: form.is_active,
    };

    try {
      await apiRequest(
        isEditing ? `/products/${id}` : '/products',
        {
          method: isEditing ? 'PUT' : 'POST',
          body: JSON.stringify(payload),
        }
      );

      navigate('/products', {
        replace: true,
        state: {
          successMessage: isEditing
            ? 'Product updated successfully.'
            : 'Product created successfully.',
        },
      });
    } catch (error) {
      setErrorMessage(
        error.message || 'Unable to save product. Please try again.'
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <AppLayout>
      <div className="mx-auto max-w-4xl space-y-6">

        {/* Page heading */}
        <header className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <div className="rounded-xl bg-brand/10 p-3 text-brand">
              <Package size={24} />
            </div>

            <div>
              <h1 className="font-heading text-2xl font-bold text-navy dark:text-white">
                {isEditing ? 'Edit product' : 'Add new product'}
              </h1>

              <p className="mt-1 font-body text-sm text-slate-500 dark:text-slate-400">
                {isEditing
                  ? 'Update your product information.'
                  : 'Add a product to your shop catalogue.'}
              </p>
            </div>
          </div>

          <Link
            to="/products"
            className="inline-flex items-center gap-2 font-body text-sm font-medium text-brand hover:underline"
          >
            <ArrowLeft size={16} />
            Back to products
          </Link>
        </header>

        {/* Loading state */}
        {loading ? (
          <Card className="border border-slate-200 bg-white px-5 py-12 text-center dark:border-slate-800 dark:bg-slate-900">
            <RefreshCw className="mx-auto animate-spin text-brand" size={25} />
            <p className="mt-3 font-body text-sm text-slate-500 dark:text-slate-400">
              Loading product...
            </p>
          </Card>
        ) : isEditing && errorMessage && !form.name ? (
          <Card className="border border-slate-200 bg-white px-5 py-10 text-center dark:border-slate-800 dark:bg-slate-900">
            <AlertTriangle className="mx-auto text-danger" size={30} />

            <h2 className="mt-3 font-heading text-lg font-bold text-navy dark:text-white">
              Unable to load product
            </h2>

            <p role="alert" className="mt-2 font-body text-sm text-danger">
              {errorMessage}
            </p>

            <div className="mt-5">
              <Button
                variant="secondary"
                onClick={() => navigate('/products')}
              >
                <ArrowLeft size={16} />
                Back to products
              </Button>
            </div>
          </Card>
        ) : (
          <form onSubmit={handleSubmit} noValidate>
            <Card className="space-y-7 border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900 sm:p-7">

              {/* Basic information */}
              <section>
                <h2 className="font-heading text-base font-semibold text-navy dark:text-white">
                  Basic information
                </h2>

                <p className="mt-1 font-body text-sm text-slate-500 dark:text-slate-400">
                  General details used to identify this product.
                </p>

                <div className="mt-5 grid gap-5 sm:grid-cols-2">
                  <div className="sm:col-span-2">
                    <Input
                      label="Product name *"
                      name="name"
                      placeholder="e.g. Indomie Instant Noodles"
                      value={form.name}
                      onChange={updateField}
                      error={errors.name}
                      maxLength={200}
                      required
                      className={fieldClass}
                    />
                  </div>

                  <Input
                    label="SKU"
                    name="sku"
                    placeholder="e.g. IND-001"
                    value={form.sku}
                    onChange={updateField}
                    maxLength={100}
                    className={fieldClass}
                  />

                  <Input
                    label="Barcode"
                    name="barcode"
                    placeholder="Enter barcode (optional)"
                    value={form.barcode}
                    onChange={updateField}
                    maxLength={100}
                    className={fieldClass}
                  />

                  <Input
                    label="Category"
                    name="category"
                    placeholder="e.g. Food & Groceries"
                    value={form.category}
                    onChange={updateField}
                    maxLength={100}
                    className={fieldClass}
                  />

                  <div>
                    <label htmlFor="unit" className={labelClass}>
                      Unit *
                    </label>

                    <select
                      id="unit"
                      name="unit"
                      value={form.unit}
                      onChange={updateField}
                      className={`h-10 w-full rounded-lg border border-silver bg-white px-3 font-body text-sm text-navy focus:outline-none focus:ring-2 focus:ring-brand ${fieldClass}`}
                    >
                      {UNITS.map((unit) => (
                        <option key={unit} value={unit}>
                          {unit}
                        </option>
                      ))}
                    </select>

                    {errors.unit && (
                      <p className="mt-1 text-xs text-danger">
                        {errors.unit}
                      </p>
                    )}
                  </div>

                  <div className="sm:col-span-2">
                    <label htmlFor="description" className={labelClass}>
                      Description
                    </label>

                    <textarea
                      id="description"
                      name="description"
                      rows={3}
                      maxLength={1000}
                      value={form.description}
                      onChange={updateField}
                      placeholder="Describe this product..."
                      className={`w-full rounded-lg border border-silver bg-white px-3 py-2 font-body text-sm text-navy placeholder:text-muted/60 focus:outline-none focus:ring-2 focus:ring-brand ${fieldClass}`}
                    />
                  </div>
                </div>
              </section>

              <div className="border-t border-slate-100 dark:border-slate-800" />

              {/* Pricing and stock */}
              <section>
                <h2 className="font-heading text-base font-semibold text-navy dark:text-white">
                  Pricing and stock settings
                </h2>

                <p className="mt-1 font-body text-sm text-slate-500 dark:text-slate-400">
                  Set the product's cost, selling price and stock alert level.
                </p>

                <div className="mt-5 grid gap-5 sm:grid-cols-2">
                  <Input
                    label="Cost price (₦)"
                    name="cost_price"
                    type="number"
                    min="0"
                    step="0.01"
                    placeholder="0.00"
                    value={form.cost_price}
                    onChange={updateField}
                    error={errors.cost_price}
                    className={fieldClass}
                  />

                  <Input
                    label="Selling price (₦)"
                    name="selling_price"
                    type="number"
                    min="0"
                    step="0.01"
                    placeholder="0.00"
                    value={form.selling_price}
                    onChange={updateField}
                    error={errors.selling_price}
                    className={fieldClass}
                  />

                  <Input
                    label="Low-stock alert level"
                    name="reorder_level"
                    type="number"
                    min="0"
                    step="0.001"
                    placeholder="5"
                    value={form.reorder_level}
                    onChange={updateField}
                    error={errors.reorder_level}
                    helperText="Alert when available quantity reaches this level."
                    className={fieldClass}
                  />
                </div>

                <div className="mt-5 rounded-lg border border-brand/20 bg-brand/5 p-4">
                  <p className="font-body text-sm leading-6 text-navy dark:text-slate-200">
                    New products start with zero stock. Add opening stock later
                    through Purchases or Inventory Adjustments.
                  </p>
                </div>
              </section>

              <div className="border-t border-slate-100 dark:border-slate-800" />

              {/* Image */}
              <section>
                <h2 className="font-heading text-base font-semibold text-navy dark:text-white">
                  Product image
                </h2>

                <p className="mt-1 font-body text-sm text-slate-500 dark:text-slate-400">
                  An image is optional.
                </p>

                <div className="mt-5">
                  <Input
                    label="Image URL"
                    name="image_url"
                    type="url"
                    placeholder="https://example.com/product.jpg"
                    value={form.image_url}
                    onChange={updateField}
                    error={errors.image_url}
                    helperText="Enter a publicly accessible HTTP or HTTPS image URL."
                    className={fieldClass}
                  />
                </div>
              </section>

              {/* Active status */}
              {isEditing && (
                <>
                  <div className="border-t border-slate-100 dark:border-slate-800" />

                  <label className="flex cursor-pointer items-center gap-3 font-body text-sm text-navy dark:text-slate-200">
                    <input
                      type="checkbox"
                      name="is_active"
                      checked={form.is_active}
                      onChange={updateField}
                      className="h-4 w-4 accent-brand"
                    />
                    Product is active and available
                  </label>
                </>
              )}

              {/* Error */}
              {errorMessage && (
                <div
                  role="alert"
                  className="rounded-lg border border-danger/20 bg-danger/5 p-3 font-body text-sm text-danger"
                >
                  {errorMessage}
                </div>
              )}

              {/* Actions */}
              <div className="flex flex-col-reverse gap-3 border-t border-slate-100 pt-5 dark:border-slate-800 sm:flex-row sm:justify-end">
                <Button
                  variant="secondary"
                  type="button"
                  disabled={saving}
                  onClick={() => navigate('/products')}
                  className="dark:border-slate-700 dark:bg-slate-800 dark:text-white dark:hover:bg-slate-700"
                >
                  Cancel
                </Button>

                <Button
                  variant="primary"
                  type="submit"
                  disabled={saving}
                >
                  <Save size={17} />
                  {saving
                    ? 'Saving...'
                    : isEditing
                      ? 'Save changes'
                      : 'Create product'}
                </Button>
              </div>
            </Card>
          </form>
        )}
      </div>
    </AppLayout>
  );
}
