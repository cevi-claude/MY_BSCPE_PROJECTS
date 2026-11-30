import { formatPeso } from "@/lib/format";

// Single-series magnitude chart: one hue (brand), value labeled on every bar, so no legend or tooltip
// is needed. ponytail: plain CSS bars. Reach for Recharts when a time-series chart arrives.
export function CategoryBars({ title, data }: { title: string; data: { label: string; cents: number }[] }) {
  const max = Math.max(...data.map((d) => d.cents), 1);
  return (
    <figure className="grid gap-3 rounded-lg border p-4">
      <figcaption className="text-sm font-medium">{title}</figcaption>
      <dl className="grid gap-2">
        {data.map((d) => (
          <div key={d.label} className="grid grid-cols-[7rem_1fr_auto] items-center gap-3 text-sm">
            <dt className="text-muted-foreground">{d.label}</dt>
            <dd className="h-3 rounded-r bg-muted">
              <div className="h-full rounded-r bg-primary" style={{ width: `${(d.cents / max) * 100}%` }} />
            </dd>
            <dd className="text-right tabular-nums">{formatPeso(d.cents)}</dd>
          </div>
        ))}
      </dl>
    </figure>
  );
}
