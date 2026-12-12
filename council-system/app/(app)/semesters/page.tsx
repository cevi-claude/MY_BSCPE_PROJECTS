import { requireRole } from "@/lib/auth";
import { formatDate } from "@/lib/format";
import { todayManila } from "@/lib/form";
import { createClient } from "@/lib/supabase/server";
import { SemesterForm } from "@/components/semesters/semester-form";
import { Chip, IconTile, List, Row } from "@/components/dashboard/parts";
import { ActionButton } from "@/components/ui/action-button";
import { PageHeader, Panel } from "@/components/ui/page";
import { CalendarClock, Plus } from "lucide-react";
import { setActiveSemester } from "./actions";

export const instant = false;

type Count = { count: number }[] | null;
const n = (c: Count) => c?.[0]?.count ?? 0;
const plural = (k: number, word: string) => `${k} ${word}${k === 1 ? "" : "s"}`;

export default async function SemestersPage() {
  const { role } = await requireRole("admin", "officer", "adviser");
  const supabase = await createClient();
  const { data: semesters } = await supabase
    .from("semesters")
    .select(
      "id, name, start_date, end_date, is_active, officer_terms(count), events(count), payments(count)",
    )
    .order("created_at", { ascending: false });
  const isAdmin = role === "admin";
  const today = todayManila();

  return (
    <div className="mx-auto grid max-w-3xl gap-5">
      <PageHeader
        title="Semesters"
        sub="The active semester is used for new records, and decides who counts as an officer."
      />
      {isAdmin && (
        <Panel label="Add a semester" icon={Plus}>
          <SemesterForm />
        </Panel>
      )}
      <List empty="No semesters yet.">
        {(semesters ?? []).map((s) => {
          const officers = n(s.officer_terms as Count);
          const dates =
            s.start_date || s.end_date
              ? `${s.start_date ? formatDate(s.start_date) : "?"} – ${s.end_date ? formatDate(s.end_date) : "?"}`
              : null;
          const contents = [
            plural(officers, "officer"),
            plural(n(s.events as Count), "event"),
            plural(n(s.payments as Count), "payment"),
          ].join(" · ");
          const ended = s.is_active && s.end_date && s.end_date < today;
          // Officer access follows the active semester, so say who keeps it before switching.
          const confirmText = `Make ${s.name} the active semester? New events, charges and payments will go into it. ${
            officers
              ? `${officers === 1 ? "1 officer is" : `${officers} officers are`} assigned there; anyone else loses officer access.`
              : "No officers are assigned there yet, so every officer loses officer access until you assign them."
          }`;
          return (
            <div key={s.id}>
              <Row
                icon={
                  <IconTile
                    icon={CalendarClock}
                    tone={s.is_active ? "paid" : "brand"}
                  />
                }
                title={s.name}
                sub={dates ?? undefined}
                end={s.is_active && <Chip tone="paid">Active</Chip>}
              />
              {/* Below the title, so names and counts aren't cut short on phones. */}
              <div className="-mt-1 grid justify-items-start gap-1 px-4 pb-3">
                <p className="text-sm text-muted-foreground">{contents}</p>
                {ended && (
                  <p className="text-sm font-semibold text-owed">
                    Ended {formatDate(s.end_date!)}.
                    {isAdmin &&
                      " Add the next semester above, then make it active."}
                  </p>
                )}
                {isAdmin && !s.is_active && (
                  <ActionButton
                    action={setActiveSemester.bind(null, s.id)}
                    variant="outline"
                    confirmText={confirmText}
                  >
                    Make active
                  </ActionButton>
                )}
                {isAdmin && (
                  <details className="group w-full">
                    <summary className="inline-flex min-h-11 cursor-pointer list-none items-center text-sm font-semibold text-brand-strong [&::-webkit-details-marker]:hidden">
                      <span className="group-open:hidden">Edit</span>
                      <span className="hidden group-open:inline">
                        Close edit
                      </span>
                    </summary>
                    <div className="mt-1 rounded-2xl border bg-surface p-4">
                      <SemesterForm
                        semester={{
                          id: s.id,
                          name: s.name,
                          start_date: s.start_date,
                          end_date: s.end_date,
                        }}
                      />
                    </div>
                  </details>
                )}
              </div>
            </div>
          );
        })}
      </List>
    </div>
  );
}
