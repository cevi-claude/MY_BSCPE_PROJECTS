"use server";

import { refreshAll } from "@/lib/fresh";
import { requireRole } from "@/lib/auth";
import { dbError, optional, text, type ActionState } from "@/lib/form";
import { createClient } from "@/lib/supabase/server";

export async function addSemester(_: ActionState, fd: FormData): Promise<ActionState> {
  const { org } = await requireRole("admin");
  const name = text(fd, "name");
  const start = optional(fd, "start_date");
  const end = optional(fd, "end_date");
  if (!name) return { error: "Name is required." };
  if (start && end && end < start) return { error: "End date is before the start date." };

  const supabase = await createClient();
  const { error } = await supabase.from("semesters").insert({ org_id: org.id, name, start_date: start, end_date: end });
  if (error) return { error: dbError(error) };
  refreshAll();
  return { ok: `Added ${name}.` };
}

// Changing the active semester also changes who counts as an officer.
export async function setActiveSemester(id: string) {
  await requireRole("admin");
  const supabase = await createClient();
  const { error } = await supabase.rpc("set_active_semester", { p_id: id });
  if (error) throw new Error(dbError(error));
  refreshAll();
}
