import { requireOrg } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

export const instant = false;

// Placeholder. Finance stats and charts land in phase 3.
export default async function DashboardPage() {
  const { org, fullName } = await requireOrg();
  const supabase = await createClient();
  const { data: semester } = await supabase.from("semesters").select("name").eq("is_active", true).maybeSingle();

  return (
    <div className="grid gap-1">
      <h1 className="text-2xl font-semibold">Welcome, {fullName.split(" ")[0]}</h1>
      <p className="text-muted-foreground">{org.name}</p>
      <p className="text-sm text-muted-foreground">{semester?.name ?? "No active semester"}</p>
    </div>
  );
}
