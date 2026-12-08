import Link from "next/link";
import { requireRole } from "@/lib/auth";
import { todayManila } from "@/lib/form";
import { createClient } from "@/lib/supabase/server";
import { isMissed, ReminderList, type Reminder } from "@/components/reminders/reminder-list";
import { Section } from "@/components/dashboard/parts";
import { ActionButton } from "@/components/ui/action-button";
import { PageHeader } from "@/components/ui/page";
import { skipMissedReminders } from "../announcements/actions";

export const instant = false;

const COLS = "id, announcement_id, platform, caption, due_date, status, posted_at, event:events(name, date), poster:profiles!reminders_posted_by_fkey(full_name, member:members(full_name))";

// The PRO's to-do list: what to post and when.
export default async function RemindersPage() {
  await requireRole("admin", "officer");
  const today = todayManila();
  const supabase = await createClient();
  const [{ data: pending }, { data: done }] = await Promise.all([
    supabase.from("reminders").select(COLS).eq("status", "pending").order("due_date"),
    supabase.from("reminders").select(COLS).neq("status", "pending").order("posted_at", { ascending: false, nullsFirst: false }).limit(20),
  ]);
  const list = (pending ?? []) as unknown as Reminder[];
  const missed = list.filter((r) => isMissed(r, today));
  const due = list.filter((r) => r.due_date <= today && !isMissed(r, today));
  const later = list.filter((r) => r.due_date > today);
  const recent = (done ?? []) as unknown as Reminder[];

  return (
    <div className="mx-auto grid max-w-3xl gap-5">
      <PageHeader title="Reminders" sub="Copy the caption, post it, then mark it posted. Schedule reminders from an announcement." />
      {!list.length && !recent.length ? (
        <p className="rounded-2xl border bg-card px-4 py-6 text-center text-sm text-muted-foreground">
          No reminders yet. They come from announcements linked to an event: open one and use Schedule reminders.{" "}
          <Link href="/announcements" className="font-semibold text-brand-strong">Go to Announcements</Link>
        </p>
      ) : (
        <>
          <Section title={`Due now (${due.length})`}>
            <ReminderList reminders={due} today={today} />
          </Section>
          {missed.length > 0 && (
            <Section title={`Missed (${missed.length})`}>
              <ActionButton action={skipMissedReminders} variant="outline" confirmText={`Skip ${missed.length} missed reminder${missed.length === 1 ? "" : "s"}? Their events are over.`}>
                Skip all missed
              </ActionButton>
              <ReminderList reminders={missed} today={today} />
            </Section>
          )}
          <Section title={`Upcoming (${later.length})`}>
            <ReminderList reminders={later} today={today} />
          </Section>
          {recent.length > 0 && (
            <Section title="Recently done">
              <ReminderList reminders={recent} today={today} />
            </Section>
          )}
        </>
      )}
    </div>
  );
}
