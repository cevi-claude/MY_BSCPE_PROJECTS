"use client";

import { useActionState, useState } from "react";
import { saveManualAttendance } from "@/app/(app)/events/actions";
import { normName } from "@/lib/attendance";
import { Button } from "@/components/ui/button";
import { FormStatus } from "@/components/ui/form-status";
import { Input } from "@/components/ui/input";

export type CheckinPerson = {
  id: string;
  full_name: string;
  id_number: string;
  detail: string | null; // position or section
  present: boolean;
  partial: boolean; // Time In but no required Time Out
};

// Checked = present, unchecked = absent. Filtering hides rows but keeps them in the form.
export function CheckinForm({ eventId, people, locked }: { eventId: string; people: CheckinPerson[]; locked: boolean }) {
  const [state, action, pending] = useActionState(saveManualAttendance, null);
  const [checked, setChecked] = useState(() => new Set(people.filter((p) => p.present).map((p) => p.id)));
  const [q, setQ] = useState("");
  const needle = normName(q);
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
        <Input type="search" placeholder="Search" value={q} onChange={(e) => setQ(e.target.value)} className="max-w-56" aria-label="Search" />
        {!locked && (
          <>
            <Button type="button" variant="outline" size="sm" onClick={() => setChecked(new Set(people.map((p) => p.id)))}>Check all</Button>
            <Button type="button" variant="outline" size="sm" onClick={() => setChecked(new Set())}>Clear</Button>
          </>
        )}
        <p className="text-sm text-muted-foreground">
          {checked.size} of {people.length} present
        </p>
      </div>

      <ul className="divide-y rounded-lg border">
        {people.map((p) => (
          <li key={p.id} hidden={!!needle && !normName(`${p.full_name} ${p.id_number}`).includes(needle)}>
            <input type="hidden" name="scope" value={p.id} />
            <label className="flex cursor-pointer items-center gap-3 px-3 py-2 text-sm has-[:disabled]:cursor-default">
              <input
                type="checkbox"
                name="present"
                value={p.id}
                checked={checked.has(p.id)}
                onChange={(e) => toggle(p.id, e.target.checked)}
                disabled={locked}
                className="size-4"
              />
              <span className="min-w-0 flex-1">
                {p.full_name}
                <span className="text-muted-foreground"> · {p.id_number}{p.detail && ` · ${p.detail}`}</span>
              </span>
              {p.partial && !checked.has(p.id) && <span className="text-xs text-muted-foreground">Time In only</span>}
              <span className={`w-14 text-right text-xs font-medium ${checked.has(p.id) ? "" : "text-destructive"}`}>
                {checked.has(p.id) ? "Present" : "Absent"}
              </span>
            </label>
          </li>
        ))}
        {people.length === 0 && <li className="px-3 py-6 text-center text-sm text-muted-foreground">Nobody in this list.</li>}
      </ul>

      {!locked && (
        <div className="flex items-center gap-3">
          <Button type="submit" disabled={pending}>{pending ? "Saving…" : "Save attendance"}</Button>
          <FormStatus state={state} />
        </div>
      )}
    </form>
  );
}
