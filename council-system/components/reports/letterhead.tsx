import { logoUrl, type Org } from "@/lib/auth";

const generated = () =>
  new Intl.DateTimeFormat("en-PH", { dateStyle: "long", timeStyle: "short", timeZone: "Asia/Manila" }).format(new Date());

// Report header: school logo · school, address, org, title · department logo.
type HeadOrg = Pick<Org, "name" | "school_name" | "address" | "primary_logo_path" | "secondary_logo_path">;

export function Letterhead({ org, title, subtitle, stamp = true }: { org: HeadOrg; title: string; subtitle?: string; stamp?: boolean }) {
  const logo = (path: string | null) =>
    path ? (
      // eslint-disable-next-line @next/next/no-img-element -- small public logo; must print reliably
      <img src={logoUrl(path)!} alt="" className="size-14 object-contain sm:size-20 print:size-[70px]" />
    ) : (
      <div className="size-14 sm:size-20" />
    );
  return (
    <header className="mb-5 flex items-center justify-center gap-3 border-b-[3px] sm:gap-5 border-primary pb-4 text-center">
      {logo(org.primary_logo_path)}
      <div className="text-primary">
        <p className="text-sm font-bold uppercase tracking-wide">{org.school_name}</p>
        {org.address && <p className="text-[11px] text-neutral-600">{org.address}</p>}
        <p className="text-lg font-extrabold">{org.name}</p>
        <p className="text-sm font-semibold">{title}</p>
        {subtitle && <p className="text-xs font-medium">{subtitle}</p>}
        {stamp && <p className="text-[10px] text-neutral-500">Generated {generated()}</p>}
      </div>
      {logo(org.secondary_logo_path)}
    </header>
  );
}

export function Signatures({ people }: { people: { role: string; name?: string | null }[] }) {
  return (
    <div className="mt-12 grid break-inside-avoid grid-cols-3 gap-8 text-center text-xs">
      {people.map((p) => (
        <div key={p.role}>
          <p className="h-10 content-end font-semibold uppercase">{p.name ?? ""}</p>
          <p className="border-t border-neutral-800 pt-1 font-semibold">{p.role}</p>
        </div>
      ))}
    </div>
  );
}

// Section heading + table styling shared by every report.
export const reportTable = "w-full border-collapse text-xs [&_td]:border [&_td]:border-neutral-300 [&_td]:px-3 [&_td]:py-1.5 [&_th]:bg-primary [&_th]:px-3 [&_th]:py-1.5 [&_th]:text-left [&_th]:text-[10px] [&_th]:uppercase [&_th]:tracking-wide [&_th]:text-primary-foreground";

export function ReportSection({ title, actions, children }: { title: string; actions?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className="mt-5 grid gap-2">
      <div className="flex items-end justify-between gap-2 border-b-2 border-primary pb-1">
        <h2 className="text-sm font-bold text-primary">{title}</h2>
        {actions}
      </div>
      {/* On a phone a wide table scrolls by itself instead of widening the page. */}
      <div className="overflow-x-auto print:overflow-visible">{children}</div>
    </section>
  );
}
