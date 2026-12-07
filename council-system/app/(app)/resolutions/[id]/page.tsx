import { notFound } from "next/navigation";
import { isStaff, requireOrg } from "@/lib/auth";
import { resolutionNo, toSignatories } from "@/lib/resolutions";
import { createClient } from "@/lib/supabase/server";
import { PrintButton } from "@/components/reports/print-button";
import { ResolutionDocument } from "@/components/resolutions/resolution-document";
import { ResolutionEditor } from "@/components/resolutions/resolution-editor";
import { ActionButton } from "@/components/ui/action-button";
import { Chip } from "@/components/dashboard/parts";
import { PageHeader, Panel } from "@/components/ui/page";
import { Pencil } from "lucide-react";
import { deleteResolution, setResolutionStatus } from "../actions";

export const instant = false;

export default async function ResolutionPage({ params }: PageProps<"/resolutions/[id]">) {
  const { org, role } = await requireOrg();
  const { id } = await params;
  const supabase = await createClient();
  const { data } = await supabase
    .from("resolutions")
    .select("id, number, series_year, title, whereas, resolved, approved_date, place, status, signatories")
    .eq("id", id)
    .maybeSingle();
  if (!data) notFound(); // also what members get for drafts (RLS hides them)

  const r = {
    ...data,
    whereas: (data.whereas ?? []) as string[],
    resolved: (data.resolved ?? []) as string[],
    signatories: toSignatories(data.signatories),
  };
  const staff = isStaff(role);
  const draft = r.status === "draft";

  const tone = { approved: "paid", draft: "brand", archived: "owed" } as const;

  return (
    <div className="mx-auto grid max-w-4xl gap-5">
      <PageHeader
        back={{ href: "/resolutions", label: "Resolutions" }}
        title={resolutionNo(r.number, r.series_year)}
        sub={<Chip tone={tone[r.status as keyof typeof tone] ?? "brand"}><span className="capitalize">{r.status}</span></Chip>}
        actions={
          <>
            {staff && draft && (
              <ActionButton action={setResolutionStatus.bind(null, r.id, "approved")} confirmText="Mark this resolution approved? It becomes read-only and visible to members.">
                Approve
              </ActionButton>
            )}
            {staff && r.status === "approved" && (
              <ActionButton action={setResolutionStatus.bind(null, r.id, "archived")} variant="outline" confirmText="Archive this resolution?">
                Archive
              </ActionButton>
            )}
            {role === "admin" && !draft && (
              <ActionButton action={setResolutionStatus.bind(null, r.id, "draft")} variant="outline" confirmText="Reopen as a draft? Members won't see it until it's approved again.">
                Reopen as draft
              </ActionButton>
            )}
            <PrintButton />
          </>
        }
      />

      {staff && draft && (
        <Panel label="Edit draft" icon={Pencil} variant="soft" open>
          <ResolutionEditor
            id={r.id}
            initial={{
              title: r.title,
              whereas: r.whereas.length ? r.whereas : [""],
              resolved: r.resolved.length ? r.resolved : [""],
              approved_date: r.approved_date,
              place: r.place,
              signatories: r.signatories,
            }}
          />
        </Panel>
      )}

      <div className="rounded-2xl bg-surface p-3 sm:p-6 print:bg-transparent print:p-0">
        <ResolutionDocument org={org} r={r} />
      </div>

      {role === "admin" && (
        <div className="print:hidden">
          <ActionButton action={deleteResolution.bind(null, r.id)} variant="destructive" confirmText={`Delete ${resolutionNo(r.number, r.series_year)}? Its number won't be reused unless it was the latest.`}>
            Delete resolution
          </ActionButton>
        </div>
      )}
    </div>
  );
}
