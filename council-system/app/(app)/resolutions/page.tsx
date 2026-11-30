import { isStaff, requireOrg } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { ResolutionArchive } from "@/components/resolutions/resolution-archive";
import { ActionButton } from "@/components/ui/action-button";
import { createResolution } from "./actions";

export const instant = false;

export default async function ResolutionsPage() {
  const { role } = await requireOrg();
  const staff = isStaff(role);
  const supabase = await createClient();
  // RLS: members get approved ones only.
  const { data } = await supabase
    .from("resolutions")
    .select("id, number, series_year, title, status, approved_date")
    .order("series_year", { ascending: false })
    .order("number", { ascending: false });

  return (
    <div className="grid max-w-4xl gap-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-2xl font-semibold">Resolutions</h1>
        {staff && (
          <ActionButton action={createResolution} confirmText="Start a new draft resolution? It gets the next number for this year.">
            New resolution
          </ActionButton>
        )}
      </div>
      <ResolutionArchive rows={data ?? []} staff={staff} />
    </div>
  );
}
