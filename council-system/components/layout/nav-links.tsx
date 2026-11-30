"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { Ellipsis, LogOut, X } from "lucide-react";
import { signOut } from "@/app/(auth)/actions";
import type { Role } from "@/lib/auth";
import { NAV_GROUPS, canSee, isActive, tabsFor } from "./nav-items";

// Desktop sidebar links, grouped. Colours come from the brand tokens, so any council colour reads well.
export function SidebarLinks({ role }: { role: Role }) {
  const pathname = usePathname();
  return (
    <nav aria-label="Main" className="flex flex-col gap-0.5">
      {NAV_GROUPS.map((g) => {
        const items = g.items.filter((i) => canSee(i, role));
        if (!items.length) return null;
        return (
          <div key={g.title ?? "top"} className="flex flex-col gap-0.5">
            {g.title && <p className="px-3 pt-4 pb-1 text-xs font-semibold opacity-70">{g.title}</p>}
            {items.map(({ href, label, icon: Icon }) => (
              <Link
                key={href}
                href={href}
                aria-current={isActive(pathname, href) ? "page" : undefined}
                className="flex items-center gap-3 rounded-lg px-3 py-2 text-sm opacity-90 hover:bg-current/10 hover:opacity-100 aria-[current=page]:bg-current/15 aria-[current=page]:font-semibold aria-[current=page]:opacity-100"
              >
                <Icon className="size-[18px]" aria-hidden />
                {label}
              </Link>
            ))}
          </div>
        );
      })}
    </nav>
  );
}

// Phone: fixed bottom tab bar + a "More" sheet with every page this role can open, and sign out.
export function BottomNav({ role }: { role: Role }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const tabs = tabsFor(role);
  const tabClass =
    "flex min-h-14 flex-col items-center justify-center gap-0.5 text-[11px] font-semibold text-muted-foreground aria-[current=page]:text-brand-strong";

  return (
    <>
      {open && (
        <div className="fixed inset-0 z-40 bg-black/30 md:hidden print:hidden" onClick={() => setOpen(false)}>
          <div
            role="dialog"
            aria-label="All pages"
            className="absolute inset-x-0 bottom-0 max-h-[80svh] overflow-y-auto rounded-t-3xl bg-background p-4 pb-[calc(env(safe-area-inset-bottom)+5rem)]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-2 flex items-center justify-between">
              <p className="font-bold">All pages</p>
              <button type="button" onClick={() => setOpen(false)} className="grid size-11 place-items-center rounded-full hover:bg-muted" aria-label="Close">
                <X className="size-5" />
              </button>
            </div>
            {NAV_GROUPS.map((g) => {
              const items = g.items.filter((i) => canSee(i, role));
              if (!items.length) return null;
              return (
                <div key={g.title ?? "top"} className="mb-2">
                  {g.title && <p className="px-1 pt-2 pb-1 text-xs font-semibold text-muted-foreground">{g.title}</p>}
                  <div className="grid grid-cols-3 gap-2">
                    {items.map(({ href, label, icon: Icon }) => (
                      <Link
                        key={href}
                        href={href}
                        onClick={() => setOpen(false)}
                        aria-current={isActive(pathname, href) ? "page" : undefined}
                        className="flex min-h-20 flex-col items-center justify-center gap-1.5 rounded-2xl bg-surface p-2 text-center text-xs font-semibold aria-[current=page]:bg-brand-soft aria-[current=page]:text-brand-strong"
                      >
                        <Icon className="size-5" aria-hidden />
                        {label}
                      </Link>
                    ))}
                  </div>
                </div>
              );
            })}
            <form action={signOut} className="mt-3">
              <button className="flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl border text-sm font-semibold">
                <LogOut className="size-4" aria-hidden /> Sign out
              </button>
            </form>
          </div>
        </div>
      )}
      <nav
        aria-label="Tabs"
        className="fixed inset-x-0 bottom-0 z-50 grid border-t bg-background pb-[env(safe-area-inset-bottom)] md:hidden print:hidden"
        style={{ gridTemplateColumns: `repeat(${tabs.length + 1}, minmax(0, 1fr))` }}
      >
        {tabs.map(({ href, label, short, icon: Icon }) => (
          <Link key={href} href={href} aria-current={isActive(pathname, href) ? "page" : undefined} className={tabClass}>
            <Icon className="size-[22px]" aria-hidden />
            {short ?? label}
          </Link>
        ))}
        <button type="button" onClick={() => setOpen(true)} className={tabClass} aria-expanded={open}>
          <Ellipsis className="size-[22px]" aria-hidden />
          More
        </button>
      </nav>
    </>
  );
}
