"use client";

import { useActionState } from "react";
import { assignOfficer } from "@/app/(app)/officers/actions";
import { Button } from "@/components/ui/button";
import { FormStatus } from "@/components/ui/form-status";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";

export function AssignForm({
  semesterId,
  positions,
  firstOpen,
  holders,
  held,
  members,
}: {
  semesterId: string;
  positions: string[];
  firstOpen?: string; // preselected: the first position nobody holds yet
  holders: Record<string, string[]>; // position → who holds it this semester
  held: Record<string, string>; // member id → their position this semester
  members: { id: string; full_name: string; id_number: string }[];
}) {
  const [state, action, pending] = useActionState(assignOfficer, null);
  return (
    <form action={action} className="grid gap-3 sm:grid-cols-[1fr_2fr_auto] sm:items-end">
      <input type="hidden" name="semester_id" value={semesterId} />
      <div className="grid gap-1.5">
        <Label htmlFor="position">Position</Label>
        {positions.length ? (
          <NativeSelect id="position" name="position" required defaultValue={firstOpen ?? positions[0]}>
            {positions.map((p) => (
              <option key={p} value={p}>{holders[p] ? `${p} · ${holders[p].join(", ")}` : p}</option>
            ))}
          </NativeSelect>
        ) : (
          <Input id="position" name="position" required />
        )}
      </div>
      <div className="grid gap-1.5">
        <Label htmlFor="member_id">Member</Label>
        <NativeSelect id="member_id" name="member_id" required defaultValue="">
          <option value="" disabled>Choose a member</option>
          {members.map((m) => (
            <option key={m.id} value={m.id}>
              {m.full_name} ({m.id_number}){held[m.id] ? ` · ${held[m.id]}` : ""}
            </option>
          ))}
        </NativeSelect>
      </div>
      <Button type="submit" disabled={pending}>{pending ? "Assigning…" : "Assign"}</Button>
      {state && <div className="sm:col-span-3"><FormStatus state={state} /></div>}
    </form>
  );
}
