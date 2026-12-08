"use server";

import { refreshAll } from "@/lib/fresh";
import { requireRole } from "@/lib/auth";
import { dbError, optional, text, type ActionState } from "@/lib/form";
import { createClient } from "@/lib/supabase/server";

const ID_TAKEN = "A member with that ID number already exists.";

export async function saveMember(_: ActionState, fd: FormData): Promise<ActionState> {
  const { org } = await requireRole("admin", "officer");
  const id = text(fd, "id");
  const row = {
    id_number: text(fd, "id_number"),
    full_name: text(fd, "full_name").replace(/\s+/g, " "),
    section: optional(fd, "section"),
    year_level: optional(fd, "year_level"),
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
export async function importMembers(rows: RosterRow[]): Promise<ActionState> {
  const { org } = await requireRole("admin", "officer");
  if (!Array.isArray(rows) || rows.length === 0) return { error: "Nothing to import." };
  if (rows.length > 5000) return { error: "Import at most 5,000 rows at a time." };

  const clean = (v: unknown) => (typeof v === "string" ? v.trim().replace(/\s+/g, " ").slice(0, 200) || null : null);
  const hasEmail = rows.some((r) => "email" in r);
  const payload = rows.map((r) => ({
    org_id: org.id,
    id_number: clean(r.id_number),
    full_name: clean(r.full_name),
    section: clean(r.section),
    year_level: clean(r.year_level),
    ...(hasEmail ? { email: clean(r.email)?.toLowerCase() ?? null } : {}),
  }));
  if (payload.some((r) => !r.id_number || !r.full_name)) return { error: "Every row needs an ID number and a name." };
  if (new Set(payload.map((r) => r.id_number)).size !== payload.length) return { error: "The file has duplicate ID numbers." };

  const supabase = await createClient();
  const { error } = await supabase.from("members").upsert(payload, { onConflict: "org_id,id_number" });
  if (error) return { error: dbError(error) };
  refreshAll();
  return { ok: `Imported ${payload.length} members.` };
}
