"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { ChevronLeft, Ellipsis, LogOut, Search } from "lucide-react";
import { signOut } from "@/app/(auth)/actions";
import type { Role } from "@/lib/auth";
import { NAV_GROUPS, backFor, canSee, isActive, tabsFor } from "./nav-items";
import { NightToggle } from "./night-toggle";
import { SearchDialog, SearchPill } from "./search-dialog";

const glass = "bg-glass backdrop-blur-[16px] backdrop-saturate-[1.4]";

export type Me = { name: string; initials: string; position: string };

// The council's logo on a tile; the short name on a brand tile when there is no logo.
export function LogoTile({ logo, short, size }: { logo: string | null; short: string; size: "md" | "lg" }) {
  const box = size === "lg" ? "size-[38px] rounded-xl" : "size-9 rounded-[11px]";
  // eslint-disable-next-line @next/next/no-img-element -- small public logo, no optimizer config needed
  if (logo) return <img src={logo} alt="" className={`${box} flex-none bg-white object-contain`} />;
  return (
    <span aria-hidden className={`${box} grid flex-none place-items-center bg-primary font-mono text-[10px] font-semibold text-primary-foreground`}>
      {short.slice(0, 4)}
    </span>
  );
}

const Avatar = ({ me }: { me: Me }) => (
  <span aria-hidden className="grid size-10 flex-none place-items-center rounded-full bg-brand-soft text-sm font-bold text-brand-strong">
    {me.initials}
  </span>
);

// Desktop sidebar links, grouped. Active: tint background, brand text and a dot.
export function SidebarLinks({ role, due }: { role: Role; due: number }) {
  const pathname = usePathname();
  return (
    <nav aria-label="Main" className="flex flex-col gap-2">
      {NAV_GROUPS.map((g) => {
        const items = g.items.filter((i) => canSee(i, role));
        if (!items.length) return null;
        return (
          <div key={g.title} className="flex flex-col gap-px">
            <p className="px-3 pt-1 pb-0.5 text-[11px] font-bold tracking-[.06em] text-faint uppercase">{g.title}</p>
            {items.map(({ href, label, icon: Icon }) => (
              <Link
                key={href}
                href={href}
                aria-current={isActive(pathname, href) ? "page" : undefined}
                className="group flex h-9 items-center gap-2.5 rounded-xl px-3 text-sm text-ink-2 hover:bg-muted aria-[current=page]:bg-brand-soft aria-[current=page]:font-semibold aria-[current=page]:text-brand-strong"
              >
                <span aria-hidden className="size-1.5 flex-none rounded-full group-aria-[current=page]:bg-current" />
                <Icon className="size-[18px] flex-none" aria-hidden />
                <span className="flex-1">{label}</span>
                {href === "/reminders" && due > 0 && (
                  <span className="text-[11px] font-extrabold text-owed" aria-label={`${due} due`}>{due}</span>
                )}
              </Link>
            ))}
          </div>
        );
      })}
    </nav>
  );
}

// Glass top bars. Phone: logo (or a back chevron on sub-pages), council name, avatar.
// Desktop: back pill on sub-pages, the active semester, and who is signed in.
export function TopBar({ logo, short, me, semester, canSeeSemesters, role }: {
  role: Role;
  logo: string | null;
  short: string;
  me: Me;
  semester: string | null;
  canSeeSemesters: boolean;
}) {
  const back = backFor(usePathname());
  const [searching, setSearching] = useState(false);
  const semClass = "inline-flex h-[42px] items-center rounded-full bg-brand-soft px-3.5 text-[13px] font-bold text-brand-strong";
  return (
    <>
      <header className={`sticky top-0 z-30 flex items-center gap-2.5 border-b px-4 py-3 md:hidden print:hidden ${glass}`}>
        {back ? (
          <Link href={back.href} aria-label={`Back to ${back.label}`} className="-my-1 -ml-2 grid size-11 flex-none place-items-center rounded-full text-brand-strong">
            <ChevronLeft className="size-6" aria-hidden />
          </Link>
        ) : (
          <LogoTile logo={logo} short={short} size="md" />
        )}
        <div className="min-w-0 flex-1">
          <p className="truncate font-serif text-[10px] tracking-[.12em] text-muted-foreground uppercase">
            {me.position}
            {semester && ` · ${semester}`}
          </p>
          <p className="truncate font-serif text-base leading-tight font-bold text-brand-strong">{short}</p>
        </div>
        <button type="button" onClick={() => setSearching(true)} aria-label="Search" className="grid size-11 flex-none place-items-center rounded-full text-muted-foreground hover:bg-muted">
          <Search className="size-5" aria-hidden />
        </button>
        <Avatar me={me} />
      </header>

      <header className={`sticky top-0 z-30 hidden h-[68px] flex-none items-center gap-3.5 border-b px-7 md:flex print:hidden ${glass}`}>
        {back && (
          <Link href={back.href} className="inline-flex h-10 items-center gap-1 rounded-full border border-input bg-card px-3.5 text-sm font-bold">
            <ChevronLeft className="size-4" aria-hidden /> {back.label}
          </Link>
        )}
        <SearchPill onOpen={() => setSearching(true)} />
        <div className="flex-1" />
        {semester && (canSeeSemesters ? <Link href="/semesters" className={semClass}>{semester}</Link> : <span className={semClass}>{semester}</span>)}
        <div className="flex items-center gap-2.5">
          <Avatar me={me} />
          <div>
            <p className="text-sm leading-tight font-bold">{me.name}</p>
            <p className="text-xs text-muted-foreground">{me.position}</p>
          </div>
          <NightToggle className="grid size-10 place-items-center rounded-full text-muted-foreground hover:bg-muted" />
          <form action={signOut}>
            <button className="grid size-10 place-items-center rounded-full text-muted-foreground hover:bg-muted" aria-label="Sign out" title="Sign out">
              <LogOut className="size-[18px]" aria-hidden />
            </button>
          </form>
        </div>
      </header>
      <SearchDialog role={role} open={searching} setOpen={setSearching} />
    </>
  );
}

