import { requireRole } from "@/lib/auth";
import { todayManila } from "@/lib/form";
import { createClient } from "@/lib/supabase/server";
import { ReminderList, type Reminder } from "@/components/reminders/reminder-list";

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
    <div className="grid max-w-4xl gap-6">
      <div>
        <h1 className="text-2xl font-semibold">Reminders</h1>
        <p className="text-sm text-muted-foreground">Copy the caption, post it, then mark it posted. Schedule reminders from an announcement.</p>
      </div>
      <section className="grid gap-2">
        <h2 className="font-semibold">Due now ({due.length})</h2>
        <ReminderList reminders={due} today={today} />
      </section>
      <section className="grid gap-2">
        <h2 className="font-semibold">Upcoming ({later.length})</h2>
        <ReminderList reminders={later} today={today} />
      </section>
      <section className="grid gap-2">
        <h2 className="font-semibold">Recently done</h2>
        <ReminderList reminders={(done ?? []) as unknown as Reminder[]} today={today} />
      </section>
    </div>
  );
}
