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
