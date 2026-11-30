"use client";

import { useActionState } from "react";
import { recordPayment } from "@/app/(app)/finance/actions";
import { Button } from "@/components/ui/button";
import { FormStatus } from "@/components/ui/form-status";
import { Input } from "@/components/ui/input";

// Inline "record payment" for one obligation; amount defaults to the full remaining balance.
export function PayForm({ obligationId, remainingCents }: { obligationId: string; remainingCents: number }) {
  const [state, action, pending] = useActionState(recordPayment, null);
  return (
    <form action={action} className="flex flex-wrap items-center justify-end gap-1.5">
      <input type="hidden" name="obligation_id" value={obligationId} />
      <Input
        name="amount"
        type="number"
        min="0.01"
        step="0.01"
        max={(remainingCents / 100).toFixed(2)}
        defaultValue={(remainingCents / 100).toFixed(2)}
        aria-label="Payment amount"
        className="h-7 w-24 text-right"
        required
      />
      <Button type="submit" size="sm" variant="outline" disabled={pending}>{pending ? "…" : "Pay"}</Button>
      {state?.error && <FormStatus state={state} className="basis-full text-right" />}
    </form>
  );
}
