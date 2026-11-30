import type { CSSProperties } from "react";
import { requireOrg } from "@/lib/auth";
import { Sidebar } from "@/components/layout/sidebar";

// Every page here needs the session, so render on request instead of streaming a static shell.
export const instant = false;

export default async function AppLayout({ children }: LayoutProps<"/">) {
  const { org, fullName, role } = await requireOrg();
  const brand = { "--primary": org.brand_color, "--primary-foreground": "#ffffff" } as CSSProperties;

  return (
    <div style={brand} className="flex min-h-full flex-1 flex-col md:flex-row">
      <Sidebar org={org} fullName={fullName} role={role} />
      <main className="flex-1 p-4 sm:p-8 print:p-0">{children}</main>
    </div>
  );
}
