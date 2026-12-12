import Link from "next/link";
import { requireRole } from "@/lib/auth";
import { NO_SEMESTER } from "@/lib/form";
import { createClient } from "@/lib/supabase/server";
import { DateTile, List, Row, Section } from "@/components/dashboard/parts";
import { PageHeader } from "@/components/ui/page";
import { SemesterChips } from "@/components/reports/semester-chips";
import { ChevronRight } from "lucide-react";
import { ReportTabs } from "@/components/reports/report-frame";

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

  return (
    <div className="mx-auto grid max-w-4xl gap-5">
      <PageHeader title="Reports" sub="Print on A4, save as PDF, or export tables to CSV and Excel." />
      <ReportTabs current="attendance" />
      <Section title={`Attendance · ${semester?.name ?? "no active semester"}`}>
        {(semesters ?? []).length > 1 && (
          <div className="flex flex-wrap gap-2">
            <SemesterChips path="/reports" semesters={semesters ?? []} current={semId} />
          </div>
        )}
        <List empty="No events in this semester.">
          {(events ?? []).map((e) => (
            <Link key={e.id} href={`/reports/attendance/${e.id}`} className="block hover:bg-muted">
              <Row icon={<DateTile date={e.date} />} title={e.name} sub={e.venue ?? undefined} end={<ChevronRight className="size-4 text-muted-foreground" aria-hidden />} />
            </Link>
          ))}
        </List>
      </Section>
    </div>
  );
}
