import { requireRole } from "@/lib/auth";
import { formatDate } from "@/lib/format";
import { todayManila } from "@/lib/form";
import { createClient } from "@/lib/supabase/server";
import { SemesterForm } from "@/components/semesters/semester-form";
import { Chip, List } from "@/components/dashboard/parts";
import { ActionButton } from "@/components/ui/action-button";
import { LinkButton, PageHeader, Panel } from "@/components/ui/page";
import { FileText, Pencil, Plus } from "lucide-react";
import { deleteSemester, setActiveSemester } from "./actions";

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
        actions={isAdmin && (
          <Panel label="Add semester" icon={Plus} wide={false}>
            <SemesterForm />
          </Panel>
        )}
      />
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
            <div key={s.id} className="flex flex-wrap items-center gap-x-3 gap-y-2 px-5 py-3.5">
              <div className="min-w-0 flex-1 basis-56">
                <p className="text-[15px] font-bold">{s.name}</p>
                {/* Dates and counts on their own lines, so they aren't cut short on phones. */}
                {dates && <p className="text-[13px] text-muted-foreground">{dates}</p>}
                <p className="text-[13px] text-muted-foreground">{contents}</p>
                {ended && (
                  <p className="text-[13px] font-semibold text-owed">
                    Ended {formatDate(s.end_date!)}.
                    {isAdmin && " Add the next semester, then make it active."}
                  </p>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {s.is_active && <Chip tone="paid">Active</Chip>}
                <LinkButton href={`/reports/wrap-up?semester=${s.id}`} icon={FileText}>Wrap-up</LinkButton>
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
                  <Panel label="Edit" icon={Pencil} variant="outline" wide={false} id={`edit-semester-${s.id}`}>
                    <SemesterForm semester={{ id: s.id, name: s.name, start_date: s.start_date, end_date: s.end_date }} />
                  </Panel>
                )}
                {/* Only an empty, inactive semester (added by mistake); the action re-checks charges and expenses. */}
                {isAdmin && !s.is_active && !officers && !n(s.events as Count) && !n(s.payments as Count) && (
                  <ActionButton
                    action={deleteSemester.bind(null, s.id)}
                    variant="outline"
                    confirmText={`Delete ${s.name}? It has no officers, events or payments. This can't be undone.`}
                  >
                    Delete
                  </ActionButton>
                )}
              </div>
            </div>
          );
        })}
      </List>
    </div>
  );
}
