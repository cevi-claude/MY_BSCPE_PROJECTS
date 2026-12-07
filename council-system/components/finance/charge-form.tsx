"use client";

import { useActionState, useState } from "react";
import { chargeMembers } from "@/app/(app)/finance/actions";
import { Button } from "@/components/ui/button";
import { FormStatus } from "@/components/ui/form-status";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import { positiveMoney } from "@/lib/form";
import { formatPeso, toCents } from "@/lib/format";

export type MemberOption = { id: string; full_name: string; id_number: string; section: string | null };

// Charge a fine, due, or collectible. With memberId it charges that one member only.
export function ChargeForm({ members = [], memberId }: { members?: MemberOption[]; memberId?: string }) {
  const [state, action, pending] = useActionState(chargeMembers, null);
  const sections = [...new Set(members.map((m) => m.section).filter(Boolean))].sort() as string[];
  const [amount, setAmount] = useState("");
  const [target, setTarget] = useState("all");
  // Same matching as chargeMembers on the server (members here are the active ones).
  const count = memberId || !(target === "all" || target.startsWith("section:"))
    ? 1
    : members.filter((m) => target === "all" || m.section === target.slice(8)).length;
  const each = positiveMoney(amount) ? toCents(amount) : 0;
  const label = !each ? "Charge"
    : count === 1 ? `Charge 1 member ${formatPeso(each)}`
    : `Charge ${count} members ${formatPeso(each)} each (${formatPeso(each * count)})`;

  return (
    <form action={action} onSubmit={(e) => { if (count > 1 && !confirm(`${label}?`)) e.preventDefault(); }} className="grid gap-3">
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="grid gap-1.5">
          <Label htmlFor="type">Type</Label>
          <NativeSelect id="type" name="type" defaultValue="due">
            <option value="due">Semester due</option>
            <option value="collectible">Collectible</option>
            <option value="fine">Fine</option>
          </NativeSelect>
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor="amount">Amount (₱)</Label>
          <Input id="amount" name="amount" type="number" inputMode="decimal" min="0.01" step="0.01" required value={amount} onChange={(e) => setAmount(e.target.value)} />
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor="due_date">Due date</Label>
          <Input id="due_date" name="due_date" type="date" />
        </div>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="grid gap-1.5">
          <Label htmlFor="description">Description</Label>
          <Input id="description" name="description" placeholder="e.g. 1st Sem membership fee" />
        </div>
        {memberId ? (
          <input type="hidden" name="target" value={memberId} />
        ) : (
          <div className="grid gap-1.5">
            <Label htmlFor="target">Charge</Label>
            <NativeSelect id="target" name="target" value={target} onChange={(e) => setTarget(e.target.value)}>
              <option value="all">All active members</option>
              {sections.map((s) => (
                <option key={s} value={`section:${s}`}>Section {s}</option>
              ))}
              <optgroup label="One member">
                {members.map((m) => (
                  <option key={m.id} value={m.id}>{m.full_name} ({m.id_number})</option>
                ))}
              </optgroup>
            </NativeSelect>
          </div>
        )}
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" disabled={pending} className="w-full font-bold whitespace-normal sm:w-auto">{pending ? "Charging…" : label}</Button>
        <FormStatus state={state} />
      </div>
    </form>
  );
}
