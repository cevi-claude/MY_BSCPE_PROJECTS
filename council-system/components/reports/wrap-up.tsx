import { formatDate, formatPeso } from "@/lib/format";
import { rate } from "@/lib/wrapup";
import { ReportSection, reportTable } from "@/components/reports/letterhead";

export type WrapUp = {
  ended: boolean;
  opening: number; // centavos, like every amount here
  income: [label: string, cents: number][];
  expenses: number;
  closing: number;
  unpaid: [label: string, cents: number][];
  owing: number; // members with a balance from this semester
  events: { id: string; name: string; date: string; present: number; expected: number; upcoming: boolean }[];
  resolutions: { id: string; no: string; title: string; approved_date: string | null }[] | null; // null = semester dates missing
};

const sum = (rows: [string, number][]) => rows.reduce((s, [, cents]) => s + cents, 0);
const num = "text-right tabular-nums";
const none = "text-center text-neutral-500";
const total = "bg-primary/10 font-bold";

// The body of the semester wrap-up: one page the officers and the adviser can sign.
export function WrapUpBody({ data: d }: { data: WrapUp }) {
  const collected = sum(d.income);
  const unpaid = sum(d.unpaid);
  const held = d.events.filter((e) => !e.upcoming);
  const average = rate(held.reduce((s, e) => s + e.present, 0), held.reduce((s, e) => s + e.expected, 0));
  const cashLabel = d.ended ? "Cash on hand at the end" : "Cash on hand to date";

  return (
    <>
      <div className="grid grid-cols-2 gap-2 rounded-lg border border-primary/30 bg-primary/5 p-4 text-center sm:grid-cols-4 print:grid-cols-4">
        {[
          ["Collected", formatPeso(collected)],
          ["Spent", formatPeso(d.expenses)],
          [cashLabel, formatPeso(d.closing)],
          ["Average attendance", average === null ? "—" : `${average}%`],
        ].map(([label, value]) => (
          <div key={label}>
            <p className="text-lg font-extrabold tabular-nums">{value}</p>
            <p className="text-[9px] tracking-wider text-neutral-600 uppercase">{label}</p>
          </div>
        ))}
      </div>

      {/* Side by side on paper, so an ordinary semester fits one page. */}
      <div className="grid grid-cols-1 items-start sm:grid-cols-[3fr_2fr] sm:gap-5 print:grid-cols-[3fr_2fr] print:gap-5">
        <ReportSection title="Money">
          <table className={reportTable}>
            <thead><tr><th>Item</th><th className="text-right!">Amount</th></tr></thead>
            <tbody>
              <tr><td>Brought forward</td><td className={num}>{formatPeso(d.opening)}</td></tr>
              {d.income.map(([label, cents]) => (
                <tr key={label}><td>Collected: {label}</td><td className={num}>{formatPeso(cents)}</td></tr>
              ))}
              <tr><td>Less: spent</td><td className={num}>{formatPeso(d.expenses ? -d.expenses : 0)}</td></tr>
              <tr className={total}><td>{cashLabel}</td><td className={num}>{formatPeso(d.closing)}</td></tr>
            </tbody>
          </table>
        </ReportSection>

        <ReportSection title="Unpaid from this semester">
          <table className={reportTable}>
            <thead><tr><th>Type</th><th className="text-right!">Amount</th></tr></thead>
            <tbody>
              {d.unpaid.map(([label, cents]) => (
                <tr key={label}><td>{label}</td><td className={num}>{formatPeso(cents)}</td></tr>
              ))}
              {unpaid === 0 ? (
                <tr><td colSpan={2} className={none}>Everyone is paid up.</td></tr>
              ) : (
                <tr className={total}><td>Owed by {d.owing} member{d.owing === 1 ? "" : "s"}</td><td className={num}>{formatPeso(unpaid)}</td></tr>
              )}
            </tbody>
          </table>
        </ReportSection>
      </div>

      <ReportSection title={`Events (${d.events.length})`}>
        <table className={reportTable}>
          <thead><tr><th>Date</th><th>Event</th><th className="text-center!">Present</th><th className="text-right!">Attendance</th></tr></thead>
          <tbody>
            {d.events.map((e) => (
              <tr key={e.id}>
                <td className="whitespace-nowrap">{formatDate(e.date)}</td>
                <td>{e.name}</td>
                <td className="text-center tabular-nums">{e.upcoming ? "—" : `${e.present}/${e.expected}`}</td>
                <td className={`${num} whitespace-nowrap`}>{e.upcoming ? "Not held yet" : `${rate(e.present, e.expected) ?? 0}%`}</td>
              </tr>
            ))}
            {d.events.length === 0 && <tr><td colSpan={4} className={none}>No events recorded</td></tr>}
          </tbody>
        </table>
      </ReportSection>

      <ReportSection title={`Resolutions approved${d.resolutions ? ` (${d.resolutions.length})` : ""}`}>
        <table className={reportTable}>
          <thead><tr><th>No.</th><th>Title</th><th>Approved</th></tr></thead>
          <tbody>
            {d.resolutions?.map((r) => (
              <tr key={r.id}>
                <td className="whitespace-nowrap">{r.no}</td>
                <td>{r.title}</td>
                <td className="whitespace-nowrap">{r.approved_date && formatDate(r.approved_date)}</td>
              </tr>
            ))}
            {!d.resolutions?.length && (
              <tr>
                <td colSpan={3} className={none}>
                  {d.resolutions ? "No resolutions approved this semester" : "Set this semester's start and end dates to list its resolutions."}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </ReportSection>
    </>
  );
}
