import Link from "next/link";
import { notFound } from "next/navigation";
import { requireRole } from "@/lib/auth";
import { clockLabel, finesDue, isLate, isPresent } from "@/lib/attendance";
import { formatDate, formatPeso, toCents } from "@/lib/format";
import { todayManila } from "@/lib/form";
import { createClient } from "@/lib/supabase/server";
import { CheckinForm, type CheckinPerson } from "@/components/events/checkin-form";
import { EventForm, type EventFields } from "@/components/events/event-form";
import { ImportAttendance } from "@/components/events/import-attendance";
import { ActionButton } from "@/components/ui/action-button";
import { LinkButton, PageHeader, Panel } from "@/components/ui/page";
import { FileText, Pencil, ScanLine } from "lucide-react";
import { deleteEvent, generateFines, undoFines } from "../actions";

export const instant = false;

const TABS = { officers: "Officers", members: "Members", import: "Import QR CSV" } as const;
type Tab = keyof typeof TABS;

export default async function EventPage({ params, searchParams }: PageProps<"/events/[id]">) {
  const { org, role } = await requireRole("admin", "officer", "adviser");
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  const canEdit = role !== "adviser";
  const tab: Tab = sp.tab === "members" || (sp.tab === "import" && canEdit) ? sp.tab : "officers";
  const supabase = await createClient();

  // One parallel batch. Officer terms are few, so fetch all and filter to the event's semester here.
  const [{ data: event }, { data: roster }, { data: terms }, { data: attendance }, { data: fines }] = await Promise.all([
    supabase
      .from("events")
      .select("id, name, date, venue, description, officer_fine, member_fine, require_time_out, half_fine_no_time_out, late_after, late_fine, fines_generated, locked, semester_id")
      .eq("id", id)
      .maybeSingle(),
    supabase.from("members").select("id, id_number, full_name, section, active").order("full_name"),
    supabase.from("officer_terms").select("member_id, position, semester_id"),
    supabase.from("attendance").select("member_id, time_in, time_out, source").eq("event_id", id),
    supabase.from("obligation_balances").select("amount, paid").eq("event_id", id).eq("type", "fine"),
  ]);
  if (!event) notFound();

  const position = new Map(
    (terms ?? []).filter((t) => t.semester_id === event.semester_id).map((t) => [t.member_id as string, t.position as string]),
  );
  const att = new Map((attendance ?? []).map((a) => [a.member_id as string, a]));
  // Active roster, plus anyone who attended and has been made inactive since.
  const people = (roster ?? []).filter((m) => m.active || att.has(m.id)).map((m) => {
    const a = att.get(m.id);
    const present = isPresent(a, event.require_time_out);
    return { ...m, a, present, partial: !!a?.time_in && !present, late: isLate(a, event.date, event.late_after), position: position.get(m.id) ?? null };
  });
  const officers = people.filter((p) => p.position);
  const members = people.filter((p) => !p.position);
  const rank = (p: string | null) => (p ? org.officer_positions.indexOf(p) + 1 || 999 : 999);
  officers.sort((a, b) => rank(a.position) - rank(b.position));

  const absentOfficers = officers.filter((p) => !p.present).length;
  const absentMembers = members.filter((p) => !p.present).length;
  const officerRate = toCents(event.officer_fine);
  const memberRate = toCents(event.member_fine);
  const lateRate = toCents(event.late_fine);
  const rates = { officer: officerRate, member: memberRate, late: lateRate };
  const { count: preview, total: previewTotal } = finesDue(event, rates, people.map((p) => ({ id: p.id, active: p.active, officer: !!p.position })), att);
  const fineTotal = (fines ?? []).reduce((s, f) => s + toCents(f.amount), 0);
  const paidFines = (fines ?? []).filter((f) => toCents(f.paid) > 0).length;
  const notYet = event.date > todayManila();
  const warning = event.fines_generated || preview === 0 ? null // nothing to charge, nothing to warn about
    : notYet ? "This event hasn't happened yet."
    : !attendance?.length ? "No attendance recorded yet."
    : null;

  const toPerson = (p: (typeof people)[number], detail: string | null): CheckinPerson => ({
    id: p.id, full_name: p.full_name, id_number: p.id_number, detail: p.active ? detail : [detail, "inactive"].filter(Boolean).join(" · "), present: p.present, partial: p.partial, late: p.late,
  });

  const late = people.filter((p) => p.present && p.late).length;
  const stats = [
    ["Officers present", `${officers.length - absentOfficers}/${officers.length}`, "bg-card shadow-card"],
    ["Members present", `${members.length - absentMembers}/${members.length}`, "bg-card shadow-card"],
    ["Late", String(late), late ? "bg-warn-soft text-warn" : "bg-card shadow-card"],
    ["Absent", String(absentOfficers + absentMembers), notYet ? "bg-card shadow-card" : "bg-owed-soft text-owed"],
  ] as const;
  const rateNote = [
    `Officers fined ${formatPeso(officerRate)} · members ${formatPeso(memberRate)}`,
    event.require_time_out && event.half_fine_no_time_out && "half if Time Out is missing",
    event.late_after && lateRate > 0 && `+${formatPeso(lateRate)} if late`,
  ].filter(Boolean).join(" · ");

  return (
    <div className="mx-auto grid max-w-4xl gap-5">
      <PageHeader
        eyebrow={<span className="font-mono text-[11px] font-semibold tracking-[0.08em] text-brand-strong uppercase">{formatDate(event.date)}</span>}
        title={event.name}
        sub={[event.venue, event.late_after && `Late after ${clockLabel(event.late_after)}`, event.require_time_out && "Time Out required"].filter(Boolean).join(" · ")}
        actions={
          <>
            {!event.locked && canEdit && <LinkButton href={`/events/${event.id}/scan`} icon={ScanLine} variant="primary">Scan cards</LinkButton>}
            <LinkButton href={`/reports/attendance/${event.id}`} icon={FileText}>Report</LinkButton>
            {!event.locked && canEdit && (
              <Panel label="Edit" icon={Pencil} variant="outline" wide={false}>
                <EventForm event={event as EventFields} defaults={{ officer_fine: 0, member_fine: 0, date: event.date }} />
              </Panel>
            )}
          </>
        }
      />

      <section className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {stats.map(([label, value, cls]) => (
          <div key={label} className={`rounded-[20px] px-4 py-3.5 ${cls}`}>
            <p className="text-[13px] font-semibold opacity-80">{label}</p>
            <p className="text-[26px] leading-tight font-extrabold tabular-nums">{value}</p>
          </div>
        ))}
      </section>
      {event.description && <p className="text-sm">{event.description}</p>}

      <section className={`grid gap-3 rounded-[22px] px-[18px] py-4 sm:grid-cols-[1fr_auto] sm:items-center ${event.fines_generated ? "bg-paid-soft text-paid" : "bg-owed-soft text-owed"}`}>
        <div className="text-[13px]">
          <p className="text-[15px] font-bold">{event.fines_generated ? "Fines generated" : "Fines not generated"}</p>
          {event.fines_generated
            ? <>{fines?.length ?? 0} fines totaling <b className="tabular-nums">{formatPeso(fineTotal)}</b>, {paidFines} with payments. Attendance is locked.</>
            : <>{warning && <b>{warning} Everyone not checked in would be fined. </b>}Generating creates {preview} fine{preview === 1 ? "" : "s"} totaling <b className="tabular-nums">{formatPeso(previewTotal)}</b>, then locks attendance. Only an admin can undo.</>}
        </div>
        <div className="flex flex-wrap gap-2">
          {!event.fines_generated && canEdit && (
            <ActionButton
              action={generateFines.bind(null, event.id)}
              variant={warning ? "outline" : "default"}
              confirmText={`${warning ? `${warning} ` : ""}Create ${preview} fines totaling ${formatPeso(previewTotal)} and lock attendance?`}
            >
              Generate fines
            </ActionButton>
          )}
          {event.fines_generated && role === "admin" && (
            <ActionButton action={undoFines.bind(null, event.id)} variant="outline" confirmText="Delete this event's unpaid fines and unlock attendance? Paid fines are kept.">
              Undo fines
            </ActionButton>
          )}
        </div>
      </section>

      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 px-0.5">
        <h2 className="text-[17px] font-bold">Attendance</h2>
        <p className="text-[13px] text-muted-foreground">{rateNote}</p>
      </div>
      <nav className="-mt-2 flex gap-1 overflow-x-auto rounded-[14px] bg-muted p-1" aria-label="Attendance">
        {(Object.keys(TABS) as Tab[]).filter((k) => canEdit || k !== "import").map((k) => (
          <Link
            key={k}
            href={`/events/${event.id}?tab=${k}`}
            aria-current={k === tab ? "page" : undefined}
            className="flex h-10 flex-1 items-center justify-center rounded-[10px] px-3 text-sm font-bold whitespace-nowrap text-muted-foreground aria-[current=page]:bg-card aria-[current=page]:text-foreground aria-[current=page]:shadow-[0_1px_3px_rgb(20_23_31/0.12)]"
          >
            {TABS[k]}
            {k === "officers" && ` (${officers.length})`}
            {k === "members" && ` (${members.length})`}
          </Link>
        ))}
      </nav>

      {tab === "officers" && (
        <CheckinForm key={`o-${event.locked}`} eventId={event.id} locked={event.locked || !canEdit} people={officers.map((p) => toPerson(p, p.position))} />
      )}
      {tab === "members" && (
        <CheckinForm key={`m-${event.locked}`} eventId={event.id} locked={event.locked || !canEdit} people={members.map((p) => toPerson(p, p.section))} />
      )}
      {tab === "import" &&
        (event.locked ? (
          <p className="rounded-2xl border bg-card px-4 py-6 text-center text-sm text-muted-foreground">Attendance is locked. Undo the fines to import again.</p>
        ) : (
          <ImportAttendance
            eventId={event.id}
            eventDate={event.date}
            requireTimeOut={event.require_time_out}
            lateAfter={event.late_after}
            roster={(roster ?? []).filter((m) => m.active).map(({ id, id_number, full_name }) => ({ id, id_number, full_name }))}
          />
        ))}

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
