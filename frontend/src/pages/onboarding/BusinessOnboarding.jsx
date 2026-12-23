
import { useState } from 'react';
import { Link } from 'react-router-dom';
import Logo from '../../components/branding/Logo.jsx';
import Input from '../../components/ui/Input.jsx';
import Button from '../../components/ui/Button.jsx';
import Card from '../../components/ui/Card.jsx';
import { apiRequest } from '../../lib/api.js';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const INITIAL_FORM = {
  name: '',
  category: '',
  phone: '',
  email: '',
  address: '',
  description: '',
};

const BUSINESS_CATEGORIES = [
  'Retail / General Store',
  'Grocery / Supermarket',
  'Fashion / Clothing',
  'Electronics',
  'Pharmacy',
  'Food & Beverages',
  'Beauty & Cosmetics',
  'Building Materials',
  'Other',
];

export default function BusinessOnboarding() {
  const [form, setForm] = useState(INITIAL_FORM);
  const [errors, setErrors] = useState({});
  const [loading, setLoading] = useState(false);
  const [status, setStatus] = useState(null);

  const handleChange = (event) => {
    const { name, value } = event.target;

    setForm((previous) => ({
      ...previous,
      [name]: value,
    }));

    setErrors((previous) => ({
      ...previous,
      [name]: undefined,
    }));

    setStatus(null);
  };

  const validateForm = () => {
    const nextErrors = {};

    if (!form.name.trim()) {
      nextErrors.name = 'Business name is required.';
    } else if (form.name.trim().length < 2) {
      nextErrors.name = 'Business name must be at least 2 characters.';
    }

    if (form.email.trim() && !EMAIL_PATTERN.test(form.email.trim())) {
      nextErrors.email = 'Enter a valid email address.';
    }

    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const handleSubmit = async (event) => {
    event.preventDefault();

    if (loading) return;

    if (!validateForm()) {
      setStatus(null);
      return;
    }

    setLoading(true);
    setStatus(null);

    const payload = {
      name: form.name.trim(),
      category: form.category.trim(),
      phone: form.phone.trim(),
      email: form.email.trim().toLowerCase(),
      address: form.address.trim(),
      description: form.description.trim(),
    };

    // Send only optional fields that contain values.
    Object.keys(payload).forEach((key) => {
      if (key !== 'name' && !payload[key]) {
        delete payload[key];
      }
    });

    try {
      await apiRequest('/business', {
        method: 'POST',
        body: JSON.stringify(payload),
      });

      setStatus({
        type: 'success',
        message:
          'Your business profile has been saved successfully. Your account setup is complete.',
      });
    } catch (error) {
      setStatus({
        type: 'error',
        message:
          error.message || 'Unable to save your business details. Please try again.',
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="min-h-screen bg-page lg:grid lg:grid-cols-[0.85fr_1.15fr]">

      {/* Branding panel */}
      <aside className="hidden min-h-screen flex-col justify-between bg-navy p-10 text-white lg:flex">
        <Logo variant="full" surface="dark" size="lg" />

        <div className="mx-auto max-w-md">
          <div className="mb-6 flex h-16 w-16 items-center justify-center rounded-2xl border border-white/15 bg-white/10">
            <span className="text-3xl">🏪</span>
          </div>

          <h1 className="font-heading text-3xl font-bold leading-tight">
            Let's set up your business.
          </h1>

          <p className="mt-4 font-body text-base leading-7 text-white/70">
            Tell Ọja IQ a little about your shop so we can help you
            manage your products, sales and inventory.
          </p>

          <div className="mt-8 space-y-4">
            {[
              'Keep track of your products',
              'Monitor your stock levels',
              'Understand your business performance',
            ].map((item) => (
              <div key={item} className="flex items-center gap-3">
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-cyan/15 text-cyan">
                  ✓
                </span>
                <span className="font-body text-sm text-white/85">
                  {item}
                </span>
              </div>
            ))}
          </div>
        </div>

        <p className="font-body text-xs text-white/50">
          Ọja IQ — Smart inventory for Nigerian retailers.
        </p>
      </aside>

      {/* Form section */}
      <section className="flex min-h-screen items-center justify-center px-4 py-8 sm:px-6 lg:px-10">
        <div className="w-full max-w-2xl">

          <div className="mb-7 flex items-center justify-between">
            <div className="lg:hidden">
              <Logo variant="full" surface="light" size="md" />
            </div>

            <Link
              to="/login"
              className="ml-auto rounded text-sm font-medium text-muted hover:text-brand focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
            >
              Back to login
            </Link>
          </div>

          <div className="mb-7">
            <p className="mb-2 font-body text-sm font-semibold text-brand">
              BUSINESS SETUP
            </p>

            <h2 className="font-heading text-2xl font-bold text-navy sm:text-3xl">
              Tell us about your business
            </h2>

            <p className="mt-2 font-body text-sm leading-6 text-muted">
              Add your business details to get started. You can update
              this information later.
            </p>
          </div>

          <Card className="p-5 sm:p-7">
            <form onSubmit={handleSubmit} noValidate>
              <div className="space-y-5">

                <div>
                  <h3 className="font-heading text-base font-semibold text-navy">
                    Business information
                  </h3>
                  <p className="mt-1 font-body text-xs text-muted">
                    Basic information about your shop.
                  </p>
                </div>

                <Input
                  label="Business name"
                  name="name"
                  type="text"
                  placeholder="e.g. Mubarak Stores"
                  autoComplete="organization"
                  value={form.name}
                  onChange={handleChange}
                  error={errors.name}
                  required
                />

                <div>
                  <label
                    htmlFor="business-category"
                    className="mb-1.5 block font-body text-sm font-medium text-navy"
                  >
                    Business category
                  </label>

                  <select
                    id="business-category"
                    name="category"
                    value={form.category}
                    onChange={handleChange}
                    className="h-10 w-full rounded-lg border border-silver bg-white px-3 font-body text-sm text-navy focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
                  >
                    <option value="">Select a category</option>
                    {BUSINESS_CATEGORIES.map((category) => (
                      <option key={category} value={category}>
                        {category}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="border-t border-silver pt-5">
                  <h3 className="font-heading text-base font-semibold text-navy">
                    Contact information
                  </h3>
                  <p className="mt-1 font-body text-xs text-muted">
                    How customers or suppliers can reach your business.
                  </p>
                </div>

                <div className="grid gap-5 sm:grid-cols-2">
                  <Input
                    label="Phone number"
                    name="phone"
                    type="tel"
                    placeholder="e.g. 08012345678"
                    autoComplete="tel"
                    value={form.phone}
                    onChange={handleChange}
                  />

                  <Input
                    label="Business email"
                    name="email"
                    type="email"
                    placeholder="business@example.com"
                    autoComplete="email"
                    value={form.email}
                    onChange={handleChange}
                    error={errors.email}
                  />
                </div>

                <Input
                  label="Business address"
                  name="address"
                  type="text"
                  placeholder="Street, area, city"
                  autoComplete="street-address"
                  value={form.address}
                  onChange={handleChange}
                />

                <div>
                  <label
                    htmlFor="business-description"
                    className="mb-1.5 block font-body text-sm font-medium text-navy"
                  >
                    About your business
                    <span className="ml-1 font-normal text-muted">
                      (optional)
                    </span>
                  </label>

                  <textarea
                    id="business-description"
                    name="description"
                    rows={3}
                    maxLength={2000}
                    placeholder="Briefly describe what your business sells..."
                    value={form.description}
                    onChange={handleChange}
                    className="w-full resize-y rounded-lg border border-silver bg-white px-3 py-2.5 font-body text-sm text-navy placeholder:text-muted/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
                  />
                </div>

                {status && (
                  <div
                    role="status"
                    aria-live="polite"
                    className={`rounded-lg border p-3 font-body text-sm ${
                      status.type === 'success'
                        ? 'border-success/30 bg-success/5 text-success'
                        : 'border-danger/30 bg-danger/5 text-danger'
                    }`}
                  >
                    {status.message}
                  </div>
                )}

                <div className="border-t border-silver pt-5">
                  <Button
                    type="submit"
                    variant="primary"
                    size="lg"
                    className="w-full"
                    disabled={loading}
                  >
                    {loading ? 'Saving business...' : 'Continue'}
                    {!loading && <span aria-hidden="true">→</span>}
                  </Button>

                  <p className="mt-3 text-center font-body text-xs text-muted">
                    Your business information will be used to set up
                    your Ọja IQ workspace.
                  </p>
                </div>

              </div>
            </form>
          </Card>
        </div>
      </section>
    </main>
  );
}
