import { canView, isStaff, requireOrg } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { ResolutionArchive } from "@/components/resolutions/resolution-archive";
import { ActionButton } from "@/components/ui/action-button";
import { PageHeader } from "@/components/ui/page";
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
    <div className="mx-auto grid max-w-4xl gap-5">
      <PageHeader
        title="Resolutions"
        sub={canView(role) ? "Numbered automatically per year. Drafts get the next number for their year." : "Approved resolutions of the council."}
        actions={
          staff && (
            <ActionButton action={createResolution} confirmText="Start a new draft resolution? It gets the next number for this year.">
              New resolution
            </ActionButton>
          )
        }
      />
      <ResolutionArchive rows={data ?? []} staff={canView(role)} />
    </div>
  );
}
