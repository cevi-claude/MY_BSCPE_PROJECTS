import { requireRole } from "@/lib/auth";
import { formatDate } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";
import { SemesterForm } from "@/components/semesters/semester-form";
import { Button } from "@/components/ui/button";
import { setActiveSemester } from "./actions";

export const instant = false;

export default async function SemestersPage() {
  const { role } = await requireRole("admin", "officer");
  const supabase = await createClient();
  const { data: semesters } = await supabase
    .from("semesters")
    .select("id, name, start_date, end_date, is_active")
    .order("created_at", { ascending: false });
  const isAdmin = role === "admin";

  return (
    <div className="grid max-w-3xl gap-5">
      <div>
        <h1 className="text-2xl font-semibold">Semesters</h1>
        <p className="text-sm text-muted-foreground">
          The active semester is used for new records, and decides who counts as an officer.
        </p>
      </div>
      {isAdmin && (
        <div className="rounded-lg border p-4">
          <SemesterForm />
        </div>
      )}
      <ul className="divide-y rounded-lg border">
        {(semesters ?? []).map((s) => (
          <li key={s.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3">
            <div>
              <p className="font-medium">
                {s.name}
                {s.is_active && <span className="ml-2 rounded bg-primary px-1.5 py-0.5 text-xs text-primary-foreground">Active</span>}
              </p>
              {(s.start_date || s.end_date) && (
                <p className="text-sm text-muted-foreground">
                  {s.start_date ? formatDate(s.start_date) : "?"} – {s.end_date ? formatDate(s.end_date) : "?"}
                </p>
              )}
            </div>
            {isAdmin && !s.is_active && (
              <form action={setActiveSemester.bind(null, s.id)}>
                <Button type="submit" variant="outline" size="sm">Make active</Button>
              </form>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
