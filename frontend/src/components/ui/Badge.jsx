
const baseClasses = [
  'inline-flex items-center gap-1.5',
  'rounded-full px-2 py-0.5',
  'font-body text-xs font-medium whitespace-nowrap',
].join(' ');

const variantClasses = {
  default: 'bg-silver text-navy',
  success: 'bg-success/10 text-navy ring-1 ring-inset ring-success/30',
  warning: 'bg-warning/10 text-navy ring-1 ring-inset ring-warning/30',
  danger: 'bg-danger/10 text-navy ring-1 ring-inset ring-danger/30',
  info: 'bg-brand/10 text-navy ring-1 ring-inset ring-brand/30',
};

const dotClasses = {
  default: 'bg-navy/50',
  success: 'bg-success',
  warning: 'bg-warning',
  danger: 'bg-danger',
  info: 'bg-brand',
};

export default function Badge({
  variant = 'default',
  dot = false,
  className = '',
  children,
}) {
  const classes = [
    baseClasses,
    variantClasses[variant] || variantClasses.default,
    className,
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <span className={classes}>
      {dot && (
        <span
          aria-hidden="true"
          className={`inline-block h-1.5 w-1.5 rounded-full ${
            dotClasses[variant] || dotClasses.default
          }`}
        />
      )}
      <span>{children}</span>
    </span>
  );
}
