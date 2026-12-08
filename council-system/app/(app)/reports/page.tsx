import Link from "next/link";
import { requireRole } from "@/lib/auth";
import { NO_SEMESTER } from "@/lib/form";
import { createClient } from "@/lib/supabase/server";
import { DateTile, IconTile, List, Row, Section } from "@/components/dashboard/parts";
import { PageHeader } from "@/components/ui/page";
import { SemesterChips } from "@/components/reports/semester-chips";
import { ChevronRight, FileText, Wallet } from "lucide-react";

export const instant = false;

export default async function ReportsPage({ searchParams }: PageProps<"/reports">) {
  const { semester: active } = await requireRole("admin", "officer", "adviser");
  const { semester: wanted } = await searchParams;
  const semId = (typeof wanted === "string" && wanted) || active?.id || NO_SEMESTER;
  const supabase = await createClient();
  const [{ data: semesters }, { data: events }] = await Promise.all([
    supabase.from("semesters").select("id, name").order("created_at", { ascending: false }),
    supabase.from("events").select("id, name, date, venue").eq("semester_id", semId).order("date", { ascending: false }),
  ]);
  const semester = (semesters ?? []).find((s) => s.id === semId);

  const card = "flex items-start gap-3 rounded-2xl border bg-card p-4 hover:border-primary";
  return (
    <div className="mx-auto grid max-w-3xl gap-5">
      <PageHeader title="Reports" sub="Print or save as PDF from any report. Tables export to CSV or Excel." />
      <div className="grid gap-3 sm:grid-cols-2">
        <Link href="/reports/financial" className={card}>
          <IconTile icon={FileText} />
          <span className="min-w-0">
            <span className="block text-[15px] font-bold">Semester financial report</span>
            <span className="block text-sm text-muted-foreground">Income, expenses, events, member summary, signatures.</span>
          </span>
        </Link>
        <Link href="/reports/unpaid" className={card}>
          <IconTile icon={Wallet} tone="owed" />
          <span className="min-w-0">
            <span className="block text-[15px] font-bold">Unpaid balances</span>
            <span className="block text-sm text-muted-foreground">Everyone who still owes, by section.</span>
          </span>
        </Link>
      </div>
      <Section title={`Attendance · ${semester?.name ?? "no active semester"}`}>
        {(semesters ?? []).length > 1 && (
          <div className="flex flex-wrap gap-2">
            <SemesterChips path="/reports" semesters={semesters ?? []} current={semId} />
          </div>
        )}
        <List empty="No events in this semester.">
          {(events ?? []).map((e) => (
            <Link key={e.id} href={`/reports/attendance/${e.id}`} className="block hover:bg-surface">
              <Row icon={<DateTile date={e.date} />} title={e.name} sub={e.venue ?? undefined} end={<ChevronRight className="size-4 text-muted-foreground" aria-hidden />} />
            </Link>
          ))}
        </List>
      </Section>
    </div>
  );
}
