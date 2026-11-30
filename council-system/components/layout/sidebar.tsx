import { LogOut } from "lucide-react";
import { signOut } from "@/app/(auth)/actions";
import { logoUrl, type Org, type Role } from "@/lib/auth";
import { SidebarLinks } from "./nav-links";

function Logos({ org, size = "size-9" }: { org: Org; size?: string }) {
  const logos = [org.primary_logo_path, org.secondary_logo_path].map(logoUrl).filter(Boolean) as string[];
  return (
    <>
      {logos.map((src) => (
        // eslint-disable-next-line @next/next/no-img-element -- small public logos, no optimizer config needed
        <img key={src} src={src} alt="" className={`${size} flex-none rounded-full bg-white object-contain`} />
      ))}
    </>
  );
}

const initials = (name: string) =>
  name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join("") || "?";

// Desktop: brand-coloured column. Text colour (white or dark) is picked from the brand in lib/brand.ts.
export function Sidebar({ org, fullName, role }: { org: Org; fullName: string; role: Role }) {
  return (
    <aside className="hidden w-64 flex-none flex-col gap-4 bg-primary p-4 text-primary-foreground md:flex print:hidden">
      <div className="flex items-center gap-2 px-1">
        <Logos org={org} />
        <div className="min-w-0">
          <p className="truncate font-bold">{org.short_name}</p>
          <p className="truncate text-xs opacity-75">{org.school_name}</p>
        </div>
      </div>
      <SidebarLinks role={role} />
      <div className="mt-auto flex items-center gap-3 border-t border-current/20 px-1 pt-4">
        <span className="grid size-9 flex-none place-items-center rounded-full bg-current/15 text-sm font-bold">{initials(fullName)}</span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold">{fullName}</p>
          <p className="text-xs capitalize opacity-75">{role}</p>
        </div>
        <form action={signOut}>
          <button className="grid size-9 place-items-center rounded-lg hover:bg-current/15" aria-label="Sign out" title="Sign out">
            <LogOut className="size-4" />
          </button>
        </form>
      </div>
    </aside>
  );
}

// Phone: slim brand bar with the logos and org name; navigation lives in the bottom tab bar.
export function MobileTopBar({ org, fullName }: { org: Org; fullName: string }) {
  return (
    <header className="flex items-center gap-2 bg-primary px-4 py-3 text-primary-foreground md:hidden print:hidden">
      <Logos org={org} size="size-8" />
      <div className="min-w-0 flex-1">
        <p className="truncate font-bold leading-tight">{org.short_name}</p>
        <p className="truncate text-xs opacity-75">{org.school_name}</p>
      </div>
      <span className="grid size-9 flex-none place-items-center rounded-full bg-current/15 text-sm font-bold" aria-label={fullName}>
        {initials(fullName)}
      </span>
    </header>
  );
}
