"use server";

import { refreshAll } from "@/lib/fresh";
import { redirect } from "next/navigation";
import { requireRole } from "@/lib/auth";
import { daysBeforeDate, REMINDER_OFFSETS, reminderCaption } from "@/lib/captions";
import { dbError, optional, text, todayManila, type ActionState } from "@/lib/form";
import { createClient } from "@/lib/supabase/server";

export async function saveAnnouncement(_: ActionState, fd: FormData): Promise<ActionState> {
  const { org } = await requireRole("admin", "officer");
  const id = text(fd, "id");
  const row = {
    title: text(fd, "title"),
    body: text(fd, "body"),
    event_id: optional(fd, "event_id"),
    status: text(fd, "status") === "published" ? "published" : "draft",
  };
  if (!row.title) return { error: "Title is required." };

  const supabase = await createClient();
  if (id) {
    const { error } = await supabase.from("announcements").update(row).eq("id", id);
    if (error) return { error: dbError(error) };
    refreshAll();
    return { ok: row.status === "published" ? "Saved and published to members." : "Saved as draft." };
  }
  const { data, error } = await supabase.from("announcements").insert({ ...row, org_id: org.id }).select("id").single();
  if (error) return { error: dbError(error) };
  refreshAll();
  redirect(`/announcements/${data.id}`);
}

export async function deleteAnnouncement(id: string): Promise<ActionState> {
  await requireRole("admin");
  const supabase = await createClient();
  const { error } = await supabase.from("announcements").delete().eq("id", id);
  if (error) return { error: dbError(error) };
  refreshAll();
  redirect("/announcements");
}

// One reminder per (offset × platform) before the announcement's event. Past dates are skipped.
export async function scheduleReminders(_: ActionState, fd: FormData): Promise<ActionState> {
  const { org } = await requireRole("admin", "officer");
  const offsets = fd.getAll("offset").map(Number).filter((n) => REMINDER_OFFSETS.includes(n));
  const platforms = [...new Set([...fd.getAll("platform").map(String), text(fd, "other_platform")].map((p) => p.trim()).filter(Boolean))];
  if (!offsets.length) return { error: "Pick at least one day." };
  if (!platforms.length) return { error: "Pick at least one platform." };

  const supabase = await createClient();
  const { data: a } = await supabase
    .from("announcements")
    .select("id, title, body, event:events(id, name, date, venue)")
    .eq("id", text(fd, "announcement_id"))
    .maybeSingle();
  const event = a?.event as unknown as { id: string; name: string; date: string; venue: string | null } | null;
  if (!a || !event) return { error: "Link this announcement to an event first." };

  const today = todayManila();
  const rows = offsets.flatMap((n) =>
    platforms.map((platform) => ({
      org_id: org.id,
      announcement_id: a.id,
      event_id: event.id,
      platform: platform.slice(0, 60),
      due_date: daysBeforeDate(event.date, n),
      caption: reminderCaption({ title: a.title, body: a.body, orgShort: org.short_name, event }, n, platform),
    })),
  );
  const upcoming = rows.filter((r) => r.due_date >= today);
  if (!upcoming.length) return { error: "All those dates have already passed." };

  const { data: added, error } = await supabase
    .from("reminders")
    .upsert(upcoming, { onConflict: "announcement_id,platform,due_date", ignoreDuplicates: true })
    .select("id");
  if (error) return { error: dbError(error) };
  refreshAll();
  const n = added?.length ?? 0;
  const past = rows.length - upcoming.length;
  const dupes = upcoming.length - n;
  const notes = [past && `${past} already past`, dupes && `${dupes} already scheduled`].filter(Boolean).join(", ");
  return { ok: `Scheduled ${n} reminder${n === 1 ? "" : "s"}${notes ? ` (skipped ${notes})` : ""}.` };
}

export async function setReminderStatus(id: string, status: "pending" | "posted" | "skipped"): Promise<ActionState> {
  const { user } = await requireRole("admin", "officer");
  const supabase = await createClient();
  const posted = status === "posted";
  const { error } = await supabase
    .from("reminders")
    .update({ status, posted_by: posted ? user.id : null, posted_at: posted ? new Date().toISOString() : null })
    .eq("id", id);
  if (error) return { error: dbError(error) };
  refreshAll();
  return null; // the row moves to another section; that is the feedback
}

// Pending reminders whose event already happened: their countdown can never be posted.
export async function skipMissedReminders(): Promise<ActionState> {
  await requireRole("admin", "officer");
  const supabase = await createClient();
  const { data: missed } = await supabase
    .from("reminders")
    .select("id, event:events!inner(date)")
    .eq("status", "pending")
    .lt("event.date", todayManila());
  if (!missed?.length) return { ok: "Nothing to skip." };
  const { error } = await supabase.from("reminders").update({ status: "skipped" }).in("id", missed.map((r) => r.id));
  if (error) return { error: dbError(error) };
  refreshAll();
  return null;
}
