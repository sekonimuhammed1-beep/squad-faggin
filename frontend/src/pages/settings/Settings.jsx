
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Building2,
  UserRound,
  Palette,
  ShieldCheck,
  LogOut,
  Save,
  LoaderCircle,
} from 'lucide-react';

import AppLayout from '../../components/layout/AppLayout.jsx';
import Card from '../../components/ui/Card.jsx';
import { apiRequest, clearAccessToken } from '../../lib/api.js';
import { useTheme } from '../../context/ThemeContext.jsx';

const INITIAL_FORM = {
  name: '',
  category: '',
  phone: '',
  email: '',
  address: '',
  description: '',
  currency: 'NGN',
  timezone: 'Africa/Lagos',
};

const CATEGORIES = [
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

const TIMEZONES = [
  'Africa/Lagos',
  'Africa/Accra',
  'Africa/Nairobi',
  'Africa/Johannesburg',
  'Europe/London',
  'America/New_York',
];

function Field({ label, name, value, onChange, type = 'text', placeholder, ...props }) {
  return (
    <div>
      <label
        htmlFor={name}
        className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-200"
      >
        {label}
      </label>
      <input
        id={name}
        name={name}
        type={type}
        value={value ?? ''}
        onChange={onChange}
        placeholder={placeholder}
        {...props}
        className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-brand focus:ring-2 focus:ring-brand/15 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
      />
    </div>
  );
}

function SectionHeading({ icon: Icon, title, description }) {
  return (
    <div className="mb-6 flex items-start gap-3">
      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand/10 text-brand">
        <Icon size={20} />
      </div>
      <div>
        <h2 className="font-heading text-base font-semibold text-slate-900 dark:text-white">
          {title}
        </h2>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          {description}
        </p>
      </div>
    </div>
  );
}

export default function Settings() {
  const navigate = useNavigate();
  const { theme, setTheme } = useTheme();

  const [form, setForm] = useState(INITIAL_FORM);
  const [account, setAccount] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [status, setStatus] = useState(null);

  useEffect(() => {
    let active = true;

    async function loadSettings() {
      setLoading(true);
      setStatus(null);

      try {
        const [business, current] = await Promise.all([
          apiRequest('/business'),
          apiRequest('/auth/me'),
        ]);

        if (!active) return;

        setForm({
          ...INITIAL_FORM,
          ...(business || {}),
        });

        setAccount(current?.user || null);
      } catch (error) {
        if (active) {
          setStatus({
            type: 'error',
            message: error.message || 'Unable to load your settings.',
          });
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    loadSettings();

    return () => {
      active = false;
    };
  }, []);

  function handleChange(event) {
    const { name, value } = event.target;

    setForm((previous) => ({
      ...previous,
      [name]: value,
    }));

    setStatus(null);
  }

  async function handleSave(event) {
    event.preventDefault();

    if (!form.name.trim()) {
      setStatus({
        type: 'error',
        message: 'Business name is required.',
      });
      return;
    }

    setSaving(true);
    setStatus(null);

    const payload = {
      name: form.name.trim(),
      category: form.category || null,
      phone: form.phone || null,
      email: form.email || null,
      address: form.address || null,
      description: form.description || null,
      currency: form.currency,
      timezone: form.timezone,
    };

    try {
      const updated = await apiRequest('/business', {
        method: 'PUT',
        body: JSON.stringify(payload),
      });

      setForm((previous) => ({
        ...previous,
        ...(updated || {}),
      }));

      setStatus({
        type: 'success',
        message: 'Your business settings have been saved.',
      });
    } catch (error) {
      setStatus({
        type: 'error',
        message: error.message || 'Unable to save your settings.',
      });
    } finally {
      setSaving(false);
    }
  }

  async function handleLogout() {
    if (loggingOut) return;

    setLoggingOut(true);

    try {
      await apiRequest('/auth/logout', {
        method: 'POST',
      });
    } catch {
      // Local logout must still happen if the server is unreachable.
    } finally {
      clearAccessToken();
      navigate('/login', { replace: true });
    }
  }

  return (
    <AppLayout>
      <div className="mx-auto max-w-5xl space-y-6">
        <div>
          <p className="text-sm font-semibold uppercase tracking-wider text-brand">
            Workspace
          </p>
          <h1 className="mt-1 font-heading text-2xl font-bold text-slate-900 dark:text-white sm:text-3xl">
            Settings
          </h1>
          <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
            Manage your business profile, account and workspace preferences.
          </p>
        </div>

        {status && (
          <div
            role="status"
            aria-live="polite"
            className={`rounded-xl border p-4 text-sm ${
              status.type === 'success'
                ? 'border-green-200 bg-green-50 text-green-700 dark:border-green-900 dark:bg-green-950/30 dark:text-green-300'
                : 'border-red-200 bg-red-50 text-red-700 dark:border-red-900 dark:bg-red-950/30 dark:text-red-300'
            }`}
          >
            {status.message}
          </div>
        )}

        {loading ? (
          <Card className="p-10">
            <div className="flex items-center justify-center gap-3 text-sm text-slate-500 dark:text-slate-400">
              <LoaderCircle className="animate-spin" size={20} />
              Loading your settings...
            </div>
          </Card>
        ) : (
          <>
            <form onSubmit={handleSave} className="space-y-6">
              <Card className="p-5 sm:p-7">
                <SectionHeading
                  icon={Building2}
                  title="Business profile"
                  description="Keep your shop information accurate and up to date."
                />

                <div className="grid gap-5 sm:grid-cols-2">
                  <Field
                    label="Business name"
                    name="name"
                    value={form.name}
                    onChange={handleChange}
                    placeholder="Your business name"
                    required
                  />

                  <div>
                    <label htmlFor="category" className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-200">
                      Business category
                    </label>
                    <select
                      id="category"
                      name="category"
                      value={form.category || ''}
                      onChange={handleChange}
                      className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900 outline-none focus:border-brand focus:ring-2 focus:ring-brand/15 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                    >
                      <option value="">Select category</option>
                      {CATEGORIES.map((item) => (
                        <option key={item} value={item}>{item}</option>
                      ))}
                    </select>
                  </div>

                  <Field
                    label="Business phone"
                    name="phone"
                    value={form.phone}
                    onChange={handleChange}
                    type="tel"
                    placeholder="08012345678"
                  />

                  <Field
                    label="Business email"
                    name="email"
                    value={form.email}
                    onChange={handleChange}
                    type="email"
                    placeholder="business@example.com"
                  />

                  <div className="sm:col-span-2">
                    <Field
                      label="Business address"
                      name="address"
                      value={form.address}
                      onChange={handleChange}
                      placeholder="Street, area, city"
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label htmlFor="description" className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-200">
                      Business description
                    </label>
                    <textarea
                      id="description"
                      name="description"
                      rows={4}
                      maxLength={2000}
                      value={form.description || ''}
                      onChange={handleChange}
                      placeholder="Tell us briefly about your business..."
                      className="w-full rounded-xl border border-slate-200 bg-white px-3 py-3 text-sm text-slate-900 outline-none focus:border-brand focus:ring-2 focus:ring-brand/15 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                    />
                  </div>
                </div>
              </Card>

              <Card className="p-5 sm:p-7">
                <SectionHeading
                  icon={Palette}
                  title="Workspace preferences"
                  description="Choose how Ọja IQ displays your business information."
                />

                <div className="grid gap-5 sm:grid-cols-2">
                  <div>
                    <label htmlFor="currency" className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-200">
                      Business currency
                    </label>
                    <select
                      id="currency"
                      name="currency"
                      value={form.currency || 'NGN'}
                      onChange={handleChange}
                      className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900 outline-none focus:border-brand focus:ring-2 focus:ring-brand/15 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                    >
                      <option value="NGN">NGN — Nigerian Naira</option>
                      <option value="USD">USD — US Dollar</option>
                      <option value="GBP">GBP — British Pound</option>
                      <option value="GHS">GHS — Ghanaian Cedi</option>
                      <option value="KES">KES — Kenyan Shilling</option>
                      <option value="ZAR">ZAR — South African Rand</option>
                    </select>
                  </div>

                  <div>
                    <label htmlFor="timezone" className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-200">
                      Timezone
                    </label>
                    <select
                      id="timezone"
                      name="timezone"
                      value={form.timezone || 'Africa/Lagos'}
                      onChange={handleChange}
                      className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900 outline-none focus:border-brand focus:ring-2 focus:ring-brand/15 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                    >
                      {TIMEZONES.map((zone) => (
                        <option key={zone} value={zone}>{zone}</option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="mt-6 border-t border-slate-100 pt-5 dark:border-slate-800">
                  <p className="mb-3 text-sm font-medium text-slate-700 dark:text-slate-200">
                    Appearance
                  </p>
                  <div className="grid grid-cols-2 gap-3">
                    {['light', 'dark'].map((mode) => (
                      <button
                        key={mode}
                        type="button"
                        onClick={() => setTheme(mode)}
                        aria-pressed={theme === mode}
                        className={`rounded-xl border p-4 text-left transition ${
                          theme === mode
                            ? 'border-brand bg-brand/5 ring-2 ring-brand/15'
                            : 'border-slate-200 hover:border-slate-300 dark:border-slate-700 dark:hover:border-slate-500'
                        }`}
                      >
                        <span className="block text-sm font-semibold capitalize text-slate-900 dark:text-white">
                          {mode} mode
                        </span>
                        <span className="mt-1 block text-xs text-slate-500 dark:text-slate-400">
                          {mode === 'light' ? 'Bright workspace' : 'Low-light workspace'}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              </Card>

              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-brand px-5 text-sm font-semibold text-white transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {saving ? (
                    <LoaderCircle size={17} className="animate-spin" />
                  ) : (
                    <Save size={17} />
                  )}
                  {saving ? 'Saving changes...' : 'Save changes'}
                </button>
              </div>
            </form>

            <Card className="p-5 sm:p-7">
              <SectionHeading
                icon={UserRound}
                title="Account information"
                description="Your signed-in account details."
              />

              <div className="rounded-xl border border-slate-200 p-4 dark:border-slate-700">
                <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
                  Account email
                </p>
                <p className="mt-2 break-all text-sm font-semibold text-slate-900 dark:text-white">
                  {account?.email || 'Email unavailable'}
                </p>
                <p className="mt-3 flex items-center gap-2 text-xs text-green-600 dark:text-green-400">
                  <ShieldCheck size={15} />
                  Signed in
                </p>
              </div>
            </Card>

            <Card className="border border-red-200 p-5 dark:border-red-900/60 sm:p-7">
              <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                <div>
                  <h2 className="font-heading text-base font-semibold text-slate-900 dark:text-white">
                    Sign out
                  </h2>
                  <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                    Sign out of your Ọja IQ account on this device.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={handleLogout}
                  disabled={loggingOut}
                  className="inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-red-200 px-4 text-sm font-semibold text-red-600 transition hover:bg-red-50 disabled:opacity-60 dark:border-red-900 dark:text-red-400 dark:hover:bg-red-950/40"
                >
                  <LogOut size={17} />
                  {loggingOut ? 'Signing out...' : 'Sign out'}
                </button>
              </div>
            </Card>
          </>
        )}
      </div>
    </AppLayout>
  );
}
