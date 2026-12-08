import Link from "next/link";
import { requireRole } from "@/lib/auth";
import { NO_SEMESTER, todayManila } from "@/lib/form";
import { createClient } from "@/lib/supabase/server";
import { EventForm } from "@/components/events/event-form";
import { SemesterChips } from "@/components/reports/semester-chips";
import { Chip, DateTile, Section } from "@/components/dashboard/parts";
import { PageHeader, Panel } from "@/components/ui/page";
import { CalendarPlus, ChevronRight } from "lucide-react";

export const instant = false;

type EventRow = { id: string; name: string; date: string; venue: string | null; fines_generated: boolean; attendance: { count: number }[] };

// Where the event is in its life, so the list reads as a to-do: past events still need fines.
function status(e: EventRow, today: string): [tone: "brand" | "owed" | "paid", label: string] {
  if (e.fines_generated) return ["paid", "Fines done"];
  if (e.date > today) return ["brand", "Upcoming"];
  if (e.date === today) return ["brand", "Today"];
  return ["owed", "Needs fines"];
}

export default async function EventsPage({ searchParams }: PageProps<"/events">) {
  const { org, semester: active, role } = await requireRole("admin", "officer", "adviser");
  const { semester: wanted } = await searchParams;
  const semId = (typeof wanted === "string" && wanted) || active?.id || NO_SEMESTER;
  const supabase = await createClient();
  const [{ data: semesters }, { data }] = await Promise.all([
    supabase.from("semesters").select("id, name").order("created_at", { ascending: false }),
    supabase
      .from("events")
      .select("id, name, date, venue, fines_generated, attendance(count)")
      .eq("semester_id", semId)
      .order("date", { ascending: false }),
  ]);
  const semester = (semesters ?? []).find((s) => s.id === semId);
  const isActive = semId === active?.id; // new events always go into the active semester
  const today = todayManila();
  const events = (data ?? []) as unknown as EventRow[];
  const upcoming = events.filter((e) => e.date >= today).reverse(); // soonest first
  const past = events.filter((e) => e.date < today);

  const list = (rows: EventRow[]) => (
    <ul className="divide-y overflow-hidden rounded-2xl border bg-card">
      {rows.map((e) => {
        const [tone, label] = status(e, today);
        return (
          <li key={e.id}>
            <Link href={`/events/${e.id}`} className="flex items-center gap-3 px-4 py-3 hover:bg-surface">
              <DateTile date={e.date} />
              <div className="min-w-0 flex-1">
                <p className="line-clamp-2 font-semibold">{e.name}</p>
                {/* Check-ins first: a long venue truncates, not the count. */}
                <p className="truncate text-sm text-muted-foreground">
                  {[`${e.attendance[0]?.count ?? 0} checked in`, e.venue].filter(Boolean).join(" · ")}
                </p>
              </div>
              <Chip tone={tone}>{label}</Chip>
              <ChevronRight className="size-4 flex-none text-muted-foreground" aria-hidden />
            </Link>
          </li>
        );
      })}
    </ul>
  );

  return (
    <div className="mx-auto grid max-w-4xl gap-5">
      <PageHeader title="Events" sub={semester?.name ?? "No active semester"} />
      {(semesters ?? []).length > 1 && (
        <nav className="flex flex-wrap gap-2" aria-label="Semester">
          <SemesterChips path="/events" semesters={semesters ?? []} current={semId} />
        </nav>
      )}
      {role !== "adviser" && isActive && (
        <Panel label="New event" icon={CalendarPlus}>
          <EventForm defaults={{ officer_fine: org.default_officer_fine, member_fine: org.default_member_fine, date: today }} />
        </Panel>
      )}
      {upcoming.length > 0 && <Section title="Coming up">{list(upcoming)}</Section>}
      {past.length > 0 && <Section title="Past">{list(past)}</Section>}
      {!events.length && (
        <p className="rounded-2xl border bg-card px-4 py-8 text-center text-sm text-muted-foreground">{isActive ? "No events yet this semester. Create the first one above." : "No events in this semester."}</p>
      )}
    </div>
  );
}
