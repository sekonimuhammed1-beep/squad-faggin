
export default function Card({ className = '', children, ...rest }) {
  const classes = [
    'bg-white rounded-xl border border-silver shadow-sm',
    className,
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <div className={classes} {...rest}>
      {children}
    </div>
  );
}