// Phone: floating glass tab bar, and a "More" bottom sheet with every other page and sign out.
export function BottomNav({ role }: { role: Role }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const tabs = tabsFor(role);
  const onTab = tabs.some((t) => isActive(pathname, t.href));
  const rest = NAV_GROUPS.flatMap((g) => g.items).filter((i) => canSee(i, role) && !tabs.includes(i));
  const tabClass =
    "flex h-13 flex-1 flex-col items-center justify-center gap-[3px] rounded-[18px] text-[11px] font-bold text-muted-foreground aria-[current=page]:bg-primary aria-[current=page]:text-primary-foreground";

  useEffect(() => {
    if (!open) return;
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("keydown", esc);
    return () => document.removeEventListener("keydown", esc);
  }, [open]);

  return (
    <>
      {open && (
        <div className="fixed inset-0 z-[60] bg-scrim animate-in fade-in md:hidden print:hidden" onClick={() => setOpen(false)}>
          <div
            role="dialog"
            aria-modal="true"
            aria-label="More pages"
            className="absolute inset-x-0 bottom-0 flex max-h-[85svh] flex-col gap-1.5 overflow-y-auto rounded-t-[28px] bg-card px-4 pt-2.5 pb-[calc(env(safe-area-inset-bottom)+28px)] duration-[380ms] ease-out animate-in slide-in-from-bottom"
            onClick={(e) => e.stopPropagation()}
          >
            <span aria-hidden className="mb-2 h-[5px] w-10 self-center rounded-full bg-input" />
            <div className="grid grid-cols-3 gap-2">
              {rest.map(({ href, label, icon: Icon }) => (
                <Link
                  key={href}
                  href={href}
                  onClick={() => setOpen(false)}
                  aria-current={isActive(pathname, href) ? "page" : undefined}
                  className="flex h-[76px] flex-col items-center justify-center gap-1.5 rounded-[18px] bg-muted p-2 text-center text-xs font-bold aria-[current=page]:bg-brand-soft aria-[current=page]:text-brand-strong"
                >
                  <Icon className="size-5 text-brand-strong" aria-hidden />
                  {label}
                </Link>
              ))}
            </div>
            <NightToggle label className="mt-2 flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-muted text-sm font-bold" />
            <form action={signOut}>
              <button className="flex h-12 w-full items-center justify-center gap-2 rounded-2xl border border-input text-sm font-bold">
                <LogOut className="size-4" aria-hidden /> Sign out
              </button>
            </form>
          </div>
        </div>
      )}
      <nav
        aria-label="Tabs"
        className={`fixed inset-x-3 bottom-[calc(env(safe-area-inset-bottom)+12px)] z-50 flex rounded-3xl p-1.5 shadow-[0_10px_30px_-10px_rgba(20,23,31,.3)] ring-1 ring-border md:hidden print:hidden ${glass}`}
      >
        {tabs.map(({ href, label, short, icon: Icon }) => (
          <Link key={href} href={href} aria-current={isActive(pathname, href) ? "page" : undefined} className={tabClass}>
            <Icon className="size-5" aria-hidden />
            {short ?? label}
          </Link>
        ))}
        <button type="button" onClick={() => setOpen(true)} className={tabClass} aria-expanded={open} aria-current={onTab ? undefined : "page"}>
          <Ellipsis className="size-5" aria-hidden />
          More
        </button>
      </nav>
    </>
  );
}
