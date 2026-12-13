import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import { CountUp } from "@/components/ui/count-up";

// Building blocks of the dashboard. Brand colours come from CSS tokens set per council (lib/brand.ts).

// School seal as a faint watermark in a card's bottom-right corner. The card needs relative + isolate.
// Light cards: multiply drops a white logo background. Dark cards (onDark): invert + screen does the same and
// draws the seal light. ponytail: a logo on a dark background would show as a faint square.
export function Seal({ src, onDark }: { src?: string | null; onDark?: boolean }) {
  if (!src) return null;
  // Soft status cards turn dark at night, so they switch to the light seal too.
  const blend = onDark
    ? "opacity-20 invert mix-blend-screen"
    : "opacity-10 mix-blend-multiply dark:opacity-15 dark:invert dark:mix-blend-screen";
  // eslint-disable-next-line @next/next/no-img-element -- public logo from storage
  return <img src={src} alt="" aria-hidden className={`pointer-events-none absolute -right-12 -bottom-14 -z-10 size-56 object-contain grayscale ${blend}`} />;
}

export function Hero({ label, tag, cents, note, tone = "brand", seal, children }: {
  label: string;
  tag?: string; // small mono label on the right, e.g. the semester
  cents: number;
  note?: React.ReactNode;
  tone?: "brand" | "owed" | "paid";
  seal?: string | null; // school logo, shown as a watermark
  children?: React.ReactNode;
}) {
  // Brand: the hero gradient. Owed and paid: their soft backgrounds, so a balance reads as status.
  const cls = {
    brand: "bg-(image:--hero) text-primary-foreground shadow-hero",
    owed: "bg-owed-soft text-owed",
    paid: "bg-paid-soft text-paid",
  }[tone];
  return (
    <section className={`relative isolate overflow-hidden rounded-hero p-6 ${cls}`}>
      <Seal src={seal} onDark={tone === "brand"} />
      <div className="flex items-start justify-between gap-3">
        <p className="text-sm font-medium opacity-85">{label}</p>
        {tag && <p className="truncate font-mono text-[11px] font-medium uppercase opacity-70">{tag}</p>}
      </div>
      <p className="text-[clamp(2.1rem,11vw,2.625rem)] leading-[1.05] font-extrabold tracking-[-0.035em] whitespace-nowrap tabular-nums md:text-[46px]">
        <CountUp cents={cents} />
      </p>
      {note && <p className="mt-1 flex items-center gap-1.5 text-[13px] opacity-80">{note}</p>}
      {children}
    </section>
  );
}

// KPI tile: label, figure, one line of context. tone="owed" fills it with the owed colours only when
// something is owed (₱0.00 stays calm); "brand" uses the tint. mono: OR numbers and similar.
export function Stat({ label, cents, value, sub, tone, mono, href }: {
  label: string;
  cents?: number;
  value?: string;
  sub?: React.ReactNode;
  tone?: "owed" | "brand";
  mono?: boolean;
  href?: string;
}) {
  const owed = tone === "owed" && (cents ?? 0) > 0;
  const fill = owed ? "bg-owed-soft text-owed" : tone === "brand" ? "bg-brand-soft text-brand-strong" : "bg-card shadow-card";
  const soft = owed || tone === "brand" ? "" : "text-muted-foreground";
  const body = (
    <>
      <p className={mono ? "font-mono text-[10px] font-semibold tracking-[.08em] text-faint uppercase" : `text-[13px] font-bold ${soft}`}>{label}</p>
      <p className={mono ? "font-mono text-[26px] leading-tight font-semibold" : "text-[22px] leading-tight font-extrabold tracking-[-0.02em] whitespace-nowrap tabular-nums"}>
        {value ?? <CountUp cents={cents ?? 0} />}
      </p>
      {sub && <p className={`truncate text-xs ${soft}`}>{sub}</p>}
    </>
  );
  const cls = `flex min-w-0 flex-col justify-between gap-2.5 rounded-[22px] p-4 ${fill}`;
  return href ? <Link href={href} className={`${cls} hover:ring-2 hover:ring-brand-soft`}>{body}</Link> : <div className={cls}>{body}</div>;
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

export function Initials({ name, size = "md" }: { name: string; size?: "md" | "lg" }) {
  const s = name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join("");
  const dim = size === "lg" ? "size-16 text-[22px] font-extrabold" : "size-10 text-[13px] font-bold";
  return <span aria-hidden className={`grid flex-none place-items-center rounded-full bg-brand-soft text-brand-strong ${dim}`}>{s || "?"}</span>;
}

const mon = new Intl.DateTimeFormat("en-PH", { month: "short", timeZone: "Asia/Manila" });
const day = new Intl.DateTimeFormat("en-PH", { day: "numeric", timeZone: "Asia/Manila" });
export function DateTile({ date }: { date: string }) {
  const d = new Date(`${date}T00:00:00+08:00`);
  return (
    <span className="grid h-[52px] w-12 flex-none content-center gap-0.5 rounded-xl bg-brand-soft text-center leading-none text-brand-strong">
      <span className="text-[11px] font-bold uppercase">{mon.format(d)}</span>
      <span className="text-[19px] font-extrabold">{day.format(d)}</span>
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
