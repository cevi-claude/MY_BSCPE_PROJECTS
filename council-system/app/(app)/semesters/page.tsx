import { requireRole } from "@/lib/auth";
import { formatDate } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";
import { SemesterForm } from "@/components/semesters/semester-form";
import { Chip, IconTile, List, Row } from "@/components/dashboard/parts";
import { PageHeader, Panel } from "@/components/ui/page";
import { CalendarClock, Plus } from "lucide-react";
import { setActiveSemester } from "./actions";

export const instant = false;

export default async function SemestersPage() {
  const { role } = await requireRole("admin", "officer", "adviser");
  const supabase = await createClient();
  const { data: semesters } = await supabase
    .from("semesters")
    .select("id, name, start_date, end_date, is_active")
    .order("created_at", { ascending: false });
  const isAdmin = role === "admin";

  return (
    <div className="mx-auto grid max-w-3xl gap-5">
      <PageHeader title="Semesters" sub="The active semester is used for new records, and decides who counts as an officer." />
      {isAdmin && (
        <Panel label="Add a semester" icon={Plus}>
          <SemesterForm />
        </Panel>
      )}
      <List empty="No semesters yet.">
        {(semesters ?? []).map((s) => (
          <Row
            key={s.id}
            icon={<IconTile icon={CalendarClock} tone={s.is_active ? "paid" : "brand"} />}
            title={s.name}
            sub={s.start_date || s.end_date ? `${s.start_date ? formatDate(s.start_date) : "?"} – ${s.end_date ? formatDate(s.end_date) : "?"}` : undefined}
            end={
              s.is_active ? (
                <Chip tone="paid">Active</Chip>
              ) : isAdmin ? (
                <form action={setActiveSemester.bind(null, s.id)}>
                  <button type="submit" className="min-h-9 rounded-lg border bg-card px-3 text-sm font-semibold whitespace-nowrap">Make active</button>
                </form>
              ) : null
            }
          />
        ))}
      </List>
    </div>
  );
}
