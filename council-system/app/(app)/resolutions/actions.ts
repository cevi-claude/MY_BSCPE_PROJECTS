"use server";

import { refreshAll } from "@/lib/fresh";
import { redirect } from "next/navigation";
import { requireRole } from "@/lib/auth";
import { dbError, todayManila, type ActionState } from "@/lib/form";
import { approvalProblem, type Signatories } from "@/lib/resolutions";
import { createClient } from "@/lib/supabase/server";

// New draft, signatories prefilled with this semester's officers in rank order.
export async function createResolution(): Promise<ActionState> {
  const { org, semester } = await requireRole("admin", "officer");
  const supabase = await createClient();
  const { data: terms } = semester
    ? await supabase.from("officer_terms").select("position, member:members(full_name)").eq("semester_id", semester.id)
    : { data: [] };
  const rank = (p: string) => org.officer_positions.indexOf(p) + 1 || 999;
  const officers = ((terms ?? []) as unknown as { position: string; member: { full_name: string } | null }[])
    .sort((a, b) => rank(a.position) - rank(b.position))
    .map((t) => ({ name: t.member?.full_name ?? "", position: t.position }));

  const { data, error } = await supabase
    .from("resolutions")
    .insert({
      org_id: org.id,
      series_year: Number(todayManila().slice(0, 4)),
      title: "A RESOLUTION ",
      whereas: [""],
      resolved: [""],
      signatories: { officers, adviser: "", dean: "" } satisfies Signatories,
    })
    .select("id")
    .single();
  if (error) return { error: dbError(error) };
  refreshAll();
  redirect(`/resolutions/${data.id}`);
}

export type ResolutionDraft = {
  title: string;
  whereas: string[];
  resolved: string[];
  approved_date: string | null;
  place: string | null;
  signatories: Signatories;
};

const str = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");

export async function saveResolution(id: string, d: ResolutionDraft): Promise<ActionState> {
  await requireRole("admin", "officer");
  const clauses = (v: unknown) => (Array.isArray(v) ? v.slice(0, 50).map((c) => str(c, 5000)).filter(Boolean) : []);
  const row = {
    title: str(d.title, 500),
    whereas: clauses(d.whereas),
    resolved: clauses(d.resolved),
    approved_date: typeof d.approved_date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(d.approved_date) ? d.approved_date : null,
    place: str(d.place, 200) || null,
    signatories: {
      officers: (Array.isArray(d.signatories?.officers) ? d.signatories.officers : [])
        .slice(0, 40)
        .map((o) => ({ name: str(o?.name, 200), position: str(o?.position, 100) }))
        .filter((o) => o.name),
      adviser: str(d.signatories?.adviser, 200),
      dean: str(d.signatories?.dean, 200),
    },
  };
  if (!row.title) return { error: "Title is required." };

  const supabase = await createClient();
  const { data: cur } = await supabase.from("resolutions").select("status").eq("id", id).maybeSingle();
  if (cur?.status !== "draft") return { error: "Only drafts can be edited. Move it back to draft first." };
  const { error } = await supabase.from("resolutions").update(row).eq("id", id);
  if (error) return { error: dbError(error) };
  refreshAll();
  return { ok: "Saved." };
}

// draft → approved → archived. Back to draft is admin only.
export async function setResolutionStatus(id: string, status: "draft" | "approved" | "archived"): Promise<ActionState> {
  const { role } = await requireRole("admin", "officer");
  if (status === "draft" && role !== "admin") return { error: "Only admins can reopen a resolution." };
  const supabase = await createClient();
  const { data: cur } = await supabase.from("resolutions").select("title, approved_date, whereas, resolved").eq("id", id).maybeSingle();
  if (!cur) return { error: "Not found." };
  const problem = status === "approved" && approvalProblem(cur);
  if (problem) return { error: problem };
  const { error } = await supabase
    .from("resolutions")
    .update({ status, ...(status === "approved" && !cur.approved_date ? { approved_date: todayManila() } : {}) })
    .eq("id", id);
  if (error) return { error: dbError(error) };
  refreshAll();
  return { ok: status === "approved" ? "Approved. Members can now see it." : status === "archived" ? "Archived." : "Back to draft." };
}

export async function deleteResolution(id: string): Promise<ActionState> {
  await requireRole("admin");
  const supabase = await createClient();
  const { data: cur } = await supabase.from("resolutions").select("status").eq("id", id).maybeSingle();
  if (cur?.status !== "draft") return { error: "Only drafts can be deleted. Reopen it as a draft first." };
  const { error } = await supabase.from("resolutions").delete().eq("id", id);
  if (error) return { error: dbError(error) };
  refreshAll();
  redirect("/resolutions");
}
