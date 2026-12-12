import Link from "next/link";
import { requireRole } from "@/lib/auth";
import { NO_SEMESTER, todayManila } from "@/lib/form";
import { createClient } from "@/lib/supabase/server";
import { EventForm } from "@/components/events/event-form";
import { SemesterChips } from "@/components/reports/semester-chips";
import { Section } from "@/components/dashboard/parts";
import { PageHeader, Panel } from "@/components/ui/page";
import { CalendarPlus } from "lucide-react";

export const instant = false;

type EventRow = { id: string; name: string; date: string; venue: string | null; fines_generated: boolean; attendance: { count: number }[] };

// Where the event is in its life, so the list reads as a to-do: past events still need fines.
// stub: the ticket stub's colours; stamp: the rotated label's colour.
function status(e: EventRow, today: string) {
  if (e.fines_generated) return { label: "Fines done", stub: "bg-muted text-muted-foreground", stamp: "text-paid" };
  if (e.date > today) return { label: "Upcoming", stub: "bg-brand-soft text-brand-strong", stamp: "text-brand-strong" };
  if (e.date === today) return { label: "Today", stub: "bg-primary text-primary-foreground", stamp: "text-brand-strong" };
  return { label: "Needs fines", stub: "bg-owed-soft text-owed", stamp: "text-owed" };
}
const mon = new Intl.DateTimeFormat("en-PH", { month: "short", timeZone: "Asia/Manila" });
const day = new Intl.DateTimeFormat("en-PH", { day: "numeric", timeZone: "Asia/Manila" });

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

  // Events as tickets: a dated stub, a dashed tear line with notches, and a stamped status.
  const list = (rows: EventRow[]) => (
    <ul className="grid grid-cols-[minmax(0,1fr)] gap-3 sm:grid-cols-[repeat(auto-fill,minmax(320px,1fr))]">
      {rows.map((e) => {
        const s = status(e, today);
        const d = new Date(`${e.date}T00:00:00+08:00`);
        return (
          <li key={e.id}>
            <Link href={`/events/${e.id}`} className="relative flex h-full overflow-hidden rounded-[20px] bg-card shadow-card transition-transform hover:-translate-y-0.5">
              <span aria-hidden className="absolute -top-[9px] left-[83px] size-[18px] rounded-full bg-background" />
              <span aria-hidden className="absolute -bottom-[9px] left-[83px] size-[18px] rounded-full bg-background" />
              <span className={`flex w-[92px] flex-none flex-col items-center justify-center border-r-2 border-dashed border-input py-[18px] ${s.stub}`}>
                <span className="font-mono text-xs font-semibold uppercase">{mon.format(d)}</span>
                <span className="text-[30px] leading-none font-extrabold">{day.format(d)}</span>
              </span>
              <span className="flex min-w-0 flex-1 flex-col gap-2 px-4 py-3.5">
                <span className="line-clamp-2 text-base font-bold">{e.name}</span>
                {/* Check-ins first: a long venue truncates, not the count. */}
                <span className="truncate text-[13px] text-muted-foreground">
                  {[`${e.attendance[0]?.count ?? 0} checked in`, e.venue].filter(Boolean).join(" · ")}
                </span>
                <span className={`-rotate-3 self-start rounded-md border-2 border-current px-2 py-0.5 font-mono text-[11px] font-semibold tracking-[0.08em] uppercase ${s.stamp}`}>
                  {s.label}
                </span>
              </span>
            </Link>
          </li>
        );
      })}
    </ul>
  );

  return (
    <div className="mx-auto grid max-w-6xl gap-5">
      <PageHeader
        eyebrow={<span className="font-mono text-[11px] font-semibold tracking-[0.08em] text-brand-strong uppercase">{semester?.name ?? "No active semester"}</span>}
        title="Events"
        actions={role !== "adviser" && isActive && (
          <Panel label="New event" icon={CalendarPlus} wide={false}>
            <EventForm defaults={{ officer_fine: org.default_officer_fine, member_fine: org.default_member_fine, date: today }} />
          </Panel>
        )}
      />
      {(semesters ?? []).length > 1 && (
        <nav className="flex flex-wrap gap-2" aria-label="Semester">
          <SemesterChips path="/events" semesters={semesters ?? []} current={semId} />
        </nav>
      )}
      {upcoming.length > 0 && <Section title="Coming up">{list(upcoming)}</Section>}
      {past.length > 0 && <Section title="Past">{list(past)}</Section>}
      {!events.length && (
        <p className="rounded-card bg-card px-4 py-8 text-center text-sm text-muted-foreground shadow-card">{isActive ? "No events yet this semester. Create the first one with New event." : "No events in this semester."}</p>
      )}
    </div>
  );
}
