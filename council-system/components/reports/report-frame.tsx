import Link from "next/link";

const TABS = [
  ["financial", "Financial", "/reports/financial"],
  ["unpaid", "Unpaid", "/reports/unpaid"],
  ["attendance", "Attendance", "/reports"],
  ["wrap-up", "Wrap-up", "/reports/wrap-up"],
] as const;
export type ReportTab = (typeof TABS)[number][0];

// Switch between the reports. Attendance lists the semester's events to pick from.
export function ReportTabs({ current }: { current: ReportTab }) {
  return (
    <nav aria-label="Reports" className="flex w-full gap-1 overflow-x-auto rounded-[14px] bg-muted p-1 sm:w-auto print:hidden">
      {TABS.map(([k, label, href]) => (
        <Link
          key={k}
          href={href}
          aria-current={k === current ? "page" : undefined}
          className="flex h-10 flex-1 items-center justify-center rounded-[10px] px-2 text-sm sm:px-3.5 font-bold whitespace-nowrap text-muted-foreground sm:flex-none aria-[current=page]:bg-card aria-[current=page]:text-foreground aria-[current=page]:shadow-[0_1px_3px_rgb(20_23_31/0.12)]"
        >
          {label}
        </Link>
      ))}
    </nav>
  );
}

// A report on screen: tabs and actions above, the report itself on a white A4-like sheet.
// The sheet stays white at night (it is what prints): scheme-light makes every token inside it, buttons
// included, resolve to its light value. It drops its frame when printed.
export function ReportFrame({ current, actions, extra, children }: {
  current: ReportTab;
  actions?: React.ReactNode; // export / print pills
  extra?: React.ReactNode; // a second row: semester chips, a link back to the event
  children: React.ReactNode;
}) {
  return (
    <div className="mx-auto grid max-w-4xl grid-cols-1 gap-4 print:block">
      <div className="flex flex-wrap items-center justify-between gap-2 print:hidden">
        <ReportTabs current={current} />
        {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
      </div>
      {extra && <div className="flex min-w-0 flex-wrap items-center gap-2 *:max-w-full print:hidden">{extra}</div>}
      <article className="grid min-w-0 grid-cols-1 rounded-md bg-white scheme-light px-4 py-6 text-neutral-900 shadow-[0_10px_30px_-12px_rgb(20_23_31/0.35)] sm:px-9 sm:py-9 print:block print:rounded-none print:p-0 print:shadow-none">
        {children}
      </article>
    </div>
  );
}
