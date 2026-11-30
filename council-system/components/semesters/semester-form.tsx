"use client";

import { useActionState } from "react";
import { addSemester } from "@/app/(app)/semesters/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function SemesterForm() {
  const [state, action, pending] = useActionState(addSemester, null);
  return (
    <form action={action} className="grid gap-3 sm:grid-cols-[2fr_1fr_1fr_auto] sm:items-end">
      <div className="grid gap-1.5">
        <Label htmlFor="name">Name</Label>
        <Input id="name" name="name" placeholder="2nd Semester AY 2026-2027" required />
      </div>
      <div className="grid gap-1.5">
        <Label htmlFor="start_date">Start</Label>
        <Input id="start_date" name="start_date" type="date" />
      </div>
      <div className="grid gap-1.5">
        <Label htmlFor="end_date">End</Label>
        <Input id="end_date" name="end_date" type="date" />
      </div>
      <Button type="submit" disabled={pending}>{pending ? "Adding…" : "Add"}</Button>
      {state?.error && <p role="alert" className="text-sm text-destructive sm:col-span-4">{state.error}</p>}
      {state?.ok && <p role="status" className="text-sm text-muted-foreground sm:col-span-4">{state.ok}</p>}
    </form>
  );
}
