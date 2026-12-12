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
  const recent = (done ?? []) as unknown as Reminder[];
  const missed = list.filter((r) => isMissed(r, today));
  const due = list.filter((r) => r.due_date <= today && !isMissed(r, today));
  const later = list.filter((r) => r.due_date > today);

  return (
    <div className="mx-auto grid max-w-6xl gap-5">
      <PageHeader title="Reminders" sub="What to post, where, and when. The app never posts for you. Schedule reminders from an announcement." />
      {!list.length && !recent.length ? (
        <p className="rounded-[22px] bg-card px-4 py-6 text-center text-sm text-muted-foreground shadow-card">
          No reminders yet. They come from announcements linked to an event: open one and use Schedule reminders.{" "}
          <Link href="/announcements" className="font-semibold text-brand-strong">Go to Announcements</Link>
        </p>
      ) : (
        <div className="grid items-start gap-5 lg:grid-cols-2">
          <div className="grid gap-5">
            <Section title="Due now">
              {due.length ? (
                <ReminderList reminders={due} today={today} />
              ) : (
                <p className="rounded-[22px] bg-paid-soft px-4 py-5 text-center text-sm font-semibold text-paid">All caught up for today.</p>
              )}
            </Section>
            {later.length > 0 && (
              <Section title="Upcoming">
                <ReminderList reminders={later} today={today} />
              </Section>
            )}
          </div>
          <div className="grid gap-5">
            {missed.length > 0 && (
              <Section title="Missed">
                <ReminderList reminders={missed} today={today} />
                <ActionButton action={skipMissedReminders} variant="ghost" confirmText={`Skip ${missed.length} missed reminder${missed.length === 1 ? "" : "s"}? Their events are over.`}>
                  Skip all missed
                </ActionButton>
              </Section>
            )}
            {recent.length > 0 && (
              <Section title="Recently done">
                <ReminderList reminders={recent} today={today} />
              </Section>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
