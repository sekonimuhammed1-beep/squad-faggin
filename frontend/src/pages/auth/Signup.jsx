
import { useState } from 'react';
import { Link } from 'react-router-dom';
import Button from '../../components/ui/Button.jsx';
import Input from '../../components/ui/Input.jsx';
import PasswordInput from '../../components/ui/PasswordInput.jsx';
import Checkbox from '../../components/ui/Checkbox.jsx';
import Logo from '../../components/branding/Logo.jsx';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MIN_PASSWORD_LENGTH = 8;
const MIN_NAME_LENGTH = 2;

export default function Signup() {
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [errors, setErrors] = useState({});
  const [showValidMessage, setShowValidMessage] = useState(false);

  const clearValidMessage = () => {
    setShowValidMessage(false);
  };

  const handleSubmit = (event) => {
    event.preventDefault();

    const nextErrors = {};

    if (!fullName.trim()) {
      nextErrors.fullName = 'Full name is required.';
    } else if (fullName.trim().length < MIN_NAME_LENGTH) {
      nextErrors.fullName = 'Full name must be at least 2 characters.';
    }

    if (!email.trim()) {
      nextErrors.email = 'Email is required.';
    } else if (!EMAIL_PATTERN.test(email.trim())) {
      nextErrors.email = 'Enter a valid email address.';
    }

    if (!password) {
      nextErrors.password = 'Password is required.';
    } else if (password.length < MIN_PASSWORD_LENGTH) {
      nextErrors.password = 'Password must be at least 8 characters.';
    }

    if (!confirmPassword) {
      nextErrors.confirmPassword = 'Please confirm your password.';
    } else if (confirmPassword !== password) {
      nextErrors.confirmPassword = 'Passwords do not match.';
    }

    if (!termsAccepted) {
      nextErrors.terms = 'You must accept the terms to continue.';
    }

    setErrors(nextErrors);
    setShowValidMessage(Object.keys(nextErrors).length === 0);
  };

  const handleFullNameChange = (event) => {
    setFullName(event.target.value);
    setErrors((prev) => ({ ...prev, fullName: undefined }));
    clearValidMessage();
  };

  const handleEmailChange = (event) => {
    setEmail(event.target.value);
    setErrors((prev) => ({ ...prev, email: undefined }));
    clearValidMessage();
  };

  const handlePasswordChange = (event) => {
    const nextPassword = event.target.value;

    setPassword(nextPassword);
    clearValidMessage();

    setErrors((prev) => ({
      ...prev,
      password: undefined,
      confirmPassword:
        confirmPassword && confirmPassword !== nextPassword
          ? 'Passwords do not match.'
          : undefined,
    }));
  };

  const handleConfirmPasswordChange = (event) => {
    const nextConfirmPassword = event.target.value;

    setConfirmPassword(nextConfirmPassword);
    clearValidMessage();

    setErrors((prev) => ({
      ...prev,
      confirmPassword:
        nextConfirmPassword && nextConfirmPassword !== password
          ? 'Passwords do not match.'
          : undefined,
    }));
  };

  const handleTermsChange = (event) => {
    setTermsAccepted(event.target.checked);
    setErrors((prev) => ({ ...prev, terms: undefined }));
    clearValidMessage();
  };

  return (
    <main className="bg-page lg:grid lg:grid-cols-2">
      {/* Left column: desktop branding */}
      <div className="hidden items-center justify-center bg-navy p-8 lg:flex">
        <div className="flex max-w-sm flex-col items-center text-center">
          <Logo variant="full" surface="dark" size="lg" />
          <p className="mt-6 font-heading text-lg text-white">
            Smart inventory for Nigerian retailers.
          </p>
        </div>
      </div>

      {/* Right column: signup form */}
      <div className="flex min-h-screen items-center justify-center px-4 py-10 sm:px-6 lg:px-8">
        <div className="w-full max-w-sm">
          {/* Mobile-only logo */}
          <div className="mb-8 flex justify-center lg:hidden">
            <Logo variant="full" surface="light" size="md" />
          </div>

          <h1 className="font-heading text-2xl font-bold text-navy sm:text-3xl">
            Create your account
          </h1>

          <p className="mt-2 font-body text-sm text-muted">
            Get started with Ọja IQ
          </p>

          <form className="mt-8 space-y-5" onSubmit={handleSubmit} noValidate>
            <Input
              label="Full name"
              type="text"
              name="fullName"
              autoComplete="name"
              placeholder="e.g. Ada Obi"
              value={fullName}
              onChange={handleFullNameChange}
              error={errors.fullName}
            />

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
              autoComplete="new-password"
              placeholder="Create a password"
              helperText="At least 8 characters."
              value={password}
              onChange={handlePasswordChange}
              error={errors.password}
            />

            <PasswordInput
              label="Confirm password"
              name="confirmPassword"
              autoComplete="new-password"
              placeholder="Re-enter password"
              value={confirmPassword}
              onChange={handleConfirmPasswordChange}
              error={errors.confirmPassword}
            />

            <Checkbox
              label="I agree to the Terms of Service and Privacy Policy."
              name="terms"
              checked={termsAccepted}
              onChange={handleTermsChange}
              error={errors.terms}
            />

            {showValidMessage && (
              <p
                role="status"
                className="rounded-lg border border-silver bg-silver/40 p-3 font-body text-sm text-navy"
              >
                Your details are valid. Sign up will be available once backend
                integration is complete.
              </p>
            )}

            <Button type="submit" variant="primary" className="w-full">
              Create account
            </Button>
          </form>

          <p className="mt-6 text-center font-body text-sm text-muted">
            Already have an account?{' '}
            <Link
              to="/login"
              className="rounded font-medium text-brand hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2"
            >
              Log in
            </Link>
          </p>
        </div>
      </div>
    </main>
  );
}
