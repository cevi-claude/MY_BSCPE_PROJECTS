import { requireRole } from "@/lib/auth";
import { todayManila } from "@/lib/form";
import { createClient } from "@/lib/supabase/server";
import { ReminderList, type Reminder } from "@/components/reminders/reminder-list";
import { Section } from "@/components/dashboard/parts";
import { PageHeader } from "@/components/ui/page";

export const instant = false;

const COLS = "id, platform, caption, due_date, status, posted_at, event:events(name)";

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
  const due = list.filter((r) => r.due_date <= today);
  const later = list.filter((r) => r.due_date > today);

  return (
    <div className="mx-auto grid max-w-3xl gap-5">
      <PageHeader title="Reminders" sub="Copy the caption, post it, then mark it posted. Schedule reminders from an announcement." />
      <Section title={`Due now (${due.length})`}>
        <ReminderList reminders={due} today={today} />
      </Section>
      <Section title={`Upcoming (${later.length})`}>
        <ReminderList reminders={later} today={today} />
      </Section>
      <Section title="Recently done">
        <ReminderList reminders={(done ?? []) as unknown as Reminder[]} today={today} />
      </Section>
    </div>
  );
}
