"use client";

import { useActionState } from "react";
import { addExpense } from "@/app/(app)/expenses/actions";
import { Button } from "@/components/ui/button";
import { FormStatus } from "@/components/ui/form-status";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function ExpenseForm({ today }: { today: string }) {
  const [state, action, pending] = useActionState(addExpense, null);
  return (
    <form action={action} className="grid gap-3">
      <div className="grid gap-3 sm:grid-cols-[1fr_1fr_2fr]">
        <div className="grid gap-1.5">
          <Label htmlFor="amount">Amount (₱)</Label>
          <Input id="amount" name="amount" type="number" min="0.01" step="0.01" required />
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor="date">Date</Label>
          <Input id="date" name="date" type="date" defaultValue={today} required />
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor="description">Description</Label>
          <Input id="description" name="description" placeholder="e.g. Tarpaulin for CpE Week" required />
        </div>
      </div>
      <div className="grid gap-1.5">
        <Label htmlFor="receipt">Receipt photo (optional, image or PDF up to 4MB)</Label>
        <Input id="receipt" name="receipt" type="file" accept="image/*,application/pdf" className="max-w-sm" />
      </div>
      <div className="flex items-center gap-3">
        <Button type="submit" disabled={pending}>{pending ? "Saving…" : "Add expense"}</Button>
        <FormStatus state={state} />
      </div>
    </form>
  );
}
