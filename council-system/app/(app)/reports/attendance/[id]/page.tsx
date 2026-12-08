import Link from "next/link";
import { notFound } from "next/navigation";
import { requireRole } from "@/lib/auth";
import { clockLabel, isLate, isPresent, noTimeOut } from "@/lib/attendance";
import { formatDate, formatPeso, toCents } from "@/lib/format";
import { todayManila } from "@/lib/form";
import { createClient } from "@/lib/supabase/server";
import { ExportButtons } from "@/components/reports/export-buttons";
import { Letterhead, ReportSection, Signatures, reportTable } from "@/components/reports/letterhead";
import { PrintButton } from "@/components/reports/print-button";

export const instant = false;

const timeFmt = new Intl.DateTimeFormat("en-PH", { timeStyle: "short", timeZone: "Asia/Manila" });
const time = (iso: string | null | undefined) => (iso ? timeFmt.format(new Date(iso)) : "");

export default async function AttendanceReportPage({ params }: PageProps<"/reports/attendance/[id]">) {
  const { org } = await requireRole("admin", "officer", "adviser");
  const { id } = await params;
  const supabase = await createClient();

  const [{ data: event }, { data: members }, { data: terms }, { data: attendance }, { data: fines }] = await Promise.all([
    supabase.from("events").select("id, name, date, venue, require_time_out, half_fine_no_time_out, late_after, semester_id, officer_fine, member_fine").eq("id", id).maybeSingle(),
    supabase.from("members").select("id, id_number, full_name, section, active").order("full_name"),
    supabase.from("officer_terms").select("member_id, position, semester_id"),
    supabase.from("attendance").select("member_id, time_in, time_out, source").eq("event_id", id),
    supabase.from("obligations").select("member_id, amount").eq("event_id", id).eq("type", "fine"),
  ]);
  if (!event) notFound();

  const position = new Map((terms ?? []).filter((t) => t.semester_id === event.semester_id).map((t) => [t.member_id as string, t.position as string]));
  const att = new Map((attendance ?? []).map((a) => [a.member_id as string, a]));
  const fine = new Map((fines ?? []).map((f) => [f.member_id as string, toCents(f.amount)]));
  const rank = (p: string) => org.officer_positions.indexOf(p) + 1 || 999;
  const upcoming = event.date > todayManila(); // nobody is absent from an event that hasn't happened

  // Active roster, plus anyone who attended or was fined even if they've left since.
  const rows = (members ?? [])
    .filter((m) => m.active || att.has(m.id) || fine.has(m.id))
    .map((m) => {
      const a = att.get(m.id);
      return {
        ...m,
        role: position.get(m.id) ?? null,
        time_in: a?.time_in ?? null,
        time_out: a?.time_out ?? null,
        present: isPresent(a, event.require_time_out),
        noOut: noTimeOut(a, event.require_time_out),
        late: isLate(a, event.date, event.late_after),
        fine: fine.get(m.id) ?? 0,
      };
    })
    .sort((a, b) => (a.role ? rank(a.role) : 1000) - (b.role ? rank(b.role) : 1000) || a.full_name.localeCompare(b.full_name));
  const officers = rows.filter((r) => r.role);
  const regulars = rows.filter((r) => !r.role);
  const status = (r: (typeof rows)[number]) => upcoming ? "—" : (r.present ? "Present" : r.noOut ? "No Time Out" : "Absent") + (r.late ? " (late)" : "");
  const count = (list: typeof rows) => {
    const noOut = list.filter((r) => r.noOut).length;
    return `${list.filter((r) => r.present).length} present, ${noOut ? `${noOut} no Time Out, ` : ""}${list.filter((r) => !r.present && !r.noOut).length} absent${event.late_after ? `, ${list.filter((r) => r.late).length} late` : ""}`;
  };
  const totalFines = rows.reduce((s, r) => s + r.fine, 0);

  const table = (list: typeof rows, detail: (r: (typeof rows)[number]) => string | null) => (
    <table className={reportTable}>
      <thead>
        <tr><th>Name</th><th>ID number</th><th>{list === officers ? "Position" : "Section"}</th><th>Time In</th><th>Time Out</th><th>Status</th><th className="text-right!">Fine</th></tr>
      </thead>
      <tbody>
        {list.map((r) => (
          <tr key={r.id}>
            <td>{r.full_name}</td>
            <td>{r.id_number}</td>
            <td>{detail(r)}</td>
            <td>{time(r.time_in)}</td>
            <td>{time(r.time_out)}</td>
            <td className={r.present || upcoming ? "" : "font-semibold text-red-700"}>{status(r)}</td>
            <td className="text-right tabular-nums">{r.fine ? formatPeso(r.fine) : ""}</td>
          </tr>
        ))}
        {list.length === 0 && <tr><td colSpan={7} className="text-center text-neutral-500">None</td></tr>}
      </tbody>
    </table>
  );

  return (
    <div className="mx-auto grid max-w-4xl grid-cols-1 text-neutral-900">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2 print:hidden">
        <Link href={`/events/${event.id}`} className="text-sm text-muted-foreground hover:underline">← Event</Link>
        <div className="flex flex-wrap gap-2">
          <ExportButtons
            filename={`${org.short_name} attendance ${event.name} ${event.date}`}
            columns={["Name", "ID Number", "Role", "Section", "Time In", "Time Out", "Status", "Fine (PHP)"]}
            rows={rows.map((r) => [r.full_name, r.id_number, r.role ?? "Member", r.section, time(r.time_in), time(r.time_out), status(r), r.fine / 100])}
          />
          <PrintButton />
        </div>
      </div>

      <Letterhead
        org={org}
        title={`Attendance Report · ${event.name}`}
        subtitle={`${formatDate(event.date)}${event.venue ? ` · ${event.venue}` : ""}${event.late_after ? ` · Late after ${clockLabel(event.late_after)}` : ""}${event.require_time_out ? ` · Time Out required${event.half_fine_no_time_out ? ", half fine if missing" : ""}` : ""}`}
      />

      <p className="text-center text-xs">
        {upcoming
          ? `Not held yet · ${officers.length} officers, ${regulars.length} members expected`
          : `Officers: ${count(officers)} · Members: ${count(regulars)} · Fines: ${formatPeso(totalFines)}`}
      </p>

      <ReportSection title={`Officers (${officers.length})`}>{table(officers, (r) => r.role)}</ReportSection>
      <ReportSection title={`Members (${regulars.length})`}>{table(regulars, (r) => r.section)}</ReportSection>

      <Signatures people={[{ role: "Secretary" }, { role: "Prepared by" }, { role: "Adviser" }]} />
    </div>
  );
}
