import { signOut } from "@/app/(auth)/actions";
import { logoUrl, type Org, type Role } from "@/lib/auth";
import { NavLinks } from "./nav-links";

function SignOut({ className = "" }: { className?: string }) {
  return (
    <form action={signOut} className={className}>
      <button className="text-xs underline underline-offset-4 opacity-90 hover:opacity-100">Sign out</button>
    </form>
  );
}

// Desktop: left column. Phone: compact top bar (org + sign out) over a scrollable nav row.
export function Sidebar({ org, fullName, role }: { org: Org; fullName: string; role: Role }) {
  const logos = [org.primary_logo_path, org.secondary_logo_path].map(logoUrl).filter(Boolean) as string[];

  return (
    <aside className="flex flex-col gap-3 bg-primary p-4 text-primary-foreground md:w-60 md:shrink-0 md:gap-6 print:hidden">
      <div className="flex items-center gap-2">
        {logos.map((src) => (
          // eslint-disable-next-line @next/next/no-img-element -- small public logos, no optimizer config needed
          <img key={src} src={src} alt="" className="size-9 rounded-full bg-white object-contain" />
        ))}
        <div className="min-w-0 flex-1">
          <p className="truncate font-semibold">{org.short_name}</p>
          <p className="truncate text-xs opacity-75">{org.school_name}</p>
        </div>
        <SignOut className="md:hidden" />
      </div>

      <NavLinks role={role} />

      <div className="mt-auto hidden border-t border-white/20 pt-4 text-sm md:block">
        <p className="truncate">{fullName}</p>
        <p className="text-xs capitalize opacity-75">{role}</p>
        <SignOut className="mt-2" />
      </div>
    </aside>
  );
}
