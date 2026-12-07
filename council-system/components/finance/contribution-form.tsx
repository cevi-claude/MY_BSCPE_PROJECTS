"use client";

import { useActionState } from "react";
import { recordContribution } from "@/app/(app)/finance/actions";
import { Button } from "@/components/ui/button";
import { FormStatus } from "@/components/ui/form-status";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import type { MemberOption } from "./charge-form";
import { todayManila } from "@/lib/form";

export function ContributionForm({ members }: { members: MemberOption[] }) {
  const [state, action, pending] = useActionState(recordContribution, null);
  return (
    <form action={action} className="grid gap-3">
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="grid gap-1.5">
          <Label htmlFor="c_amount">Amount (₱)</Label>
          <Input id="c_amount" name="amount" type="number" min="0.01" step="0.01" required />
        </div>
        <div className="grid gap-1.5 sm:col-span-2">
          <Label htmlFor="c_description">For / from</Label>
          <Input id="c_description" name="description" placeholder="e.g. Alumni donation for Department Week" required />
        </div>
      </div>
      <div className="grid gap-3 sm:grid-cols-[2fr_1fr]">
      <div className="grid gap-1.5">
        <Label htmlFor="c_member">Member (optional)</Label>
        <NativeSelect id="c_member" name="member_id" defaultValue="">
          <option value="">Not from a member</option>
          {members.map((m) => (
            <option key={m.id} value={m.id}>{m.full_name} ({m.id_number})</option>
          ))}
        </NativeSelect>
      </div>
      <div className="grid gap-1.5">
        <Label htmlFor="c_paid_on">Received on</Label>
        <Input id="c_paid_on" name="paid_on" type="date" defaultValue={todayManila()} max={todayManila()} />
      </div>
      </div>
      <div className="flex items-center gap-3">
        <Button type="submit" disabled={pending}>{pending ? "Saving…" : "Record contribution"}</Button>
        <FormStatus state={state} />
      </div>
    </form>
  );
}
