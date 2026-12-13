"use server";

import { redirect } from "next/navigation";
import { refreshAll } from "@/lib/fresh";
import { requireRole } from "@/lib/auth";
import { dbError, notNone, optional, text, type ActionState } from "@/lib/form";
import { createClient } from "@/lib/supabase/server";

const ID_TAKEN = "A member with that ID number already exists.";

export async function saveMember(_: ActionState, fd: FormData): Promise<ActionState> {
  const { org } = await requireRole("admin", "officer");
  const id = text(fd, "id");
  const row = {
    id_number: text(fd, "id_number"),
    full_name: text(fd, "full_name").replace(/\s+/g, " "),
    section: notNone(optional(fd, "section")),
    year_level: notNone(optional(fd, "year_level")),
    email: optional(fd, "email")?.toLowerCase() ?? null,
    ...(id ? { active: fd.get("active") === "on" } : {}),
  };
  if (!row.id_number || !row.full_name) return { error: "ID number and name are required." };

  const supabase = await createClient();
  const { error } = id
    ? await supabase.from("members").update(row).eq("id", id)
    : await supabase.from("members").insert({ ...row, org_id: org.id });
  if (error) return { error: dbError(error, ID_TAKEN) };

  refreshAll();
  return { ok: id ? "Saved." : `Added ${row.full_name}.` };
}

export type RosterRow = { id_number: string; full_name: string; section: string | null; year_level: string | null; email?: string | null };

// Upsert by ID number: new IDs are added, existing ones updated. Re-validated here, never trust the client.
// deactivateMissing: the file is the whole roster, so everyone in it is active and active members not in it aren't.
export async function importMembers(rows: RosterRow[], deactivateMissing = false): Promise<ActionState> {
  const { org } = await requireRole("admin", "officer");
  if (!Array.isArray(rows) || rows.length === 0) return { error: "Nothing to import." };
  if (rows.length > 5000) return { error: "Import at most 5,000 rows at a time." };

  const clean = (v: unknown) => (typeof v === "string" ? v.trim().replace(/\s+/g, " ").slice(0, 200) || null : null);
  const hasEmail = rows.some((r) => "email" in r);
  const payload = rows.map((r) => ({
    org_id: org.id,
    id_number: clean(r.id_number),
    full_name: clean(r.full_name),
    section: notNone(clean(r.section)),
    year_level: notNone(clean(r.year_level)),
    ...(hasEmail ? { email: clean(r.email)?.toLowerCase() ?? null } : {}),
    ...(deactivateMissing ? { active: true } : {}),
  }));
  if (payload.some((r) => !r.id_number || !r.full_name)) return { error: "Every row needs an ID number and a name." };
  if (new Set(payload.map((r) => r.id_number)).size !== payload.length) return { error: "The file has duplicate ID numbers." };

  const supabase = await createClient();
  const { error } = await supabase.from("members").upsert(payload, { onConflict: "org_id,id_number" });
  if (error) return { error: dbError(error) };

  let off = 0;
  if (deactivateMissing) {
    const inFile = new Set(payload.map((r) => r.id_number));
    const { data: current } = await supabase.from("members").select("id, id_number").eq("active", true);
    const missing = (current ?? []).filter((m) => !inFile.has(m.id_number)).map((m) => m.id);
    if (missing.length) {
      const { error: e2 } = await supabase.from("members").update({ active: false }).in("id", missing);
      if (e2) return { error: `Imported, but couldn't mark the others inactive: ${dbError(e2)}` };
    }
    off = missing.length;
  }
  refreshAll();
  return { ok: `Imported ${payload.length} members.${off ? ` Marked ${off} inactive.` : ""}` };
}

// Delete a member added by mistake. Only when nothing hangs off them: charges and payments block it in the
// database, but attendance and officer terms would cascade, and a linked account would lose its member record.
export async function deleteMember(id: string): Promise<ActionState> {
  await requireRole("admin");
  const supabase = await createClient();
  const count = (table: "obligations" | "payments" | "attendance" | "officer_terms" | "profiles") =>
    supabase.from(table).select("id", { count: "exact", head: true }).eq("member_id", id).then((r) => r.count ?? 0);
  const [charges, payments, attendance, terms, accounts] = await Promise.all(
    (["obligations", "payments", "attendance", "officer_terms", "profiles"] as const).map(count),
  );
  if (accounts) return { error: "They've signed up. Mark them inactive instead." };
  if (charges + payments + attendance + terms)
    return { error: "They have charges, payments, attendance or officer terms. Mark them inactive instead, so those records stay." };

  const { error } = await supabase.from("members").delete().eq("id", id);
  if (error) return { error: dbError(error) };
  refreshAll();
  redirect("/members");
}
