"use client";

import { useActionState, useId } from "react";
import { saveSemester } from "@/app/(app)/semesters/actions";
import { Button } from "@/components/ui/button";
import { FormStatus } from "@/components/ui/form-status";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

type Semester = { id: string; name: string; start_date: string | null; end_date: string | null };

// Add a semester, or edit one when `semester` is given.
export function SemesterForm({ semester }: { semester?: Semester }) {
  const [state, action, pending] = useActionState(saveSemester, null);
  const p = useId();
  return (
    <form action={action} className="grid gap-3 sm:grid-cols-[2fr_1fr_1fr_auto] sm:items-end">
      {semester && <input type="hidden" name="id" value={semester.id} />}
      <div className="grid gap-1.5">
        <Label htmlFor={`${p}name`}>Name</Label>
        <Input id={`${p}name`} name="name" defaultValue={semester?.name} placeholder="2nd Semester AY 2026-2027" maxLength={80} required />
      </div>
      <div className="grid gap-1.5">
        <Label htmlFor={`${p}start`}>Start</Label>
        <Input id={`${p}start`} name="start_date" type="date" defaultValue={semester?.start_date ?? ""} />
      </div>
      <div className="grid gap-1.5">
        <Label htmlFor={`${p}end`}>End</Label>
        <Input id={`${p}end`} name="end_date" type="date" defaultValue={semester?.end_date ?? ""} />
      </div>
      <Button type="submit" disabled={pending}>{pending ? "Saving…" : semester ? "Save" : "Add"}</Button>
      <div className="sm:col-span-4"><FormStatus state={state} /></div>
    </form>
  );
}
