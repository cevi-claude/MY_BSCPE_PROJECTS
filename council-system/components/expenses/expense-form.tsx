"use client";

import { useActionState, useId } from "react";
import { saveExpense } from "@/app/(app)/expenses/actions";
import { Button } from "@/components/ui/button";
import { FormStatus } from "@/components/ui/form-status";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";

export type ResolutionOption = { id: string; label: string };
export type ExpenseFields = { id: string; amount: number; date: string; description: string; resolution_id: string | null; hasReceipt: boolean };

// Add (no expense) or edit an uncertified one. Ids are prefixed so several edit forms can share the page.
export function ExpenseForm({ today, resolutions, expense }: { today: string; resolutions: ResolutionOption[]; expense?: ExpenseFields }) {
  const [state, action, pending] = useActionState(saveExpense, null);
  const p = useId();
  return (
    <form action={action} className="grid gap-3">
      {expense && <input type="hidden" name="id" value={expense.id} />}
      <div className="grid gap-3 sm:grid-cols-[1fr_1fr_2fr]">
        <div className="grid gap-1.5">
          <Label htmlFor={`${p}amount`}>Amount (₱)</Label>
          <Input id={`${p}amount`} name="amount" type="number" min="0.01" step="0.01" defaultValue={expense ? Number(expense.amount).toFixed(2) : undefined} required />
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor={`${p}date`}>Date</Label>
          <Input id={`${p}date`} name="date" type="date" defaultValue={expense?.date ?? today} required />
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor={`${p}description`}>Description</Label>
          <Input id={`${p}description`} name="description" defaultValue={expense?.description} placeholder="e.g. Tarpaulin for the general assembly" required />
        </div>
      </div>
      <div className="grid gap-1.5">
        <Label htmlFor={`${p}resolution`}>Approved by resolution</Label>
        <NativeSelect id={`${p}resolution`} name="resolution_id" defaultValue={expense?.resolution_id ?? ""}>
          <option value="">None (small purchase)</option>
          {resolutions.map((r) => <option key={r.id} value={r.id}>{r.label}</option>)}
        </NativeSelect>
      </div>
      <div className="grid gap-1.5">
        <Label htmlFor={`${p}receipt`}>
          {expense?.hasReceipt ? "Replace receipt (optional)" : expense ? "Attach receipt" : "Receipt photo (optional)"}, image or PDF up to 4MB
        </Label>
        <Input id={`${p}receipt`} name="receipt" type="file" accept="image/*,application/pdf" className="max-w-sm" />
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" disabled={pending}>{pending ? "Saving…" : expense ? "Save changes" : "Add expense"}</Button>
        <FormStatus state={state} />
      </div>
    </form>
  );
}
