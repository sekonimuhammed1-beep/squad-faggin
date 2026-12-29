
import { useId } from 'react';

export default function Input({
  label,
  id,
  error,
  helperText,
  trailing,
  className = '',
  ...rest
}) {
  const autoId = useId();
  const inputId = id || autoId;

  const errorId = error ? `${inputId}-error` : undefined;
  const helperId = helperText && !error ? `${inputId}-helper` : undefined;
  const describedBy = [errorId, helperId].filter(Boolean).join(' ') || undefined;

  const inputClasses = [
    'w-full rounded-lg border bg-white font-body text-sm text-navy',
    'h-10 px-3 placeholder:text-muted/60',
    'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-1',
    'disabled:cursor-not-allowed disabled:opacity-60',
    'dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100',
    'dark:placeholder:text-slate-500 dark:focus-visible:ring-offset-slate-900',
    error
      ? 'border-danger focus-visible:ring-danger'
      : 'border-silver dark:border-slate-700',
    trailing ? 'pr-10' : '',
    className,
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <div className="w-full">
      {label && (
        <label
          htmlFor={inputId}
          className="mb-1.5 block font-body text-sm font-medium text-navy dark:text-slate-200"
        >
          {label}
        </label>
      )}

      <div className="relative">
        <input
          {...rest}
          id={inputId}
          aria-invalid={error ? 'true' : undefined}
          aria-describedby={describedBy}
          className={inputClasses}
        />

        {trailing && (
          <div className="absolute inset-y-0 right-0 flex items-center pr-2">
            {trailing}
          </div>
        )}
      </div>

      {error ? (
        <p id={errorId} className="mt-1.5 font-body text-xs text-danger">
          {error}
        </p>
      ) : helperText ? (
        <p id={helperId} className="mt-1.5 font-body text-xs text-muted dark:text-slate-400">
          {helperText}
        </p>
      ) : null}
    </div>
  );
}
