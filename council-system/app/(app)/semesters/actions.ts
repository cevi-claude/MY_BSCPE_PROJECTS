"use server";

import { refreshAll } from "@/lib/fresh";
import { requireRole } from "@/lib/auth";
import { dbError, optional, text, type ActionState } from "@/lib/form";
import { createClient } from "@/lib/supabase/server";

// Add (no id) or rename / re-date (id). Admin only, here and in RLS.
export async function saveSemester(_: ActionState, fd: FormData): Promise<ActionState> {
  const { org } = await requireRole("admin");
  const id = text(fd, "id");
  const name = text(fd, "name").slice(0, 80);
  const start = optional(fd, "start_date");
  const end = optional(fd, "end_date");
  if (!name) return { error: "Name is required." };
  if (start && end && end < start) return { error: "End date is before the start date." };

  const supabase = await createClient();
  const row = { name, start_date: start, end_date: end };
  if (id) {
    const { data, error } = await supabase.from("semesters").update(row).eq("id", id).select("id");
    if (error) return { error: dbError(error) };
    if (!data?.length) return { error: "You can't change that semester." };
    refreshAll();
    return { ok: "Saved." };
  }
  const { error } = await supabase.from("semesters").insert({ ...row, org_id: org.id });
  if (error) return { error: dbError(error) };
  refreshAll();
  return { ok: `Added ${name}.` };
}

// Changing the active semester also changes who counts as an officer.
export async function setActiveSemester(id: string): Promise<ActionState> {
  await requireRole("admin");
  const supabase = await createClient();
  const { error } = await supabase.rpc("set_active_semester", { p_id: id });
  if (error) return { error: dbError(error) };
  refreshAll();
  return null;
}

// Delete a semester added by mistake: never the active one, and only while it holds nothing. Events, charges,
// expenses and payments block it in the database; officer terms would cascade, so they're checked here.
export async function deleteSemester(id: string): Promise<ActionState> {
  await requireRole("admin");
  const supabase = await createClient();
  const { data: s } = await supabase.from("semesters").select("is_active").eq("id", id).maybeSingle();
  if (!s) return { error: "That semester no longer exists." };
  if (s.is_active) return { error: "Make another semester active first." };
  const { count } = await supabase.from("officer_terms").select("id", { count: "exact", head: true }).eq("semester_id", id);
  if (count) return { error: "Officers are assigned to this semester. Remove them first." };

  const { error } = await supabase.from("semesters").delete().eq("id", id);
  if (error) return { error: error.code === "23503" ? "This semester has events, charges, expenses or payments, so it can't be deleted." : dbError(error) };
  refreshAll();
  return { ok: "Semester deleted." };
}
