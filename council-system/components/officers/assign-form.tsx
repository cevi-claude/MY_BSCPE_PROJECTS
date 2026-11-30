"use client";

import { useActionState } from "react";
import { assignOfficer } from "@/app/(app)/officers/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const selectClass = "h-8 w-full rounded-lg border border-input bg-transparent px-2.5 text-sm";

export function AssignForm({
  semesterId,
  positions,
  members,
}: {
  semesterId: string;
  positions: string[];
  members: { id: string; full_name: string; id_number: string }[];
}) {
  const [state, action, pending] = useActionState(assignOfficer, null);
  return (
    <form action={action} className="grid gap-3 sm:grid-cols-[1fr_2fr_auto] sm:items-end">
      <input type="hidden" name="semester_id" value={semesterId} />
      <div className="grid gap-1.5">
        <Label htmlFor="position">Position</Label>
        {positions.length ? (
          <select id="position" name="position" required className={selectClass}>
            {positions.map((p) => (
              <option key={p}>{p}</option>
            ))}
          </select>
        ) : (
          <Input id="position" name="position" required />
        )}
      </div>
      <div className="grid gap-1.5">
        <Label htmlFor="member_id">Member</Label>
        <select id="member_id" name="member_id" required className={selectClass} defaultValue="">
          <option value="" disabled>Choose a member</option>
          {members.map((m) => (
            <option key={m.id} value={m.id}>
              {m.full_name} ({m.id_number})
            </option>
          ))}
        </select>
      </div>
      <Button type="submit" disabled={pending}>{pending ? "Assigning…" : "Assign"}</Button>
      {state?.error && <p role="alert" className="text-sm text-destructive sm:col-span-3">{state.error}</p>}
    </form>
  );
}
