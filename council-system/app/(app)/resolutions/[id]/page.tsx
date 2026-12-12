import { notFound } from "next/navigation";
import { isStaff, requireOrg } from "@/lib/auth";
import { resolutionNo, toSignatories } from "@/lib/resolutions";
import { createClient } from "@/lib/supabase/server";
import { PrintButton } from "@/components/reports/print-button";
import { Letterhead } from "@/components/reports/letterhead";
import { ResolutionDocument } from "@/components/resolutions/resolution-document";
import { ResolutionEditor } from "@/components/resolutions/resolution-editor";
import { ActionButton } from "@/components/ui/action-button";
import { Chip } from "@/components/dashboard/parts";
import { PageHeader } from "@/components/ui/page";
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
  // Expenses that cite this resolution: reopening it means rewriting what they rely on.
  const { count: cited } = role === "admin" && data.status !== "draft"
    ? await supabase.from("expenses").select("id", { count: "exact", head: true }).eq("resolution_id", id)
    : { count: 0 };

  const r = {
    ...data,
    whereas: (data.whereas ?? []) as string[],
    resolved: (data.resolved ?? []) as string[],
    signatories: toSignatories(data.signatories),
  };
  const staff = isStaff(role);
  const draft = r.status === "draft";

  const tone = { approved: "paid", draft: "warn", archived: "muted" } as const;
  const header = <Letterhead org={org} title={resolutionNo(r.number, r.series_year)} stamp={false} />;

  return (
    <div className={`mx-auto grid gap-5 ${staff && draft ? "max-w-7xl" : "max-w-4xl"}`}>
      {/* The letterhead already carries the number: the printout starts there. */}
      <div className="print:hidden">
      <PageHeader
        eyebrow={<span className="font-mono text-[11px] font-semibold tracking-[0.08em] text-brand-strong uppercase">{resolutionNo(r.number, r.series_year)}</span>}
        title={
          <span className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
            <span className={staff && draft ? "" : "font-serif font-bold"}>{staff && draft ? "Editor" : r.title || "Untitled"}</span>
            <Chip tone={tone[r.status as keyof typeof tone] ?? "muted"}><span className="capitalize">{r.status}</span></Chip>
          </span>
        }
        actions={
          <>
            {staff && r.status === "approved" && (
              <ActionButton action={setResolutionStatus.bind(null, r.id, "archived")} variant="outline" confirmText="Archive this resolution?">
                Archive
              </ActionButton>
            )}
            {role === "admin" && !draft && (
              <ActionButton action={setResolutionStatus.bind(null, r.id, "draft")} variant="outline" confirmText={`${cited ? `${cited} expense${cited === 1 ? " cites" : "s cite"} this resolution. ` : ""}Reopen as a draft? Members won't see it until it's approved again.`}>
                Reopen as draft
              </ActionButton>
            )}
            <PrintButton />
          </>
        }
      />
      </div>

      {staff && draft ? (
        <div className="grid items-start gap-5 xl:grid-cols-2">
        <ResolutionEditor
            id={r.id}
            no={{ number: r.number, series_year: r.series_year }}
            header={header}
            placeHint={`e.g. Council office, ${org.school_name}`}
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
      ) : (
        <ResolutionDocument header={header} r={r} />
      )}

      {role === "admin" && draft && (
        <div className="print:hidden">
          <ActionButton action={deleteResolution.bind(null, r.id)} variant="destructive" confirmText={`Delete ${resolutionNo(r.number, r.series_year)}? Its number won't be reused unless it was the latest.`}>
            Delete resolution
          </ActionButton>
        </div>
      )}
    </div>
  );
}
