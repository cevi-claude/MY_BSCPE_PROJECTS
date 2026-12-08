"use client";

import { useActionState, useEffect, useState } from "react";
import { saveManualAttendance } from "@/app/(app)/events/actions";
import { normName } from "@/lib/attendance";
import { FormStatus } from "@/components/ui/form-status";
import { SearchField } from "@/components/ui/search-field";

export type CheckinPerson = {
  id: string;
  full_name: string;
  id_number: string;
  detail: string | null; // position or section
  present: boolean;
  partial: boolean; // Time In but no required Time Out
  late: boolean; // scanned Time In after the event's cutoff
};

// Checked = present, unchecked = absent. Filtering hides rows but keeps them in the form.
export function CheckinForm({ eventId, people, locked }: { eventId: string; people: CheckinPerson[]; locked: boolean }) {
  const [state, action, pending] = useActionState(saveManualAttendance, null);
  const [checked, setChecked] = useState(() => new Set(people.filter((p) => p.present).map((p) => p.id)));
  const [q, setQ] = useState("");
  const needle = normName(q);
  const matches = (p: CheckinPerson) => !needle || normName(`${p.full_name} ${p.id_number}`).includes(needle);
  const shownIds = people.filter(matches).map((p) => p.id);
  // Saved = what the server says now; after a save the page refreshes and this catches up.
  const saved = new Set(people.filter((p) => p.present).map((p) => p.id));
  const dirty = checked.size !== saved.size || [...checked].some((id) => !saved.has(id));

  // Ticks live only in this form: warn before a link, a tab switch, or closing the page throws them away.
  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    const onClick = (e: MouseEvent) => {
      const a = (e.target as Element | null)?.closest?.("a[href]");
      if (a && !confirm("You have unsaved attendance. Leave without saving?")) {
        e.preventDefault();
        e.stopPropagation();
      }
    };
    window.addEventListener("beforeunload", warn);
    document.addEventListener("click", onClick, true);
    return () => {
      window.removeEventListener("beforeunload", warn);
      document.removeEventListener("click", onClick, true);
    };
  }, [dirty]);
  const toggle = (id: string, on: boolean) =>
    setChecked((s) => {
      const n = new Set(s);
      if (on) n.add(id);
      else n.delete(id);
      return n;
    });

  return (
    <form action={action} className="grid gap-3">
      <input type="hidden" name="event_id" value={eventId} />
      <div className="flex flex-wrap items-center gap-2">
        <SearchField value={q} onChange={setQ} placeholder="Search name or ID" label="Search attendance" className="min-w-48 flex-1 sm:max-w-xs" />
        {!locked && (
          <>
            <button type="button" className="min-h-11 rounded-xl border bg-card px-4 text-sm font-semibold" onClick={() => setChecked((s) => new Set([...s, ...shownIds]))}>
              {needle ? `Check ${shownIds.length} shown` : "Check all"}
            </button>
            <button type="button" className="min-h-11 rounded-xl border bg-card px-4 text-sm font-semibold" onClick={() => setChecked((s) => new Set([...s].filter((id) => !shownIds.includes(id))))}>
              {needle ? "Clear shown" : "Clear"}
            </button>
          </>
        )}
        <p className="text-sm text-muted-foreground">
          <b className="text-foreground tabular-nums">{checked.size}</b> of {people.length} present
        </p>
      </div>

      <ul className="divide-y overflow-hidden rounded-2xl border bg-card">
        {people.map((p) => (
          <li key={p.id} hidden={!matches(p)}>
            <input type="hidden" name="scope" value={p.id} />
            <label className="flex min-h-14 cursor-pointer items-center gap-3 px-4 py-2.5 has-checked:bg-paid-soft/60 has-[:disabled]:cursor-default">
              <input
                type="checkbox"
                name="present"
                value={p.id}
                checked={checked.has(p.id)}
                onChange={(e) => toggle(p.id, e.target.checked)}
                disabled={locked}
                className="size-5 flex-none accent-[var(--primary)]"
              />
              <span className="min-w-0 flex-1">
                <span className="block truncate font-semibold">{p.full_name}</span>
                <span className="block truncate text-sm text-muted-foreground">{[p.id_number, p.detail].filter(Boolean).join(" · ")}</span>
              </span>
              {p.late && <span className="rounded-full bg-muted px-2.5 py-0.5 text-xs font-bold text-muted-foreground">Late</span>}
              {p.partial && !checked.has(p.id) && <span className="text-xs text-muted-foreground">No Time Out</span>}
              <span className={`rounded-full px-2.5 py-0.5 text-xs font-bold whitespace-nowrap ${checked.has(p.id) ? "bg-paid-soft text-paid" : "bg-owed-soft text-owed"}`}>
                {checked.has(p.id) ? "Present" : "Absent"}
              </span>
            </label>
          </li>
        ))}
        {people.length === 0 && <li className="px-4 py-8 text-center text-sm text-muted-foreground">Nobody here yet. Officers appear once assigned a position for this semester.</li>}
      </ul>

      {!locked && (
        <div className="sticky bottom-20 z-10 flex items-center gap-3 md:bottom-4">
          <button type="submit" disabled={pending} className="min-h-12 rounded-xl bg-primary px-6 text-sm font-bold text-primary-foreground shadow-lg disabled:opacity-60">
            {pending ? "Saving…" : `Save attendance (${checked.size} present)`}
          </button>
          {dirty && !pending && <span className="text-sm font-semibold text-owed">Not saved yet</span>}
          <FormStatus state={state} />
        </div>
      )}
    </form>
  );
}
