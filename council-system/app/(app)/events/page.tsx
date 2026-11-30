import Link from "next/link";
import { requireRole } from "@/lib/auth";
import { formatDate, formatPeso, toCents } from "@/lib/format";
import { NO_SEMESTER, todayManila } from "@/lib/form";
import { createClient } from "@/lib/supabase/server";
import { EventForm } from "@/components/events/event-form";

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
    <div className="grid max-w-4xl gap-5">
      <div>
        <h1 className="text-2xl font-semibold">Events</h1>
        <p className="text-sm text-muted-foreground">{semester?.name ?? "No active semester"}</p>
      </div>
      <details className="rounded-lg border p-4">
        <summary className="cursor-pointer text-sm font-medium">New event</summary>
        <div className="pt-4">
          <EventForm defaults={{ officer_fine: org.default_officer_fine, member_fine: org.default_member_fine, date: todayManila() }} />
        </div>
      </details>
      <ul className="divide-y rounded-lg border">
        {(events ?? []).map((e) => (
          <li key={e.id}>
            <Link href={`/events/${e.id}`} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 hover:bg-muted/50">
              <div>
                <p className="font-medium">{e.name}</p>
                <p className="text-sm text-muted-foreground">
                  {formatDate(e.date)}
                  {e.venue && ` · ${e.venue}`} · {(e.attendance as unknown as { count: number }[])[0]?.count ?? 0} checked in
                </p>
              </div>
              <div className="text-right text-sm">
                <p className="text-muted-foreground">
                  Fines {formatPeso(toCents(e.officer_fine))} / {formatPeso(toCents(e.member_fine))}
                </p>
                <p className={e.fines_generated ? "text-muted-foreground" : "font-medium"}>
                  {e.fines_generated ? "Fines generated" : "Attendance open"}
                </p>
              </div>
            </Link>
          </li>
        ))}
        {!events?.length && <li className="px-4 py-6 text-center text-sm text-muted-foreground">No events this semester.</li>}
      </ul>
    </div>
  );
}
