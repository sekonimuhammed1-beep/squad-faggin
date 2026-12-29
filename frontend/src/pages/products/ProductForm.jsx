
import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Package, Save } from 'lucide-react';

import Card from '../../components/ui/Card.jsx';
import Button from '../../components/ui/Button.jsx';
import Input from '../../components/ui/Input.jsx';
import Logo from '../../components/branding/Logo.jsx';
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
  'pcs',
  'pack',
  'box',
  'bag',
  'kg',
  'g',
  'litre',
  'ml',
  'bottle',
  'carton',
  'tin',
  'crate',
];

const selectClass = [
  'h-11 w-full rounded-lg border border-silver bg-white px-3',
  'font-body text-sm text-navy transition-colors duration-200',
  'placeholder:text-muted/60',
  'focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/30',
  'dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100',
  'dark:placeholder:text-slate-500',
  'dark:focus:border-brand',
].join(' ');

const textareaClass = [
  'w-full rounded-lg border border-silver bg-white px-3 py-2.5',
  'font-body text-sm text-navy transition-colors duration-200',
  'placeholder:text-muted/60',
  'focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/30',
  'dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100',
  'dark:placeholder:text-slate-500',
  'dark:focus:border-brand',
].join(' ');

const labelClass =
  'mb-1.5 block font-body text-sm font-medium text-navy dark:text-slate-200';

const headingClass =
  'font-heading text-base font-semibold text-navy dark:text-slate-100';

const pageClass =
  'min-h-screen bg-page px-4 py-6 transition-colors duration-200 dark:bg-slate-950 sm:px-6 sm:py-8 lg:px-8';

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
    if (!isEditing) return;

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
          setErrorMessage(
            error.message || 'Unable to load this product.'
          );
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

  if (loading) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-page transition-colors duration-200 dark:bg-slate-950">
        <p className="font-body text-sm text-muted dark:text-slate-400">
          Loading product...
        </p>
      </main>
    );
  }

  if (isEditing && errorMessage && !form.name) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-page px-4 dark:bg-slate-950">
        <Card className="w-full max-w-md p-6 text-center">
          <h1 className="font-heading text-lg font-bold text-navy dark:text-slate-100">
            Unable to load product
          </h1>

          <p className="mt-2 font-body text-sm text-danger">
            {errorMessage}
          </p>

          <Link
            to="/products"
            className="mt-5 inline-flex items-center gap-2 font-body text-sm font-medium text-brand"
          >
            <ArrowLeft size={16} />
            Back to products
          </Link>
        </Card>
      </main>
    );
  }

  return (
    <main className={pageClass}>
      <div className="mx-auto w-full max-w-3xl">
        <header className="mb-7 flex items-center justify-between gap-3">
          <Logo variant="full" size="md" />

          <Link
            to="/products"
            className="inline-flex shrink-0 items-center gap-2 rounded-lg px-3 py-2 font-body text-sm font-medium text-muted transition-colors hover:bg-slate-100 hover:text-navy dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
          >
            <ArrowLeft size={16} />
            Back
          </Link>
        </header>

        <div className="mb-6">
          <div className="flex items-center gap-3">
            <div className="shrink-0 rounded-xl bg-brand/10 p-3 text-brand">
              <Package size={24} />
            </div>

            <div className="min-w-0">
              <h1 className="font-heading text-2xl font-bold text-navy dark:text-slate-100">
                {isEditing ? 'Edit product' : 'Add new product'}
              </h1>

              <p className="mt-1 font-body text-sm text-muted dark:text-slate-400">
                {isEditing
                  ? 'Update your product information.'
                  : 'Enter the details of the product you want to add.'}
              </p>
            </div>
          </div>
        </div>

        <form onSubmit={handleSubmit} noValidate>
          <Card className="space-y-6 border border-silver/70 p-5 transition-colors duration-200 dark:border-slate-700 sm:p-7">
            <section>
              <h2 className={headingClass}>
                Basic information
              </h2>

              <div className="mt-4 grid gap-4 sm:grid-cols-2">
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
                  />
                </div>

                <Input
                  label="SKU"
                  name="sku"
                  placeholder="e.g. IND-001"
                  value={form.sku}
                  onChange={updateField}
                  maxLength={100}
                />

                <Input
                  label="Barcode"
                  name="barcode"
                  placeholder="Enter barcode (optional)"
                  value={form.barcode}
                  onChange={updateField}
                  maxLength={100}
                />

                <Input
                  label="Category"
                  name="category"
                  placeholder="e.g. Food & Groceries"
                  value={form.category}
                  onChange={updateField}
                  maxLength={100}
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
                    className={selectClass}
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
                    className={textareaClass}
                  />
                </div>
              </div>
            </section>

            <div className="border-t border-silver dark:border-slate-700" />

            <section>
              <h2 className={headingClass}>
                Pricing and stock settings
              </h2>

              <div className="mt-4 grid gap-4 sm:grid-cols-2">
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
                />
              </div>

              <div className="mt-4 rounded-lg border border-brand/20 bg-brand/5 p-3 dark:border-brand/30 dark:bg-brand/10">
                <p className="font-body text-xs leading-5 text-navy dark:text-slate-200">
                  New products start with zero stock. Add opening stock later
                  through Purchases or Inventory Adjustments.
                </p>
              </div>
            </section>

            <div className="border-t border-silver dark:border-slate-700" />

            <section>
              <h2 className={headingClass}>
                Product image
              </h2>

              <div className="mt-4">
                <Input
                  label="Image URL"
                  name="image_url"
                  type="url"
                  placeholder="https://example.com/product.jpg"
                  value={form.image_url}
                  onChange={updateField}
                  error={errors.image_url}
                  helperText="Optional. Enter a publicly accessible image URL."
                />
              </div>
            </section>

            {isEditing && (
              <label className="flex cursor-pointer items-center gap-3 border-t border-silver pt-4 font-body text-sm text-navy dark:border-slate-700 dark:text-slate-200">
                <input
                  type="checkbox"
                  name="is_active"
                  checked={form.is_active}
                  onChange={updateField}
                  className="h-4 w-4 accent-brand"
                />
                Product is active and available
              </label>
            )}

            {errorMessage && (
              <div
                role="alert"
                className="rounded-lg border border-danger/20 bg-danger/5 p-3 font-body text-sm text-danger"
              >
                {errorMessage}
              </div>
            )}

            <div className="flex flex-col-reverse gap-3 border-t border-silver pt-5 dark:border-slate-700 sm:flex-row sm:justify-end">
              <Button
                variant="secondary"
                type="button"
                disabled={saving}
                onClick={() => navigate('/products')}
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
      </div>
    </main>
  );
}
