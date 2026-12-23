
import { useId } from 'react';

export default function Checkbox({
  label,
  id,
  error,
  helperText,
  className = '',
  ...rest
}) {
  const autoId = useId();
  const checkboxId = id || autoId;

  const errorId = error ? `${checkboxId}-error` : undefined;
  const helperId = helperText && !error ? `${checkboxId}-helper` : undefined;
  const describedBy = [errorId, helperId].filter(Boolean).join(' ') || undefined;

  const boxClasses = [
    'mt-0.5 h-4 w-4 shrink-0 rounded border',
    'accent-brand',
    'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-1',
    'disabled:opacity-60 disabled:cursor-not-allowed',
    error ? 'border-danger' : 'border-silver',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <div className={`w-full ${className}`}>
      <div className="flex items-start gap-2">
        <input
          id={checkboxId}
          type="checkbox"
          aria-invalid={error ? 'true' : undefined}
          aria-describedby={describedBy}
          className={boxClasses}
          {...rest}
        />
        {label && (
          <label
            htmlFor={checkboxId}
            className="cursor-pointer select-none font-body text-sm text-navy"
          >
            {label}
          </label>
        )}
      </div>

      {error ? (
        <p id={errorId} className="mt-1.5 font-body text-xs text-danger">
          {error}
        </p>
      ) : helperText ? (
        <p id={helperId} className="mt-1.5 font-body text-xs text-muted">
          {helperText}
        </p>
      ) : null}
    </div>
  );
}
