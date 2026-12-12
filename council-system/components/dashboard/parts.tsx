import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import { CountUp } from "@/components/ui/count-up";

// Building blocks of the dashboard. Brand colours come from CSS tokens set per council (lib/brand.ts).

export function Hero({ label, cents, note, tone = "brand", children }: {
  label: string;
  cents: number;
  note?: React.ReactNode;
  tone?: "brand" | "owed" | "paid";
  children?: React.ReactNode;
}) {
  // Brand: the hero gradient. Owed and paid: their soft backgrounds, so a balance reads as status.
  const cls = {
    brand: "bg-(image:--hero) text-primary-foreground shadow-hero",
    owed: "bg-owed-soft text-owed",
    paid: "bg-paid-soft text-paid",
  }[tone];
  return (
    <section className={`relative overflow-hidden rounded-hero p-6 ${cls}`}>
      <p className="text-sm font-medium opacity-85">{label}</p>
      <p className="text-[clamp(2.1rem,11vw,2.625rem)] leading-[1.05] font-extrabold tracking-[-0.035em] whitespace-nowrap tabular-nums md:text-[46px]">
        <CountUp cents={cents} />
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
        {value ?? <CountUp cents={cents ?? 0} />}
      </p>
    </>
  );
  const cls = "rounded-tile bg-card p-4 shadow-card";
  return href ? <Link href={href} className={`${cls} block hover:ring-2 hover:ring-brand-soft`}>{body}</Link> : <div className={cls}>{body}</div>;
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
    <div className="divide-y overflow-hidden rounded-card bg-card shadow-card">
      {hasRows ? children : <p className="px-4 py-5 text-center text-sm text-muted-foreground">{empty}</p>}
    </div>
  );
}

export function Row({ icon, title, sub, end }: { icon: React.ReactNode; title: React.ReactNode; sub?: React.ReactNode; end?: React.ReactNode }) {
  return (
    // flex-wrap: an in-place confirm in the end slot drops to its own line under the row.
    <div className="flex flex-wrap items-center gap-3 px-4 py-3">
      {icon}
      <div className="min-w-0 flex-1">
        {/* Two lines before cutting: on phones the date or name at the end is often what matters. */}
        <p className="line-clamp-2 text-[15px] leading-snug font-semibold break-words">{title}</p>
        {sub && <p className="line-clamp-2 text-[13px] text-muted-foreground break-words">{sub}</p>}
      </div>
      {end}
    </div>
  );
}

export function IconTile({ icon: Icon, tone = "brand" }: { icon: LucideIcon; tone?: "brand" | "owed" | "paid" | "warn" }) {
  const cls = { brand: "bg-brand-soft text-brand-strong", owed: "bg-owed-soft text-owed", paid: "bg-paid-soft text-paid", warn: "bg-warn-soft text-warn" }[tone];
  return (
    <span className={`grid size-10 flex-none place-items-center rounded-xl ${cls}`}>
      <Icon className="size-5" aria-hidden />
    </span>
  );
}

export function Initials({ name }: { name: string }) {
  const s = name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join("");
  return <span aria-hidden className="grid size-10 flex-none place-items-center rounded-full bg-brand-soft text-sm font-bold text-brand-strong">{s || "?"}</span>;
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

export function Chip({ tone, children }: { tone: "owed" | "paid" | "warn" | "brand" | "muted"; children: React.ReactNode }) {
  const cls = {
    owed: "bg-owed-soft text-owed",
    paid: "bg-paid-soft text-paid",
    warn: "bg-warn-soft text-warn",
    brand: "bg-brand-soft text-brand-strong",
    muted: "bg-muted text-muted-foreground",
  }[tone];
  return <span className={`rounded-full px-2.5 py-[3px] text-xs font-bold whitespace-nowrap ${cls}`}>{children}</span>;
}
