import Link from "next/link";
import { requireRole } from "@/lib/auth";
import { formatDate } from "@/lib/format";
import { NO_SEMESTER } from "@/lib/form";
import { createClient } from "@/lib/supabase/server";
import { DateTile, IconTile, List, Row, Section } from "@/components/dashboard/parts";
import { PageHeader } from "@/components/ui/page";
import { ChevronRight, FileText, Wallet } from "lucide-react";

export const instant = false;

export default async function ReportsPage() {
  const { semester } = await requireRole("admin", "officer", "adviser");
  const supabase = await createClient();
  const { data: events } = await supabase
    .from("events")
    .select("id, name, date")
    .eq("semester_id", semester?.id ?? NO_SEMESTER)
    .order("date", { ascending: false });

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
        <List empty="No events this semester.">
          {(events ?? []).map((e) => (
            <Link key={e.id} href={`/reports/attendance/${e.id}`} className="block hover:bg-surface">
              <Row icon={<DateTile date={e.date} />} title={e.name} sub={formatDate(e.date)} end={<ChevronRight className="size-4 text-muted-foreground" aria-hidden />} />
            </Link>
          ))}
        </List>
      </Section>
    </div>
  );
}
