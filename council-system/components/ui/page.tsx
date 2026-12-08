import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import { ChevronLeft } from "lucide-react";

// Shared page chrome for the redesign: header, back link, and "button that opens a form" panels.

export function PageHeader({ title, sub, back, actions }: {
  title: React.ReactNode;
  sub?: React.ReactNode;
  back?: { href: string; label: string };
  actions?: React.ReactNode;
}) {
  return (
    <div className="grid gap-1">
      {back && (
        <Link href={back.href} className="-my-3 inline-flex min-h-11 w-fit items-center gap-1 text-sm font-semibold text-brand-strong print:hidden">
          <ChevronLeft className="size-4" aria-hidden /> {back.label}
        </Link>
      )}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-2xl leading-tight font-extrabold tracking-tight text-balance">{title}</h1>
          {sub && <p className="text-sm text-muted-foreground">{sub}</p>}
        </div>
        {actions && <div className="flex flex-wrap gap-2 print:hidden">{actions}</div>}
      </div>
    </div>
  );
}

const btn = "inline-flex min-h-11 items-center justify-center gap-2 rounded-xl px-4 text-sm font-bold whitespace-nowrap";
export const buttonStyles = {
  primary: `${btn} bg-primary text-primary-foreground`,
  soft: `${btn} bg-brand-soft text-brand-strong`,
  outline: `${btn} border bg-card`,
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

// A real-looking button that opens its form below (native <details>: works without JS).
export function Panel({ label, icon: Icon, open, variant = "primary", id, children }: {
  label: string;
  icon?: LucideIcon;
  open?: boolean;
  variant?: "primary" | "soft";
  id?: string;
  children: React.ReactNode;
}) {
  return (
    <details id={id} open={open} className="group rounded-2xl border bg-card open:p-4 print:hidden">
      <summary className={`${buttonStyles[variant]} w-full cursor-pointer list-none group-open:mb-4 [&::-webkit-details-marker]:hidden`}>
        {Icon && <Icon className="size-4" aria-hidden />}
        {label}
      </summary>
      {children}
    </details>
  );
}

// White rounded card used for forms and grouped content.
export function Card({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return <div className={`rounded-2xl border bg-card p-4 ${className}`}>{children}</div>;
}
