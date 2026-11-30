import Link from "next/link";
import { requireRole } from "@/lib/auth";
import { formatDate } from "@/lib/format";
import { NO_SEMESTER } from "@/lib/form";
import { createClient } from "@/lib/supabase/server";

export const instant = false;

export default async function ReportsPage() {
  const { semester } = await requireRole("admin", "officer");
  const supabase = await createClient();
  const { data: events } = await supabase
    .from("events")
    .select("id, name, date")
    .eq("semester_id", semester?.id ?? NO_SEMESTER)
    .order("date", { ascending: false });

  const card = "block rounded-lg border p-4 hover:bg-muted/50";
  return (
    <div className="grid max-w-3xl gap-5">
      <div>
        <h1 className="text-2xl font-semibold">Reports</h1>
        <p className="text-sm text-muted-foreground">Print or save as PDF from any report. Tables export to CSV or Excel.</p>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <Link href="/reports/financial" className={card}>
          <p className="font-medium">Semester financial report</p>
          <p className="text-sm text-muted-foreground">Income, expenses, events, member summary, signatures.</p>
        </Link>
        <Link href="/reports/unpaid" className={card}>
          <p className="font-medium">Unpaid balances</p>
          <p className="text-sm text-muted-foreground">Everyone who still owes, by section.</p>
        </Link>
      </div>
      <section className="grid gap-2">
        <h2 className="font-semibold">Attendance reports · {semester?.name ?? "no active semester"}</h2>
        <ul className="divide-y rounded-lg border text-sm">
          {(events ?? []).map((e) => (
            <li key={e.id}>
              <Link href={`/reports/attendance/${e.id}`} className="flex justify-between px-4 py-2.5 hover:bg-muted/50">
                <span>{e.name}</span>
                <span className="text-muted-foreground">{formatDate(e.date)}</span>
              </Link>
            </li>
          ))}
          {!events?.length && <li className="px-4 py-6 text-center text-muted-foreground">No events this semester.</li>}
        </ul>
      </section>
    </div>
  );
}
