import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import { X } from "lucide-react";

// Shared page chrome: header and "button that opens a form" panels. The back link lives in the top bar.

export function PageHeader({ eyebrow, title, sub, actions }: {
  eyebrow?: React.ReactNode; // small line above the title: a date, a semester
  title: React.ReactNode;
  sub?: React.ReactNode;
  actions?: React.ReactNode;
}) {
  return (
    <div className="grid gap-1">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          {eyebrow && <p className="text-sm text-muted-foreground">{eyebrow}</p>}
          <h1 className="text-[26px] leading-tight font-extrabold tracking-[-0.02em] text-balance md:text-[30px]">{title}</h1>
          {sub && <p className="text-sm text-muted-foreground">{sub}</p>}
        </div>
        {actions && <div className="flex flex-wrap gap-2 print:hidden">{actions}</div>}
      </div>
    </div>
  );
}

// Pills, 44 px: primary is brand-filled, outline sits on the card colour.
const btn = "inline-flex min-h-11 items-center justify-center gap-2 rounded-full px-[18px] text-sm font-bold whitespace-nowrap";
export const buttonStyles = {
  primary: `${btn} bg-primary text-primary-foreground`,
  soft: `${btn} bg-brand-soft text-brand-strong`,
  outline: `${btn} border border-input bg-card hover:bg-muted`,
};

export function LinkButton({ href, icon: Icon, children, variant = "outline" }: {
  href: string;
  icon?: LucideIcon;
  children: React.ReactNode;
  variant?: keyof typeof buttonStyles;
}) {
  return (
    <Link href={href} className={buttonStyles[variant]}>
      {Icon && <Icon className="size-4" aria-hidden />}
      {children}
    </Link>
  );
}

// A button that opens its form in a native <dialog>: a bottom sheet on phones, a centred 460 px
// dialog on desktop (the .sheet styles in app/globals.css). Invoker commands open and close it, so
// no JS is needed; Escape, the X and a tap on the scrim close it. open: shown inline as a card.
export function Panel({ label, icon: Icon, open, variant = "primary", id, wide = true, children }: {
  label: string;
  icon?: LucideIcon;
  open?: boolean;
  variant?: keyof typeof buttonStyles;
  wide?: boolean; // full-width trigger; false for a pill in the header actions
  id?: string;
  children: React.ReactNode;
}) {
  if (open)
    return (
      <section id={id} className="grid gap-4 rounded-card bg-card p-4 shadow-card sm:p-5 print:hidden">
        <h2 className="flex items-center gap-2 text-[17px] font-bold">
          {Icon && <Icon className="size-4 text-brand-strong" aria-hidden />}
          {label}
        </h2>
        {children}
      </section>
    );
  const dlg = id ?? `panel-${label.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`;
  return (
    <>
      <button type="button" {...{ commandfor: dlg, command: "show-modal" }} className={`${buttonStyles[variant]} ${wide ? "w-full" : ""} print:hidden`}>
        {Icon && <Icon className="size-4" aria-hidden />}
        {label}
      </button>
      <dialog id={dlg} aria-labelledby={`${dlg}-title`} {...{ closedby: "any" }} className="sheet print:hidden">
        <span aria-hidden className="mx-auto mb-3 block h-[5px] w-10 rounded-full bg-input md:hidden" />
        <div className="mb-4 flex items-center justify-between gap-3">
          <h2 id={`${dlg}-title`} className="text-[17px] font-bold">{label}</h2>
          <button type="button" {...{ commandfor: dlg, command: "close" }} aria-label="Close" className="-my-2 -mr-2 grid size-11 flex-none place-items-center rounded-full hover:bg-muted">
            <X className="size-5" aria-hidden />
          </button>
        </div>
        {children}
      </dialog>
    </>
  );
}

// Card for forms and grouped content: 24 px radius, card shadow (none at night).
export function Card({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return <div className={`rounded-card bg-card p-4 shadow-card sm:p-5 ${className}`}>{children}</div>;
}
