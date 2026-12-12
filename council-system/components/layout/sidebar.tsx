import type { Org, Role } from "@/lib/auth";
import { LogoTile, SidebarLinks } from "./nav-links";

// Desktop: 236 px white column with the council's logo and serif name, grouped links (sign out is in the top bar).
export function Sidebar({ org, logo, role, due }: { org: Org; logo: string | null; role: Role; due: number }) {
  return (
    <aside className="sticky top-0 hidden h-svh w-[236px] flex-none flex-col gap-2 overflow-y-auto border-r bg-card px-3 py-4 [scrollbar-width:thin] md:flex print:hidden">
      <div className="flex items-center gap-2.5 px-2 pb-2">
        <LogoTile logo={logo} short={org.short_name} size="lg" />
        <div className="min-w-0">
          <p className="font-serif text-sm leading-tight font-bold text-brand-strong">{org.name}</p>
          <p className="truncate text-[11px] text-muted-foreground">{org.school_name}</p>
        </div>
      </div>
      <SidebarLinks role={role} due={due} />
    </aside>
  );
}
