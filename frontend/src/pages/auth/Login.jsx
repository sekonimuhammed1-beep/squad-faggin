
import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import Button from '../../components/ui/Button.jsx';
import Input from '../../components/ui/Input.jsx';
import PasswordInput from '../../components/ui/PasswordInput.jsx';
import Checkbox from '../../components/ui/Checkbox.jsx';
import Logo from '../../components/branding/Logo.jsx';
import {
  apiRequest,
  setAccessToken,
  clearAccessToken,
} from '../../lib/api.js';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function Login() {
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [remember, setRemember] = useState(false);
  const [errors, setErrors] = useState({});
  const [loading, setLoading] = useState(false);
  const [status, setStatus] = useState('');

  const handleSubmit = async (event) => {
    event.preventDefault();

    if (loading) return;

    const nextErrors = {};

    if (!email.trim()) {
      nextErrors.email = 'Email is required.';
    } else if (!EMAIL_PATTERN.test(email.trim())) {
      nextErrors.email = 'Enter a valid email address.';
    }

    if (!password) {
      nextErrors.password = 'Password is required.';
    }

    setErrors(nextErrors);
    setStatus('');

    if (Object.keys(nextErrors).length > 0) return;

    setLoading(true);

    try {
      const data = await apiRequest('/auth/login', {
        method: 'POST',
        body: JSON.stringify({
          email: email.trim().toLowerCase(),
          password,
        }),
      });

      setAccessToken(data.access_token);

      let currentUser;

      try {
        currentUser = await apiRequest('/auth/me');
      } catch (error) {
        clearAccessToken();
        throw error;
      }

      if (!currentUser.business) {
        navigate('/onboarding');
        return;
      }

      setStatus(
        'Login successful. Your business is registered. The dashboard screen is not connected yet.'
      );
    } catch (error) {
      setStatus(error.message || 'Login failed. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleEmailChange = (event) => {
    setEmail(event.target.value);
    setErrors((prev) => ({ ...prev, email: undefined }));
    setStatus('');
  };

  const handlePasswordChange = (event) => {
    setPassword(event.target.value);
    setErrors((prev) => ({ ...prev, password: undefined }));
    setStatus('');
  };

  return (
    <main className="bg-page lg:grid lg:grid-cols-2">
      <div className="flex min-h-screen items-center justify-center px-4 py-10 sm:px-6 lg:px-8">
        <div className="w-full max-w-sm">
          <div className="mb-8 flex justify-center lg:hidden">
            <Logo variant="full" surface="light" size="md" />
          </div>

          <h1 className="font-heading text-2xl font-bold text-navy sm:text-3xl">
            Welcome back
          </h1>

          <p className="mt-2 font-body text-sm text-muted">
            Log in to your Ọja IQ account
          </p>

          <form className="mt-8 space-y-5" onSubmit={handleSubmit} noValidate>
            <Input
              label="Email"
              type="email"
              name="email"
              autoComplete="email"
              placeholder="you@example.com"
              value={email}
              onChange={handleEmailChange}
              error={errors.email}
            />

            <PasswordInput
              label="Password"
              name="password"
              autoComplete="current-password"
              placeholder="Enter your password"
              value={password}
              onChange={handlePasswordChange}
              error={errors.password}
            />

            <Checkbox
              label="Remember me"
              name="remember"
              checked={remember}
              onChange={(event) => setRemember(event.target.checked)}
            />

            {status && (
              <p
                role="status"
                aria-live="polite"
                className="rounded-lg border border-silver bg-silver/40 p-3 font-body text-sm text-navy"
              >
                {status}
              </p>
            )}

            <Button
              type="submit"
              variant="primary"
              className="w-full"
              disabled={loading}
            >
              {loading ? 'Logging in...' : 'Log in'}
            </Button>
          </form>

          <p className="mt-6 text-center font-body text-sm text-muted">
            Don&apos;t have an account?{' '}
            <Link
              to="/signup"
              className="rounded font-medium text-brand hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2"
            >
              Sign up
            </Link>
          </p>
        </div>
      </div>

      <div className="hidden items-center justify-center bg-navy p-8 lg:flex">
        <div className="flex max-w-sm flex-col items-center text-center">
          <Logo variant="full" surface="dark" size="lg" />
          <p className="mt-6 font-heading text-lg text-white">
            Smart inventory for Nigerian retailers.
          </p>
        </div>
      </div>
    </main>
  );
}
