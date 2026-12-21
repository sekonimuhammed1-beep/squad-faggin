
const baseClasses = [
  'inline-flex items-center justify-center gap-2',
  'rounded-lg font-heading font-medium whitespace-nowrap select-none',
  'transition-colors duration-150',
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2',
  'disabled:opacity-60 disabled:cursor-not-allowed disabled:pointer-events-none',
].join(' ');

const variantClasses = {
  primary: 'bg-brand text-white hover:bg-brand/90 active:bg-brand/80',
  secondary:
    'bg-white text-navy border border-silver hover:bg-silver/40 active:bg-silver/60',
  ghost: 'bg-transparent text-navy hover:bg-silver/40 active:bg-silver/60',
  danger: 'bg-danger text-white hover:bg-danger/90 active:bg-danger/80',
};

const sizeClasses = {
  sm: 'h-9 px-3 text-sm',
  md: 'h-10 px-4 text-sm',
  lg: 'h-12 px-5 text-base',
};

export default function Button({
  variant = 'primary',
  size = 'md',
  type = 'button',
  disabled = false,
  className = '',
  children,
  ...rest
}) {
  const classes = [
    baseClasses,
    variantClasses[variant] || variantClasses.primary,
    sizeClasses[size] || sizeClasses.md,
    className,
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <button type={type} disabled={disabled} className={classes} {...rest}>
      {children}
    </button>
  );
}
