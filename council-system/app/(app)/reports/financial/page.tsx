import Link from "next/link";
import { requireRole } from "@/lib/auth";
import { isPresent } from "@/lib/attendance";
import { formatDate, formatPeso, toCents } from "@/lib/format";
import { NO_SEMESTER } from "@/lib/form";
import { createClient } from "@/lib/supabase/server";
import { ExportButtons } from "@/components/reports/export-buttons";
import { Letterhead, ReportSection, Signatures, reportTable } from "@/components/reports/letterhead";
import { PrintButton } from "@/components/reports/print-button";

export const instant = false;

const CATEGORIES = [
  ["due", "Semester dues"],
  ["fine", "Fines"],
  ["collectible", "Collectibles"],
  ["contribution", "Contributions"],
] as const;
const peso = (cents: number) => cents / 100; // for export cells

type Pay = { amount: number; type: string; obligation: { type: string } | null };
type Ev = { id: string; name: string; date: string; fines_generated: boolean; require_time_out: boolean; attendance: { member_id: string; time_in: string | null; time_out: string | null }[] };

export default async function FinancialReportPage({ searchParams }: PageProps<"/reports/financial">) {
  const { org, semester: active } = await requireRole("admin", "officer", "adviser");
  const { semester: wanted } = await searchParams;
  const semId = (typeof wanted === "string" && wanted) || active?.id || NO_SEMESTER;
  const supabase = await createClient();

  const [{ data: semesters }, { data: payments }, { data: expenses }, { data: events }, { data: terms }, { data: members }, { data: balances }] =
    await Promise.all([
      supabase.from("semesters").select("id, name, start_date, end_date").order("created_at", { ascending: false }),
      supabase.from("payments").select("amount, type, obligation:obligations(type)").eq("semester_id", semId),
      supabase.from("expenses").select("id, date, description, amount, certified_at, resolution:resolutions(number, series_year)").eq("semester_id", semId).order("date"),
      supabase
        .from("events")
        .select("id, name, date, fines_generated, require_time_out, attendance(member_id, time_in, time_out)")
        .eq("semester_id", semId)
        .order("date"),
      supabase.from("officer_terms").select("member_id, position").eq("semester_id", semId),
      supabase.from("members").select("id, full_name, section, active").order("full_name"),
      supabase.from("obligation_balances").select("member_id, amount, paid, remaining").eq("semester_id", semId),
    ]);
  const semester = (semesters ?? []).find((s) => s.id === semId);

  // Income by category, in centavos.
  const income = new Map<string, { cents: number; count: number }>();
  for (const p of (payments ?? []) as unknown as Pay[]) {
    const cat = p.type === "contribution" ? "contribution" : (p.obligation?.type ?? "other");
    const cur = income.get(cat) ?? { cents: 0, count: 0 };
    income.set(cat, { cents: cur.cents + toCents(p.amount), count: cur.count + 1 });
  }
  const totalIncome = [...income.values()].reduce((s, v) => s + v.cents, 0);
  const totalExpenses = (expenses ?? []).reduce((s, e) => s + toCents(e.amount), 0);
  const unpaid = (balances ?? []).reduce((s, b) => s + toCents(b.remaining), 0);

  const position = new Map((terms ?? []).map((t) => [t.member_id as string, t.position as string]));
  const activeMembers = (members ?? []).filter((m) => m.active);
  const officerIds = activeMembers.filter((m) => position.has(m.id)).map((m) => m.id);
  const memberIds = activeMembers.filter((m) => !position.has(m.id)).map((m) => m.id);
  const eventRows = ((events ?? []) as unknown as Ev[]).map((e) => {
    const att = new Map(e.attendance.map((a) => [a.member_id, a]));
    const present = (ids: string[]) => ids.filter((id) => isPresent(att.get(id), e.require_time_out)).length;
    return { ...e, officers: present(officerIds), members: present(memberIds) };
  });

  // Per member: charged / paid / balance this semester.
  const perMember = new Map<string, { charged: number; paid: number; balance: number }>();
  for (const b of balances ?? []) {
    const cur = perMember.get(b.member_id) ?? { charged: 0, paid: 0, balance: 0 };
    perMember.set(b.member_id, { charged: cur.charged + toCents(b.amount), paid: cur.paid + toCents(b.paid), balance: cur.balance + toCents(b.remaining) });
  }
  const memberRows = (members ?? [])
    .filter((m) => m.active || perMember.has(m.id))
    .map((m) => ({ ...m, role: position.get(m.id) ?? "Member", ...(perMember.get(m.id) ?? { charged: 0, paid: 0, balance: 0 }) }));

  const resNo = (r: unknown) => {
    const x = r as { number: number; series_year: number } | null;
    return x ? `${String(x.number).padStart(3, "0")}-${x.series_year}` : "";
  };
  const holder = (word: string) => {
    const id = [...position.entries()].find(([, p]) => p.toLowerCase().includes(word))?.[0];
    return (members ?? []).find((m) => m.id === id)?.full_name ?? null;
  };
  const title = `Financial Report · ${semester?.name ?? "No semester"}`;

  return (
    <div className="mx-auto grid max-w-4xl text-neutral-900">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2 print:hidden">
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <Link href="/reports" className="text-muted-foreground hover:underline">← Reports</Link>
          {(semesters ?? []).map((s) => (
            <Link
              key={s.id}
              href={`/reports/financial?semester=${s.id}`}
              aria-current={s.id === semId ? "page" : undefined}
              className="rounded-full border px-3 py-0.5 aria-[current=page]:bg-primary aria-[current=page]:text-primary-foreground"
            >
              {s.name}
            </Link>
          ))}
        </div>
        <PrintButton />
      </div>

      <Letterhead
        org={org}
        title={title}
        subtitle={semester?.start_date && semester.end_date ? `${formatDate(semester.start_date)} – ${formatDate(semester.end_date)}` : undefined}
      />

      <div className="grid grid-cols-4 gap-2 rounded-lg border border-primary/30 bg-primary/5 p-4 text-center">
        {[
          ["Total income", totalIncome],
          ["Total expenses", totalExpenses],
          ["Net balance", totalIncome - totalExpenses],
          ["Unpaid balances", unpaid],
        ].map(([label, cents]) => (
          <div key={label as string}>
            <p className="text-lg font-extrabold tabular-nums">{formatPeso(cents as number)}</p>
            <p className="text-[9px] uppercase tracking-wider text-neutral-600">{label}</p>
          </div>
        ))}
      </div>

      <ReportSection title="Income summary">
        <table className={reportTable}>
          <thead>
            <tr><th>Category</th><th className="text-right!">Amount</th><th className="text-center!">Payments</th></tr>
          </thead>
          <tbody>
            {CATEGORIES.map(([k, label]) => (
              <tr key={k}>
                <td>{label}</td>
                <td className="text-right tabular-nums">{formatPeso(income.get(k)?.cents ?? 0)}</td>
                <td className="text-center">{income.get(k)?.count ?? 0}</td>
              </tr>
            ))}
            <tr className="bg-primary/10 font-bold">
              <td>Total income</td>
              <td className="text-right tabular-nums">{formatPeso(totalIncome)}</td>
              <td className="text-center">{(payments ?? []).length}</td>
            </tr>
          </tbody>
        </table>
      </ReportSection>

      <ReportSection
        title="Expenses"
        actions={
          <ExportButtons
            filename={`${org.short_name} expenses ${semester?.name ?? ""}`}
            columns={["Date", "Description", "Resolution", "Certified", "Amount (PHP)"]}
            rows={(expenses ?? []).map((e) => [e.date, e.description, resNo(e.resolution), e.certified_at ? "Yes" : "No", peso(toCents(e.amount))])}
          />
        }
      >
        <table className={reportTable}>
          <thead>
            <tr><th>Date</th><th>Description</th><th>Res. No.</th><th>Certified</th><th className="text-right!">Amount</th></tr>
          </thead>
          <tbody>
            {(expenses ?? []).map((e) => (
              <tr key={e.id}>
                <td className="whitespace-nowrap">{formatDate(e.date)}</td>
                <td>{e.description}</td>
                <td className="whitespace-nowrap">{resNo(e.resolution) || "—"}</td>
                <td>{e.certified_at ? "✓" : "—"}</td>
                <td className="text-right tabular-nums">{formatPeso(toCents(e.amount))}</td>
              </tr>
            ))}
            {!expenses?.length && <tr><td colSpan={5} className="text-center text-neutral-500">No expenses recorded</td></tr>}
            <tr className="bg-primary/10 font-bold">
              <td colSpan={4}>Total expenses</td>
              <td className="text-right tabular-nums">{formatPeso(totalExpenses)}</td>
            </tr>
          </tbody>
        </table>
      </ReportSection>

      <ReportSection title="Events and attendance">
        <table className={reportTable}>
          <thead>
            <tr><th>Date</th><th>Event</th><th className="text-center!">Officers</th><th className="text-center!">Members</th><th className="text-center!">Fines</th></tr>
          </thead>
          <tbody>
            {eventRows.map((e) => (
              <tr key={e.id}>
                <td className="whitespace-nowrap">{formatDate(e.date)}</td>
                <td>{e.name}</td>
                <td className="text-center">{e.officers}/{officerIds.length}</td>
                <td className="text-center">{e.members}/{memberIds.length}</td>
                <td className="text-center">{e.fines_generated ? "Generated" : "—"}</td>
              </tr>
            ))}
            {eventRows.length === 0 && <tr><td colSpan={5} className="text-center text-neutral-500">No events recorded</td></tr>}
          </tbody>
        </table>
      </ReportSection>

      <ReportSection
        title="Member summary"
        actions={
          <ExportButtons
            filename={`${org.short_name} member summary ${semester?.name ?? ""}`}
            columns={["Name", "Section", "Role", "Charged (PHP)", "Paid (PHP)", "Balance (PHP)"]}
            rows={memberRows.map((m) => [m.full_name, m.section, m.role, peso(m.charged), peso(m.paid), peso(m.balance)])}
          />
        }
      >
        <table className={reportTable}>
          <thead>
            <tr><th>Name</th><th>Section</th><th>Role</th><th className="text-right!">Charged</th><th className="text-right!">Paid</th><th className="text-right!">Balance</th></tr>
          </thead>
          <tbody>
            {memberRows.map((m) => (
              <tr key={m.id}>
                <td>{m.full_name}</td>
                <td>{m.section}</td>
                <td>{m.role}</td>
                <td className="text-right tabular-nums">{formatPeso(m.charged)}</td>
                <td className="text-right tabular-nums">{formatPeso(m.paid)}</td>
                <td className="text-right tabular-nums">{formatPeso(m.balance)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </ReportSection>

      <Signatures
        people={[
          { role: "Treasurer", name: holder("treasurer") },
          { role: "Auditor", name: holder("auditor") },
          { role: "Adviser" },
        ]}
      />
      <p className="mt-8 border-t pt-2 text-center text-[9px] text-neutral-500">
        {org.school_name} · {org.name} · System-generated report
      </p>
    </div>
  );
}
