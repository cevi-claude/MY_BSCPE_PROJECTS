import Link from "next/link";
import { requireRole } from "@/lib/auth";
import { formatPeso, toCents } from "@/lib/format";
import { NO_SEMESTER, todayManila } from "@/lib/form";
import { createClient } from "@/lib/supabase/server";
import { EventForm } from "@/components/events/event-form";
import { Chip, DateTile } from "@/components/dashboard/parts";
import { PageHeader, Panel } from "@/components/ui/page";
import { CalendarPlus, ChevronRight } from "lucide-react";

export const instant = false;

export default async function EventsPage() {
  const { org, semester } = await requireRole("admin", "officer");
  const supabase = await createClient();
  const { data: events } = await supabase
    .from("events")
    .select("id, name, date, venue, officer_fine, member_fine, fines_generated, attendance(count)")
    .eq("semester_id", semester?.id ?? NO_SEMESTER)
    .order("date", { ascending: false });

  return (
    <div className="mx-auto grid max-w-4xl gap-5">
      <PageHeader title="Events" sub={semester?.name ?? "No active semester"} />
      <Panel label="New event" icon={CalendarPlus}>
        <EventForm defaults={{ officer_fine: org.default_officer_fine, member_fine: org.default_member_fine, date: todayManila() }} />
      </Panel>
      <ul className="divide-y overflow-hidden rounded-2xl border bg-card">
        {(events ?? []).map((e) => (
          <li key={e.id}>
            <Link href={`/events/${e.id}`} className="flex items-center gap-3 px-4 py-3 hover:bg-surface">
              <DateTile date={e.date} />
              <div className="min-w-0 flex-1">
                <p className="truncate font-semibold">{e.name}</p>
                <p className="truncate text-sm text-muted-foreground">
                  {[e.venue, `${(e.attendance as unknown as { count: number }[])[0]?.count ?? 0} checked in`, `Fines ${formatPeso(toCents(e.officer_fine))} / ${formatPeso(toCents(e.member_fine))}`].filter(Boolean).join(" · ")}
                </p>
              </div>
              <Chip tone={e.fines_generated ? "paid" : "brand"}>{e.fines_generated ? "Fines done" : "Open"}</Chip>
              <ChevronRight className="size-4 flex-none text-muted-foreground" aria-hidden />
            </Link>
          </li>
        ))}
        {!events?.length && <li className="px-4 py-8 text-center text-sm text-muted-foreground">No events yet this semester. Create the first one above.</li>}
      </ul>
    </div>
  );
}
