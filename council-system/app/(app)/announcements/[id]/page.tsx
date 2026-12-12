import { notFound } from "next/navigation";
import { requireRole } from "@/lib/auth";
import { todayManila } from "@/lib/form";
import { formatDate } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";
import { AnnouncementForm, type AnnouncementFields } from "@/components/announcements/announcement-form";
import { ReminderList, type Reminder } from "@/components/reminders/reminder-list";
import { ScheduleForm } from "@/components/reminders/schedule-form";
import { ActionButton } from "@/components/ui/action-button";
import { Chip, Section } from "@/components/dashboard/parts";
import { Card, PageHeader, Panel } from "@/components/ui/page";
import { CalendarPlus } from "lucide-react";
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
      .select("id, announcement_id, platform, caption, due_date, status, posted_at, event:events(name, date), poster:profiles!reminders_posted_by_fkey(full_name, member:members(full_name))")
      .eq("announcement_id", id)
      .order("due_date"),
    supabase.from("reminders").select("platform").limit(200),
  ]);
  if (!a) notFound();
  const today = todayManila();
  const event = (events ?? []).find((e) => e.id === a.event_id);

  return (
    <div className="mx-auto grid max-w-3xl gap-5">
      <PageHeader
        eyebrow={<Chip tone={a.status === "draft" ? "warn" : "paid"}>{a.status === "draft" ? "Draft" : "Published"}</Chip>}
        title={a.title}
        sub={event ? `${event.name} · ${formatDate(event.date)}` : undefined}
      />

      <Card>
        <AnnouncementForm announcement={a as AnnouncementFields} events={events ?? []} orgShort={org.short_name} />
      </Card>

      <Section title="Posting reminders">
        {!a.event_id ? (
          <p className="text-sm text-muted-foreground">Pick a related event and save to schedule reminders before it.</p>
        ) : event && event.date < today ? (
          <p className="text-sm text-muted-foreground">{event.name} has passed, so there are no reminders left to schedule.</p>
        ) : (
          <Panel label="Schedule reminders" icon={CalendarPlus} variant="outline" wide={false}>
            <ScheduleForm announcementId={a.id} knownPlatforms={(platforms ?? []).map((p) => p.platform)} />
          </Panel>
        )}
        <ReminderList reminders={(reminders ?? []) as unknown as Reminder[]} today={today} showEvent={false} empty="No reminders scheduled yet." />
      </Section>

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
