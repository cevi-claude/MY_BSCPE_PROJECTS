"use server";

import { refreshAll } from "@/lib/fresh";
import { requireRole } from "@/lib/auth";
import { dbError, text, type ActionState } from "@/lib/form";
import { createClient } from "@/lib/supabase/server";

export async function assignOfficer(_: ActionState, fd: FormData): Promise<ActionState> {
  const { org } = await requireRole("admin");
  const semesterId = text(fd, "semester_id");
  const memberId = text(fd, "member_id");
  const position = text(fd, "position");
  if (!semesterId || !memberId || !position) return { error: "Pick a position and a member." };
  if (org.officer_positions.length && !org.officer_positions.includes(position)) return { error: "Unknown position." };

  const supabase = await createClient();
  const { error } = await supabase
    .from("officer_terms")
    .insert({ org_id: org.id, semester_id: semesterId, member_id: memberId, position });
  if (error) return { error: dbError(error, "That member already holds a position this semester.") };
  refreshAll();
  return { ok: "Assigned." };
}

export async function removeOfficer(id: string): Promise<ActionState> {
  await requireRole("admin");
  const supabase = await createClient();
  const { error } = await supabase.from("officer_terms").delete().eq("id", id);
  if (error) return { error: dbError(error) };
  refreshAll();
  return null;
}
