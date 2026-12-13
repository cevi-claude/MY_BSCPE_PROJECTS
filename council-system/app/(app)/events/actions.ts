"use server";

import { refreshAll } from "@/lib/fresh";
import { redirect } from "next/navigation";
import { requireRole } from "@/lib/auth";
import { isPresent } from "@/lib/attendance";
import { dbError, money, optional, text, type ActionState } from "@/lib/form";
import { createClient } from "@/lib/supabase/server";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const ISO = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?Z$/;

export async function saveEvent(_: ActionState, fd: FormData): Promise<ActionState> {
  const { org, semester } = await requireRole("admin", "officer");
  const id = text(fd, "id");
  const row = {
    name: text(fd, "name"),
    date: text(fd, "date"),
    venue: optional(fd, "venue"),
    description: optional(fd, "description"),
    officer_fine: money(text(fd, "officer_fine") || "0"),
    member_fine: money(text(fd, "member_fine") || "0"),
    require_time_out: fd.get("require_time_out") === "on",
    half_fine_no_time_out: fd.get("half_fine_no_time_out") === "on",
    late_after: optional(fd, "late_after"),
    late_fine: money(text(fd, "late_fine") || "0"),
  };
  if (!row.name) return { error: "Name is required." };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(row.date)) return { error: "Pick a date." };
  if (row.officer_fine === null || row.member_fine === null || row.late_fine === null) return { error: "Fines must be amounts like 50 or 50.00." };
  if (row.late_after && !/^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/.test(row.late_after)) return { error: "Late cutoff must be a time like 08:50." };

  const supabase = await createClient();
  if (id) {
    const { data: ev } = await supabase.from("events").select("locked").eq("id", id).maybeSingle();
    if (ev?.locked) return { error: "Undo the fines before editing this event." };
    const { error } = await supabase.from("events").update(row).eq("id", id);
    if (error) return { error: dbError(error) };
    refreshAll();
    return { ok: "Saved." };
  }
  if (!semester) return { error: "Set an active semester first." };
  const { data, error } = await supabase
    .from("events")
    .insert({ ...row, org_id: org.id, semester_id: semester.id })
    .select("id")
    .single();
  if (error) return { error: dbError(error) };
  refreshAll();
  redirect(`/events/${data.id}`);
}

// Checkbox list for one tab. "scope" = every member shown; "present" = the checked ones.
// Checked → present (keeps existing scan times, fills missing ones with now). Unchecked and currently
// present → removed. Unchecked and not present (e.g. Time In only) → left alone.
export async function saveManualAttendance(_: ActionState, fd: FormData): Promise<ActionState> {
  const { org } = await requireRole("admin", "officer");
  const eventId = text(fd, "event_id");
  const scope = fd.getAll("scope").map(String).filter((s) => UUID.test(s));
  const wanted = new Set(fd.getAll("present").map(String));

  const supabase = await createClient();
  const [{ data: ev }, { data: existing }] = await Promise.all([
    supabase.from("events").select("require_time_out, locked").eq("id", eventId).maybeSingle(),
    supabase.from("attendance").select("member_id, time_in, time_out, source, raw_name").eq("event_id", eventId).in("member_id", scope),
  ]);
  if (!ev) return { error: "Event not found." };
  if (ev.locked) return { error: "Undo the fines before changing attendance." };

  const now = new Date().toISOString();
  const byMember = new Map((existing ?? []).map((a) => [a.member_id as string, a]));
  const upserts = scope
    .filter((m) => wanted.has(m) && !isPresent(byMember.get(m), ev.require_time_out))
    .map((m) => {
      const a = byMember.get(m);
      return {
        org_id: org.id,
        event_id: eventId,
        member_id: m,
        time_in: a?.time_in ?? now,
        time_out: a?.time_out ?? now,
        source: a?.source ?? "manual",
        raw_name: a?.raw_name ?? null,
      };
    });
  const removals = scope.filter((m) => !wanted.has(m) && isPresent(byMember.get(m), ev.require_time_out));

  if (upserts.length) {
    const { error } = await supabase.from("attendance").upsert(upserts, { onConflict: "event_id,member_id" });
    if (error) return { error: dbError(error) };
  }
  if (removals.length) {
    const { error } = await supabase.from("attendance").delete().eq("event_id", eventId).in("member_id", removals);
    if (error) return { error: dbError(error) };
  }
  refreshAll();
  return { ok: `Saved. ${upserts.length} marked present, ${removals.length} marked absent.` };
}

