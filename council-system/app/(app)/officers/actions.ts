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

// Carry officers over from another semester (councils are often elected for the whole year).
// Skips positions already filled here, people who already hold one here, and inactive members.
export async function copyOfficers(fromId: string, toId: string): Promise<ActionState> {
  const { org } = await requireRole("admin");
  const supabase = await createClient();
  const [{ data: from }, { data: here }] = await Promise.all([
    supabase.from("officer_terms").select("member_id, position, member:members(active)").eq("semester_id", fromId),
    supabase.from("officer_terms").select("member_id, position").eq("semester_id", toId),
  ]);
  const filled = new Set((here ?? []).map((t) => t.position));
  const seated = new Set((here ?? []).map((t) => t.member_id));
  const rows = ((from ?? []) as unknown as { member_id: string; position: string; member: { active: boolean } | null }[])
    .filter((t) => t.member?.active && !filled.has(t.position) && !seated.has(t.member_id))
    .map((t) => ({ org_id: org.id, semester_id: toId, member_id: t.member_id, position: t.position }));
  const skipped = (from?.length ?? 0) - rows.length;
  if (!rows.length) return { ok: "Nothing to copy: those positions or people are already set here." };
  const { error } = await supabase.from("officer_terms").insert(rows);
  if (error) return { error: dbError(error) };
  refreshAll();
  return { ok: `Copied ${rows.length} officer${rows.length === 1 ? "" : "s"}${skipped ? ` (skipped ${skipped} already set or inactive)` : ""}.` };
}
