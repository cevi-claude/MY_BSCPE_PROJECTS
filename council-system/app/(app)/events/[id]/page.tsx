import Link from "next/link";
import { notFound } from "next/navigation";
import { requireRole } from "@/lib/auth";
import { isPresent } from "@/lib/attendance";
import { formatDate, formatPeso, toCents } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";
import { CheckinForm, type CheckinPerson } from "@/components/events/checkin-form";
import { EventForm, type EventFields } from "@/components/events/event-form";
import { ImportAttendance } from "@/components/events/import-attendance";
import { ActionButton } from "@/components/ui/action-button";
import { deleteEvent, generateFines, undoFines } from "../actions";

export const instant = false;

const TABS = { officers: "Officers", members: "Members", import: "Import QR CSV" } as const;
type Tab = keyof typeof TABS;

export default async function EventPage({ params, searchParams }: PageProps<"/events/[id]">) {
  const { org, role } = await requireRole("admin", "officer");
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  const tab: Tab = sp.tab === "members" || sp.tab === "import" ? sp.tab : "officers";
  const supabase = await createClient();

  // One parallel batch. Officer terms are few, so fetch all and filter to the event's semester here.
  const [{ data: event }, { data: roster }, { data: terms }, { data: attendance }, { data: fines }] = await Promise.all([
    supabase
      .from("events")
      .select("id, name, date, venue, description, officer_fine, member_fine, require_time_out, fines_generated, locked, semester_id")
      .eq("id", id)
      .maybeSingle(),
    supabase.from("members").select("id, id_number, full_name, section").eq("active", true).order("full_name"),
    supabase.from("officer_terms").select("member_id, position, semester_id"),
    supabase.from("attendance").select("member_id, time_in, time_out").eq("event_id", id),
    supabase.from("obligation_balances").select("amount, paid").eq("event_id", id).eq("type", "fine"),
  ]);
  if (!event) notFound();

  const position = new Map(
    (terms ?? []).filter((t) => t.semester_id === event.semester_id).map((t) => [t.member_id as string, t.position as string]),
  );
  const att = new Map((attendance ?? []).map((a) => [a.member_id as string, a]));
  const people = (roster ?? []).map((m) => {
    const a = att.get(m.id);
    const present = isPresent(a, event.require_time_out);
    return { ...m, present, partial: !!a?.time_in && !present, position: position.get(m.id) ?? null };
  });
  const officers = people.filter((p) => p.position);
  const members = people.filter((p) => !p.position);
  const rank = (p: string | null) => (p ? org.officer_positions.indexOf(p) + 1 || 999 : 999);
  officers.sort((a, b) => rank(a.position) - rank(b.position));

  const absentOfficers = officers.filter((p) => !p.present).length;
  const absentMembers = members.filter((p) => !p.present).length;
  const officerRate = toCents(event.officer_fine);
  const memberRate = toCents(event.member_fine);
  const preview = (officerRate > 0 ? absentOfficers : 0) + (memberRate > 0 ? absentMembers : 0);
  const previewTotal = absentOfficers * officerRate + absentMembers * memberRate;
  const fineTotal = (fines ?? []).reduce((s, f) => s + toCents(f.amount), 0);
  const paidFines = (fines ?? []).filter((f) => toCents(f.paid) > 0).length;

  const toPerson = (p: (typeof people)[number], detail: string | null): CheckinPerson => ({
    id: p.id, full_name: p.full_name, id_number: p.id_number, detail, present: p.present, partial: p.partial,
  });

  return (
    <div className="grid max-w-4xl gap-6">
      <div>
        <div className="flex justify-between text-sm">
          <Link href="/events" className="text-muted-foreground hover:underline">← Events</Link>
          <Link href={`/reports/attendance/${event.id}`} className="hover:underline">Attendance report →</Link>
        </div>
        <h1 className="text-2xl font-semibold">{event.name}</h1>
        <p className="text-sm text-muted-foreground">
          {formatDate(event.date)}
          {event.venue && ` · ${event.venue}`} · Fines {formatPeso(officerRate)} officer / {formatPeso(memberRate)} member
          {event.require_time_out && " · Time Out required"}
        </p>
        {event.description && <p className="mt-1 text-sm">{event.description}</p>}
      </div>

      <section className="grid gap-3 rounded-lg border p-4 sm:grid-cols-[1fr_auto] sm:items-center">
        <div className="text-sm">
          <p>
            Officers present <strong>{officers.length - absentOfficers}</strong>/{officers.length} · Members present{" "}
            <strong>{members.length - absentMembers}</strong>/{members.length}
          </p>
          {event.fines_generated ? (
            <p className="text-muted-foreground">
              Fines generated: {fines?.length ?? 0} totaling {formatPeso(fineTotal)}, {paidFines} with payments. Attendance is locked.
            </p>
          ) : (
            <p className="text-muted-foreground">
              Generating now would create {preview} fine{preview === 1 ? "" : "s"} totaling {formatPeso(previewTotal)}.
            </p>
          )}
        </div>
        <div className="flex flex-wrap gap-2">
          {!event.fines_generated && (
            <ActionButton
              action={generateFines.bind(null, event.id)}
              confirmText={`Create ${preview} fines totaling ${formatPeso(previewTotal)} and lock attendance?`}
            >
              Generate fines
            </ActionButton>
          )}
          {event.fines_generated && role === "admin" && (
            <ActionButton
              action={undoFines.bind(null, event.id)}
              variant="outline"
              confirmText="Delete this event's unpaid fines and unlock attendance? Paid fines are kept."
            >
              Undo fines
            </ActionButton>
          )}
        </div>
      </section>

      <nav className="flex gap-1 border-b" aria-label="Attendance">
        {(Object.keys(TABS) as Tab[]).map((k) => (
          <Link
            key={k}
            href={`/events/${event.id}?tab=${k}`}
            aria-current={k === tab ? "page" : undefined}
            className="-mb-px border-b-2 border-transparent px-3 py-2 text-sm text-muted-foreground aria-[current=page]:border-primary aria-[current=page]:font-medium aria-[current=page]:text-foreground"
          >
            {TABS[k]}
            {k === "officers" && ` (${officers.length})`}
            {k === "members" && ` (${members.length})`}
          </Link>
        ))}
      </nav>

      {tab === "officers" && (
        <CheckinForm key={`o-${event.locked}`} eventId={event.id} locked={event.locked} people={officers.map((p) => toPerson(p, p.position))} />
      )}
      {tab === "members" && (
        <CheckinForm key={`m-${event.locked}`} eventId={event.id} locked={event.locked} people={members.map((p) => toPerson(p, p.section))} />
      )}
      {tab === "import" &&
        (event.locked ? (
          <p className="text-sm text-muted-foreground">Attendance is locked. Undo the fines to import again.</p>
        ) : (
          <ImportAttendance
            eventId={event.id}
            eventDate={event.date}
            requireTimeOut={event.require_time_out}
            roster={(roster ?? []).map(({ id, id_number, full_name }) => ({ id, id_number, full_name }))}
          />
        ))}

      {!event.locked && (
        <details className="rounded-lg border p-4">
          <summary className="cursor-pointer text-sm font-medium">Edit event</summary>
          <div className="pt-4">
            <EventForm event={event as EventFields} defaults={{ officer_fine: 0, member_fine: 0, date: event.date }} />
          </div>
        </details>
      )}
      {role === "admin" && (
        <div>
          <ActionButton action={deleteEvent.bind(null, event.id)} variant="destructive" confirmText="Delete this event, its attendance, and its unpaid fines?">
            Delete event
          </ActionButton>
        </div>
      )}
    </div>
  );
}
