"use client";

import { Check } from "lucide-react";
import { useActionState } from "react";
import { recordPayment } from "@/app/(app)/finance/actions";
import { FormStatus } from "@/components/ui/form-status";
import { todayManila } from "@/lib/form";
import { formatDate, formatPeso } from "@/lib/format";

// Record a payment against one charge. Amount starts at the full balance; edit it for a partial payment.
// label: what the confirm names, e.g. "vinceee for Fine (Sports Day)". Officers can't delete a payment, so ask first.
export function PayForm({ obligationId, remainingCents, label }: { obligationId: string; remainingCents: number; label: string }) {
  const [state, action, pending] = useActionState(recordPayment, null);
  const full = (remainingCents / 100).toFixed(2);
  const confirmPay = (e: React.FormEvent<HTMLFormElement>) => {
    const fd = new FormData(e.currentTarget);
    const cents = Math.round(Number(fd.get("amount")) * 100);
    const on = String(fd.get("paid_on") || todayManila());
    const or = String(fd.get("receipt_no") ?? "").trim();
    if (!confirm(`Record ${formatPeso(cents)} from ${label}, paid ${formatDate(on)}${or ? `, OR ${or}` : ""}?`)) e.preventDefault();
  };
  return (
    <form action={action} onSubmit={confirmPay} className="grid gap-1.5">
      <input type="hidden" name="obligation_id" value={obligationId} />
      <div className="flex gap-2">
        <label className="flex h-11 w-32 flex-none items-center rounded-xl border bg-background px-3 text-base focus-within:ring-2 focus-within:ring-ring/50">
          <span className="text-muted-foreground">₱</span>
          <input
            name="amount"
            type="number"
            inputMode="decimal"
            min="0.01"
            step="0.01"
            max={full}
            defaultValue={full}
            aria-label="Amount paid"
            className="w-full min-w-0 bg-transparent pl-1 text-right tabular-nums outline-none"
            required
          />
        </label>
        <input
          name="paid_on"
          type="date"
          defaultValue={todayManila()}
          max={todayManila()}
          aria-label="Paid on"
          className="h-11 min-w-0 flex-1 rounded-xl border bg-background px-3 text-base"
        />
      </div>
      <input
        name="receipt_no"
        maxLength={40}
        placeholder="OR no. (optional)"
        aria-label="Official receipt number"
        className="h-11 min-w-0 rounded-xl border bg-background px-3 text-base"
      />
      <button
          type="submit"
          disabled={pending}
          className="inline-flex h-11 items-center justify-center gap-1.5 rounded-xl bg-primary px-4 text-sm font-bold whitespace-nowrap text-primary-foreground disabled:opacity-60"
        >
          <Check className="size-4" aria-hidden />
          {pending ? "Saving…" : "Record payment"}
        </button>
      <FormStatus state={state} />
    </form>
  );
}
