import { requireRole } from "@/lib/auth";
import { isPresent } from "@/lib/attendance";
import { NO_SEMESTER, todayManila } from "@/lib/form";
import { formatDate, toCents } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";
import { approvedDuring, laterThan, termCash, type Sem } from "@/lib/wrapup";
import { Letterhead, Signatures } from "@/components/reports/letterhead";
import { PrintButton } from "@/components/reports/print-button";
import { ReportFrame } from "@/components/reports/report-frame";
import { SemesterChips } from "@/components/reports/semester-chips";
import { WrapUpBody } from "@/components/reports/wrap-up";

export const metadata = { title: "Semester wrap-up" };
export const instant = false;

type Summary = { income: number; expenses: number; income_by_category: Record<string, number>; unpaid_by_type: Record<string, number> };
type Ev = { id: string; name: string; date: string; require_time_out: boolean; attendance: { member_id: string; time_in: string | null; time_out: string | null }[] };
const INCOME = [["due", "Semester dues"], ["fine", "Fines"], ["collectible", "Collectibles"], ["contribution", "Contributions"]] as const;
const PAGE = 1000; // Supabase returns at most this many rows per request

// People sign this page, so a failed query must stop it rather than print as ₱0.00.
function must<T>({ data, error }: { data: T | null; error: { message: string } | null }): T {
  if (error || data === null) throw new Error(error?.message ?? "The wrap-up couldn't load.");
  return data;
}

export default async function WrapUpPage({ searchParams }: PageProps<"/reports/wrap-up">) {
  const { org, semester: active } = await requireRole("admin", "officer", "adviser");
  const { semester: wanted } = await searchParams;
  const semId = (typeof wanted === "string" && wanted) || active?.id || NO_SEMESTER;
  const supabase = await createClient();
  const semesters: Sem[] = must(
    await supabase.from("semesters").select("id, name, start_date, end_date, is_active, created_at").order("created_at", { ascending: false }),
  );
  const semester = semesters.find((s) => s.id === semId);
  const chips = (semesters.length > 1 || !semester) && <SemesterChips path="/reports/wrap-up" semesters={semesters} current={semId} />;

  if (!semester) {
    return (
      <ReportFrame current="wrap-up" extra={chips}>
        <p className="text-center text-sm">{semesters.length ? "Pick a semester above." : "Add a semester first."}</p>
      </ReportFrame>
    );
  }

  const summary = async (id?: string) => must(await supabase.rpc("finance_summary", id ? { p_semester: id } : {})) as Summary;
  const owingIds = async () => {
    const ids = new Set<string>();
    for (let from = 0; ; from += PAGE) {
      const rows = must(
        await supabase.from("obligation_balances").select("member_id").eq("semester_id", semester.id).gt("remaining", 0).order("id").range(from, from + PAGE - 1),
      );
      rows.forEach((r) => ids.add(r.member_id));
      if (rows.length < PAGE) return ids;
    }
  };

  const [allTime, term, later, owing, eventRes, memberRes, termRes, resolutionRes] = await Promise.all([
    summary(),
    summary(semester.id),
    Promise.all(laterThan(semester, semesters).map((s) => summary(s.id))),
    owingIds(),
    supabase.from("events").select("id, name, date, require_time_out, attendance(member_id, time_in, time_out)").eq("semester_id", semester.id).order("date"),
    supabase.from("members").select("id, full_name, active"),
    supabase.from("officer_terms").select("member_id, position").eq("semester_id", semester.id),
    supabase.from("resolutions").select("id, number, series_year, title, approved_date").neq("status", "draft").order("approved_date"),
  ]);
  const members = must(memberRes);
  const terms = must(termRes);
  const today = todayManila();

  const cents = (s: Summary) => ({ income: toCents(s.income), expenses: toCents(s.expenses) });
  const cash = termCash(cents(allTime), cents(term), later.map(cents));

  // Same count as the financial report: today's active roster, present by the event's own rule.
  const roster = members.filter((m) => m.active).map((m) => m.id as string);
  const events = (must(eventRes) as unknown as Ev[]).map((e) => {
    const att = new Map(e.attendance.map((a) => [a.member_id, a]));
    return {
      id: e.id, name: e.name, date: e.date, upcoming: e.date > today, expected: roster.length,
      present: roster.filter((id) => isPresent(att.get(id), e.require_time_out)).length,
    };
  });
  const resolutions = approvedDuring(semester, must(resolutionRes));

  // Signature lines: the council's top position, its treasurer, and the adviser.
  const signer = (role: string) => {
    const id = terms.find((t) => t.position === role)?.member_id;
    return { role, name: members.find((m) => m.id === id)?.full_name ?? null };
  };
  const head = org.officer_positions[0] ?? "President";
  const treasurer = org.officer_positions.find((p) => /treasurer/i.test(p)) ?? "Treasurer";

  return (
    <ReportFrame current="wrap-up" actions={<PrintButton />} extra={chips}>
      <Letterhead
        org={org}
        title={`Semester Wrap-up · ${semester.name}`}
        subtitle={semester.start_date && semester.end_date ? `${formatDate(semester.start_date)} – ${formatDate(semester.end_date)}` : undefined}
      />
      <WrapUpBody
        data={{
          ended: semester.end_date ? semester.end_date < today : !semester.is_active,
          ...cash,
          income: INCOME.map(([k, label]) => [label, toCents(term.income_by_category[k] ?? 0)]),
          expenses: toCents(term.expenses),
          unpaid: INCOME.filter(([k]) => term.unpaid_by_type[k]).map(([k, label]) => [label, toCents(term.unpaid_by_type[k])]),
          owing: owing.size,
          events,
          resolutions: resolutions?.map((r) => ({ id: r.id, no: `${String(r.number).padStart(3, "0")}-${r.series_year}`, title: r.title, approved_date: r.approved_date })) ?? null,
        }}
      />
      <Signatures people={[signer(head), signer(treasurer), { role: "Adviser" }]} />
    </ReportFrame>
  );
}
