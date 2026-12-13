import type { CSSProperties } from "react";
import { isStaff, logoUrl, requireOrg, type Role } from "@/lib/auth";
import { brandPalette, brandVars } from "@/lib/brand";
import { todayManila } from "@/lib/form";
import { createClient } from "@/lib/supabase/server";
import { BottomNav, TopBar } from "@/components/layout/nav-links";
import { Sidebar } from "@/components/layout/sidebar";

// Every page here needs the session, so render on request instead of streaming a static shell.
export const instant = false;

const ROLE_LABEL: Record<Role, string> = { admin: "Admin", adviser: "Adviser", officer: "Officer", member: "Member" };
const initials = (name: string) =>
  name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join("") || "?";

export default async function AppLayout({ children }: LayoutProps<"/">) {
  const { org, fullName, role, memberId, semester } = await requireOrg();
  const supabase = await createClient();
  const today = todayManila();
  const [term, due] = await Promise.all([
    // The position this person holds now, shown under their name.
    memberId && semester
      ? supabase.from("officer_terms").select("position").eq("member_id", memberId).eq("semester_id", semester.id).maybeSingle().then((r) => r.data)
      : null,
    // Reminders due to post (same rule as the dashboard's "Post today"), for the sidebar badge.
    isStaff(role)
      ? supabase
          .from("reminders")
          .select("id, event:events!inner(date)", { count: "exact", head: true })
          .eq("status", "pending")
          .lte("due_date", today)
          .gte("event.date", today)
          .then((r) => r.count ?? 0)
      : 0,
  ]);
  const me = { name: fullName, initials: initials(fullName), position: term?.position ?? ROLE_LABEL[role] };
  // Council (secondary) logo first; the school's (primary) when the council has none.
  const logo = logoUrl(org.secondary_logo_path) ?? logoUrl(org.primary_logo_path);
  // Any brand colour works: tint, hero and night shades are mixed from it in app/globals.css.
  const theme = brandVars(brandPalette(org.brand_color)) as CSSProperties;

  return (
    <div data-brand style={theme} className="flex min-h-full flex-1 bg-background text-foreground print:bg-white">
      <Sidebar org={org} logo={logo} role={role} due={due} />
      <div className="flex min-w-0 flex-1 flex-col">
        <TopBar role={role} logo={logo} short={org.short_name} me={me} semester={semester?.name ?? null} canSeeSemesters={role !== "member"} />
        <main className="w-full flex-1 p-4 pb-28 md:px-8 md:py-7 print:p-0">{children}</main>
      </div>
      <BottomNav role={role} />
    </div>
  );
}
