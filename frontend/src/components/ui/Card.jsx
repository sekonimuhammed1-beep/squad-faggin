
export default function Card({ className = '', children, ...rest }) {
  const classes = [
    'bg-white dark:bg-slate-900 rounded-xl border border-silver dark:border-slate-700 shadow-sm dark:shadow-black/20 transition-colors duration-200',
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
