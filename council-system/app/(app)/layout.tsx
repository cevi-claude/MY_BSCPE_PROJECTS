import type { CSSProperties } from "react";
import { requireOrg } from "@/lib/auth";
import { brandPalette, brandVars } from "@/lib/brand";
import { BottomNav } from "@/components/layout/nav-links";
import { MobileTopBar, Sidebar } from "@/components/layout/sidebar";

// Every page here needs the session, so render on request instead of streaming a static shell.
export const instant = false;

export default async function AppLayout({ children }: LayoutProps<"/">) {
  const { org, fullName, role } = await requireOrg();
  // Any brand colour works: text on it and brand-coloured text are picked for contrast (lib/brand.ts).
  const theme = brandVars(brandPalette(org.brand_color)) as CSSProperties;

  return (
    <div style={theme} className="flex min-h-full flex-1 bg-surface print:bg-white">
      <Sidebar org={org} fullName={fullName} role={role} />
      <div className="flex min-w-0 flex-1 flex-col">
        <MobileTopBar org={org} fullName={fullName} />
        <main className="flex-1 p-4 pb-28 sm:p-8 md:pb-8 print:p-0">{children}</main>
      </div>
      <BottomNav role={role} />
    </div>
  );
}
