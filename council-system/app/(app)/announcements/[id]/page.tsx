import Link from "next/link";
import { notFound } from "next/navigation";
import { requireRole } from "@/lib/auth";
import { todayManila } from "@/lib/form";
import { createClient } from "@/lib/supabase/server";
import { AnnouncementForm, type AnnouncementFields } from "@/components/announcements/announcement-form";
import { ReminderList, type Reminder } from "@/components/reminders/reminder-list";
import { ScheduleForm } from "@/components/reminders/schedule-form";
import { ActionButton } from "@/components/ui/action-button";
import { deleteAnnouncement } from "../actions";

export const instant = false;

export default async function AnnouncementPage({ params }: PageProps<"/announcements/[id]">) {
  const { org, role } = await requireRole("admin", "officer");
  const { id } = await params;
  const supabase = await createClient();
  const [{ data: a }, { data: events }, { data: reminders }, { data: platforms }] = await Promise.all([
    supabase.from("announcements").select("id, title, body, event_id, status").eq("id", id).maybeSingle(),
    supabase.from("events").select("id, name, date, venue").order("date", { ascending: false }).limit(50),
    supabase
      .from("reminders")
      .select("id, platform, caption, due_date, status, posted_at, event:events(name)")
      .eq("announcement_id", id)
      .order("due_date"),
    supabase.from("reminders").select("platform").limit(200),
  ]);
  if (!a) notFound();

  return (
    <div className="grid max-w-5xl gap-6">
      <div>
        <Link href="/announcements" className="text-sm text-muted-foreground hover:underline">← Announcements</Link>
        <h1 className="text-2xl font-semibold">{a.title}</h1>
      </div>

      <AnnouncementForm announcement={a as AnnouncementFields} events={events ?? []} orgShort={org.short_name} />

      <section className="grid gap-3">
        <h2 className="font-semibold">Posting reminders</h2>
        {a.event_id ? (
          <div className="rounded-lg border p-4">
            <ScheduleForm announcementId={a.id} knownPlatforms={(platforms ?? []).map((p) => p.platform)} />
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">Pick a related event and save to schedule reminders before it.</p>
        )}
        <ReminderList reminders={(reminders ?? []) as unknown as Reminder[]} today={todayManila()} showEvent={false} />
      </section>

      {role === "admin" && (
        <div>
          <ActionButton action={deleteAnnouncement.bind(null, a.id)} variant="destructive" confirmText="Delete this announcement and its reminders?">
            Delete announcement
          </ActionButton>
        </div>
      )}
    </div>
  );
}
