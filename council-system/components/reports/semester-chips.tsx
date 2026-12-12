import Link from "next/link";

// Pick a semester for a report. Links keep the current path and set ?semester=.
export function SemesterChips({ path, semesters, current }: { path: string; semesters: { id: string; name: string }[]; current: string }) {
  return (
    <>
      {semesters.map((s) => (
        <Link
          key={s.id}
          href={`${path}?semester=${s.id}`}
          aria-current={s.id === current ? "page" : undefined}
          className="inline-flex min-h-11 items-center rounded-full border border-input bg-card px-4 text-sm font-semibold aria-[current=page]:border-primary aria-[current=page]:bg-primary aria-[current=page]:text-primary-foreground"
        >
          {s.name}
        </Link>
      ))}
    </>
  );
}
