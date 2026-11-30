import Link from "next/link";
import { notFound } from "next/navigation";
import { isStaff, requireOrg } from "@/lib/auth";
import { resolutionNo, toSignatories } from "@/lib/resolutions";
import { createClient } from "@/lib/supabase/server";
import { PrintButton } from "@/components/reports/print-button";
import { ResolutionDocument } from "@/components/resolutions/resolution-document";
import { ResolutionEditor } from "@/components/resolutions/resolution-editor";
import { ActionButton } from "@/components/ui/action-button";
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

  return (
    <div className="grid max-w-5xl gap-6">
      <div className="grid gap-3 print:hidden">
        <Link href="/resolutions" className="text-sm text-muted-foreground hover:underline">← Resolutions</Link>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-semibold">{resolutionNo(r.number, r.series_year)}</h1>
            <p className="text-sm capitalize text-muted-foreground">{r.status}</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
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
          </div>
        </div>
      </div>

      {staff && draft && (
        <details open className="rounded-lg border p-4 print:hidden">
          <summary className="cursor-pointer text-sm font-medium">Edit (save to update the document below)</summary>
          <div className="pt-4">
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
          </div>
        </details>
      )}

      <div className="rounded-lg bg-muted p-4 print:bg-transparent print:p-0">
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
