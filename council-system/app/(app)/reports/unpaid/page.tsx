import { Fragment } from "react";
import Link from "next/link";
import { requireRole } from "@/lib/auth";
import { formatPeso, toCents } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";
import { ExportButtons } from "@/components/reports/export-buttons";
import { Letterhead, ReportSection, Signatures, reportTable } from "@/components/reports/letterhead";
import { PrintButton } from "@/components/reports/print-button";

export const instant = false;

const TYPES = ["due", "fine", "collectible"] as const;
const LABEL = { due: "Dues", fine: "Fines", collectible: "Collectibles" };

// Everyone with an unpaid balance, all semesters (unpaid carries over).
export default async function UnpaidReportPage() {
  const { org } = await requireRole("admin", "officer", "adviser");
  const supabase = await createClient();
  const [{ data: balances }, { data: members }] = await Promise.all([
    supabase.from("obligation_balances").select("member_id, type, remaining").gt("remaining", 0),
    supabase.from("members").select("id, id_number, full_name, section").order("full_name"),
  ]);

  const owed = new Map<string, Record<(typeof TYPES)[number], number>>();
  for (const b of balances ?? []) {
    const cur = owed.get(b.member_id) ?? { due: 0, fine: 0, collectible: 0 };
    const type = b.type as (typeof TYPES)[number];
    cur[type] += toCents(b.remaining);
    owed.set(b.member_id, cur);
  }
  const rows = (members ?? [])
    .filter((m) => owed.has(m.id))
    .map((m) => {
      const o = owed.get(m.id)!;
      return { ...m, ...o, total: TYPES.reduce((s, t) => s + (o[t] ?? 0), 0) };
    })
    .sort((a, b) => (a.section ?? "").localeCompare(b.section ?? "") || a.full_name.localeCompare(b.full_name));
  const grand = rows.reduce((s, r) => s + r.total, 0);
  const sections = Map.groupBy(rows, (r) => r.section || "No section");

  return (
    <div className="mx-auto grid max-w-4xl grid-cols-1 text-neutral-900">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2 print:hidden">
        <Link href="/reports" className="text-sm text-muted-foreground hover:underline">← Reports</Link>
        <div className="flex flex-wrap gap-2">
          <ExportButtons
            filename={`${org.short_name} unpaid balances`}
            columns={["Name", "ID Number", "Section", "Dues (PHP)", "Fines (PHP)", "Collectibles (PHP)", "Total (PHP)"]}
            rows={rows.map((r) => [r.full_name, r.id_number, r.section, r.due / 100, r.fine / 100, r.collectible / 100, r.total / 100])}
          />
          <PrintButton />
        </div>
      </div>

      <Letterhead org={org} title="Unpaid Balances" subtitle={`${rows.length} members · ${formatPeso(grand)} outstanding`} />

      <ReportSection title="Members with a balance">
        <table className={reportTable}>
          <thead>
            <tr>
              <th>Name</th><th>ID number</th><th>Section</th>
              {TYPES.map((t) => <th key={t} className="text-right!">{LABEL[t]}</th>)}
              <th className="text-right!">Total</th>
            </tr>
          </thead>
          <tbody>
            {[...sections].map(([section, list]) => (
              <Fragment key={section}>
                <tr className="bg-neutral-100 font-bold"><td colSpan={7}>{section} ({list.length})</td></tr>
                {list.map((r) => (
                  <tr key={r.id}>
                    <td>{r.full_name}</td>
                    <td>{r.id_number}</td>
                    <td>{r.section}</td>
                    {TYPES.map((t) => <td key={t} className="text-right tabular-nums">{r[t] ? formatPeso(r[t]) : ""}</td>)}
                    <td className="text-right font-semibold tabular-nums">{formatPeso(r.total)}</td>
                  </tr>
                ))}
                <tr className="font-semibold">
                  <td colSpan={3} className="text-right">Subtotal, {section}</td>
                  {TYPES.map((t) => <td key={t} className="text-right tabular-nums">{formatPeso(list.reduce((s, r) => s + r[t], 0))}</td>)}
                  <td className="text-right tabular-nums">{formatPeso(list.reduce((s, r) => s + r.total, 0))}</td>
                </tr>
              </Fragment>
            ))}
            {rows.length === 0 && <tr><td colSpan={7} className="text-center text-neutral-500">Everyone is paid up.</td></tr>}
            <tr className="bg-primary/10 font-bold">
              <td colSpan={6}>Total outstanding</td>
              <td className="text-right tabular-nums">{formatPeso(grand)}</td>
            </tr>
          </tbody>
        </table>
      </ReportSection>

      <Signatures people={[{ role: "Treasurer" }, { role: "Auditor" }, { role: "Adviser" }]} />
    </div>
  );
}
