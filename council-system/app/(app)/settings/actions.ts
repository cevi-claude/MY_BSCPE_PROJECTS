"use server";

import { refreshAll } from "@/lib/fresh";
import { requireRole } from "@/lib/auth";
import { dbError, text, type ActionState } from "@/lib/form";
import { parseOrgFields, uploadLogos } from "@/lib/org-form";
import { createClient } from "@/lib/supabase/server";
import type { SetupState } from "@/app/setup/actions";

export async function updateOrg(_: SetupState, fd: FormData): Promise<SetupState> {
  const { org, semester } = await requireRole("admin");
  const parsed = parseOrgFields(fd);
  if ("error" in parsed) return { error: parsed.error };

  const supabase = await createClient();
  // Officer terms store the position's name, so renaming or removing a held one would strand its holder.
  if (semester) {
    const { data: held } = await supabase.from("officer_terms").select("position, member:members(full_name)").eq("semester_id", semester.id);
    const gone = (held ?? []).filter((t) => !parsed.fields.officer_positions.includes(t.position));
    if (gone.length) {
      const who = gone.map((t) => `${(t.member as unknown as { full_name: string } | null)?.full_name ?? "Someone"} is ${t.position}`).join(", ");
      return { error: `${who} this semester. Change that in Officers first, then rename or remove the position here.` };
    }
  }
  const paths = await uploadLogos(supabase, org.id, parsed.logos);
  const { error } = await supabase.from("organizations").update({ ...parsed.fields, ...paths }).eq("id", org.id);
  if (error) {
    if (Object.keys(paths).length) await supabase.storage.from("logos").remove(Object.values(paths));
    return { error: dbError(error) };
  }
  // Replaced logos: delete the old files.
  const old = (Object.keys(paths) as (keyof typeof paths)[]).map((k) => org[k]).filter(Boolean) as string[];
  if (old.length) await supabase.storage.from("logos").remove(old);

  refreshAll();
  return { ok: "Settings saved." };
}

// ── Access: invites and account roles. Officers come from officer terms, not from here. ──
const ROLES = ["member", "adviser", "admin"] as const;

export async function inviteAccess(_: ActionState, fd: FormData): Promise<ActionState> {
  const { org } = await requireRole("admin");
  const email = text(fd, "email").toLowerCase();
  const role = text(fd, "role");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { error: "Enter a valid email." };
  if (role !== "adviser" && role !== "admin") return { error: "Pick Adviser or Admin." };
  const supabase = await createClient();
  const { error } = await supabase.from("org_invites").insert({ org_id: org.id, email, role });
  if (error) return { error: dbError(error, "That email is already invited.") };
  refreshAll();
  return { ok: `Invited ${email}. They join as ${role === "admin" ? "an admin" : "the adviser"} once they sign up and confirm their email.` };
}

export async function cancelInvite(id: string): Promise<ActionState> {
  await requireRole("admin");
  const supabase = await createClient();
  const { error } = await supabase.from("org_invites").delete().eq("id", id);
  if (error) return { error: dbError(error) };
  refreshAll();
  return null;
}

export async function setAccess(profileId: string, _: ActionState, fd: FormData): Promise<ActionState> {
  await requireRole("admin");
  const role = text(fd, "role");
  if (!(ROLES as readonly string[]).includes(role)) return { error: "Pick a role." };
  const supabase = await createClient();
  const { data, error } = await supabase.from("profiles").update({ role }).eq("id", profileId).select("id");
  if (error) return { error: dbError(error) };
  if (!data?.length) return { error: "You don't have permission to do that." };
  refreshAll();
  return { ok: "Saved." };
}
