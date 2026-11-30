// Shown instantly on navigation while the next page's data loads (sidebar stays put).
export default function Loading() {
  return (
    <div className="grid max-w-5xl animate-pulse gap-4" aria-busy="true" aria-label="Loading">
      <div className="h-8 w-48 rounded bg-muted" />
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="h-24 rounded-lg bg-muted" />
        ))}
      </div>
      <div className="h-64 rounded-lg bg-muted" />
    </div>
  );
}
