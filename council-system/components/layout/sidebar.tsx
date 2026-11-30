import { signOut } from "@/app/(auth)/actions";
import { isStaff, logoUrl, type Org, type Role } from "@/lib/auth";
import { NavLinks } from "./nav-links";

export function Sidebar({ org, fullName, role }: { org: Org; fullName: string; role: Role }) {
  const logos = [org.primary_logo_path, org.secondary_logo_path].map(logoUrl).filter(Boolean) as string[];

  return (
    <aside className="flex flex-col gap-6 bg-primary p-4 text-primary-foreground md:w-60 md:shrink-0 print:hidden">
      <div className="flex items-center gap-2">
        {logos.map((src) => (
          // eslint-disable-next-line @next/next/no-img-element -- small public logos, no optimizer config needed
          <img key={src} src={src} alt="" className="size-9 rounded-full bg-white object-contain" />
        ))}
        <div className="min-w-0">
          <p className="truncate font-semibold">{org.short_name}</p>
          <p className="truncate text-xs opacity-75">{org.school_name}</p>
        </div>
      </div>

      <NavLinks staff={isStaff(role)} />

      <div className="mt-auto border-t border-white/20 pt-4 text-sm">
        <p className="truncate">{fullName}</p>
        <p className="text-xs capitalize opacity-75">{role}</p>
        <form action={signOut}>
          <button className="mt-2 text-xs underline underline-offset-4 opacity-90 hover:opacity-100">Sign out</button>
        </form>
      </div>
    </aside>
  );
}