export type ImportRow = { member_id: string; time_in: string | null; time_out: string | null; raw_name: string };

export async function importAttendance(eventId: string, rows: ImportRow[]): Promise<ActionState> {
  const { org } = await requireRole("admin", "officer");
  if (!Array.isArray(rows) || rows.length === 0) return { error: "Nothing to save." };
  if (rows.length > 5000) return { error: "Too many rows." };
  const ok = (t: unknown) => t === null || (typeof t === "string" && ISO.test(t));
  if (rows.some((r) => !UUID.test(r.member_id) || !ok(r.time_in) || !ok(r.time_out))) return { error: "Some rows are malformed." };
  if (new Set(rows.map((r) => r.member_id)).size !== rows.length) return { error: "A member appears twice." };

  const supabase = await createClient();
  const { error } = await supabase.from("attendance").upsert(
    rows.map((r) => ({
      org_id: org.id,
      event_id: eventId,
      member_id: r.member_id,
      time_in: r.time_in,
      time_out: r.time_out,
      raw_name: String(r.raw_name ?? "").slice(0, 200) || null,
      source: "csv",
    })),
    { onConflict: "event_id,member_id" },
  );
  if (error) return { error: dbError(error) };
  refreshAll();
  return { ok: `Saved attendance for ${rows.length} members.` };
}

export async function generateFines(eventId: string): Promise<ActionState> {
  await requireRole("admin", "officer");
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("generate_event_fines", { p_event: eventId });
  if (error) return { error: dbError(error) };
  refreshAll();
  return { ok: `Generated ${data} fine${data === 1 ? "" : "s"}. The event is now locked.` };
}

export async function undoFines(eventId: string): Promise<ActionState> {
  await requireRole("admin");
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("undo_event_fines", { p_event: eventId });
  if (error) return { error: dbError(error) };
  refreshAll();
  return { ok: `Deleted ${data} unpaid fine${data === 1 ? "" : "s"}. Paid fines were kept. The event is unlocked.` };
}

export async function deleteEvent(eventId: string): Promise<ActionState> {
  await requireRole("admin");
  const supabase = await createClient();
  const { error } = await supabase.from("events").delete().eq("id", eventId);
  // 23503: a fine from this event has payments (payments → obligations is restrict).
  if (error) return { error: error.code === "23503" ? "Some fines from this event are paid. Delete those payments first." : dbError(error) };
  refreshAll();
  redirect("/events");
}

export type ScanResult = {
  status: "in" | "out" | "already_in" | "already_out" | "no_time_in" | "unknown" | "locked" | "error";
  message?: string;
  name?: string;
  id_number?: string;
  section?: string | null;
  active?: boolean;
  time_in?: string | null;
  time_out?: string | null;
  late?: boolean;
};

// One door scan. The QR holds "cs1:{card code}"; anything else isn't a member card.
// No refreshAll here: it would re-render on every scan, and the event page is dynamic anyway.
export async function scanCard(eventId: string, raw: string, out: boolean): Promise<ScanResult> {
  await requireRole("admin", "officer");
  const code = typeof raw === "string" && raw.startsWith("cs1:") ? raw.slice(4) : "";
  if (!UUID.test(eventId) || !/^[\w-]{8,64}$/.test(code)) return { status: "unknown" };
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("scan_card", { p_event: eventId, p_code: code, p_out: out === true });
  if (error) return { status: "error", message: dbError(error) };
  return data as ScanResult;
}
