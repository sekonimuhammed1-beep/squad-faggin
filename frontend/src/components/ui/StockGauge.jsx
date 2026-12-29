// Shelf gauge: how full the shelf is, with a tick at the reorder level.
export default function StockGauge({ stock, reorderLevel }) {
  const max = Math.max(reorderLevel * 3, stock, 1);
  const fill = stock <= reorderLevel ? 'bg-warning' : 'bg-success';
  return (
    <div role="img" aria-label={`${stock} in stock, reorder at ${reorderLevel}`} className="relative mt-1.5 h-1.5 w-28 rounded-full bg-silver">
      <div className={`h-full rounded-full ${fill}`} style={{ width: `${(Math.max(stock, 0) / max) * 100}%` }} />
      {reorderLevel > 0 && <span className="absolute -top-1 h-3.5 w-0.5 bg-muted" style={{ left: `${(reorderLevel / max) * 100}%` }} />}
    </div>
  );
}
