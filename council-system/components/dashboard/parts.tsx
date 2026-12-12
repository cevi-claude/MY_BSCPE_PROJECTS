import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import { formatPeso } from "@/lib/format";

// Building blocks of the dashboard. Brand colours come from CSS tokens set per council (lib/brand.ts).

export function Hero({ label, cents, note, tone = "brand", children }: {
  label: string;
  cents: number;
  note?: React.ReactNode;
  tone?: "brand" | "owed" | "paid";
  children?: React.ReactNode;
}) {
  const bg = {
    brand: "linear-gradient(135deg, var(--primary), var(--brand-deep))",
    owed: "linear-gradient(135deg, var(--owed), #a52a21)", // white text stays above 5:1
    paid: "linear-gradient(135deg, var(--paid), #08603f)",
  }[tone];
  return (
    <section
      style={{ background: bg }}
      className={`relative overflow-hidden rounded-3xl p-5 ${tone === "brand" ? "text-primary-foreground" : "text-white"}`}
    >
      <span aria-hidden className="absolute -top-16 -right-12 size-48 rounded-full bg-current opacity-10" />
      <p className="text-sm font-medium">{label}</p>
      <p className="text-[clamp(2.1rem,9vw,2.75rem)] leading-tight font-extrabold tracking-tight whitespace-nowrap tabular-nums">
        {formatPeso(cents)}
      </p>
      {note && <p className="mt-2 inline-flex items-center gap-1.5 rounded-full border border-current/40 px-3 py-1 text-sm">{note}</p>}
      {children}
    </section>
  );
}

// tone="owed" turns the number red only when there is something owed: ₱0.00 stays calm.
export function Stat({ label, cents, value, tone, href }: { label: string; cents?: number; value?: string; tone?: "owed"; href?: string }) {
  const body = (
    <>
      <p className="text-sm text-muted-foreground">{label}</p>
      <p className={`text-xl font-extrabold whitespace-nowrap tabular-nums ${tone === "owed" && (cents ?? 0) > 0 ? "text-owed" : ""}`}>
        {value ?? formatPeso(cents ?? 0)}
      </p>
    </>
  );
  const cls = "rounded-2xl border bg-card px-4 py-3";
  return href ? <Link href={href} className={`${cls} block hover:border-primary`}>{body}</Link> : <div className={cls}>{body}</div>;
}

export function QuickActions({ items }: { items: { href: string; label: string; icon: LucideIcon }[] }) {
  return (
    <nav aria-label="Quick actions" className="grid grid-cols-4 gap-2 sm:max-w-md">
      {items.map(({ href, label, icon: Icon }) => (
        <Link key={label} href={href} className="flex flex-col items-center gap-1.5 rounded-xl py-1 text-center text-xs font-semibold">
          <span className="grid size-13 place-items-center rounded-2xl bg-brand-soft text-brand-strong">
            <Icon className="size-[22px]" aria-hidden />
          </span>
          {label}
        </Link>
      ))}
    </nav>
  );
}

export function Section({ title, href, linkLabel, id, children }: { title: string; href?: string; linkLabel?: string; id?: string; children: React.ReactNode }) {
  return (
    <section id={id} className="grid scroll-mt-20 gap-2">
      <div className="flex items-baseline justify-between px-0.5">
        <h2 className="text-[17px] font-bold">{title}</h2>
        {href && <Link href={href} className="-my-2 -mr-2 inline-flex min-h-11 items-center px-2 text-sm font-semibold text-brand-strong hover:underline">{linkLabel ?? "See all"}</Link>}
      </div>
      {children}
    </section>
  );
}

export function List({ children, empty }: { children: React.ReactNode; empty?: string }) {
  const hasRows = Array.isArray(children) ? children.length > 0 : !!children;
  return (
    <div className="divide-y overflow-hidden rounded-2xl border bg-card">
      {hasRows ? children : <p className="px-4 py-5 text-center text-sm text-muted-foreground">{empty}</p>}
    </div>
  );
}

export function Row({ icon, title, sub, end }: { icon: React.ReactNode; title: React.ReactNode; sub?: React.ReactNode; end?: React.ReactNode }) {
  return (
    <div className="flex items-center gap-3 px-4 py-3">
      {icon}
      <div className="min-w-0 flex-1">
        {/* Two lines before cutting: on phones the date or name at the end is often what matters. */}
        <p className="line-clamp-2 text-[15px] leading-snug font-semibold break-words">{title}</p>
        {sub && <p className="line-clamp-2 text-sm text-muted-foreground break-words">{sub}</p>}
      </div>
      {end}
    </div>
  );
}

export function IconTile({ icon: Icon, tone = "brand" }: { icon: LucideIcon; tone?: "brand" | "owed" | "paid" }) {
  const cls = { brand: "bg-brand-soft text-brand-strong", owed: "bg-owed-soft text-owed", paid: "bg-paid-soft text-paid" }[tone];
  return (
    <span className={`grid size-10 flex-none place-items-center rounded-xl ${cls}`}>
      <Icon className="size-5" aria-hidden />
    </span>
  );
}

export function Initials({ name }: { name: string }) {
  const s = name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join("");
  return <span aria-hidden className="grid size-10 flex-none place-items-center rounded-xl bg-brand-soft text-sm font-bold text-brand-strong">{s || "?"}</span>;
}

const mon = new Intl.DateTimeFormat("en-PH", { month: "short", timeZone: "Asia/Manila" });
const day = new Intl.DateTimeFormat("en-PH", { day: "numeric", timeZone: "Asia/Manila" });
export function DateTile({ date }: { date: string }) {
  const d = new Date(`${date}T00:00:00+08:00`);
  return (
    <span className="grid w-12 flex-none rounded-xl bg-primary py-1.5 text-center leading-tight text-primary-foreground">
      <span className="text-[11px] font-semibold uppercase">{mon.format(d)}</span>
      <span className="text-xl font-extrabold">{day.format(d)}</span>
    </span>
  );
}

export function Chip({ tone, children }: { tone: "owed" | "paid" | "brand" | "muted"; children: React.ReactNode }) {
  const cls = { owed: "bg-owed-soft text-owed", paid: "bg-paid-soft text-paid", brand: "bg-brand-soft text-brand-strong", muted: "bg-muted text-muted-foreground" }[tone];
  return <span className={`rounded-full px-2.5 py-0.5 text-xs font-bold whitespace-nowrap ${cls}`}>{children}</span>;
}
