"use client";

import { useActionState } from "react";
import { chargeMembers } from "@/app/(app)/finance/actions";
import { Button } from "@/components/ui/button";
import { FormStatus } from "@/components/ui/form-status";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";

export type MemberOption = { id: string; full_name: string; id_number: string; section: string | null };

// Charge a fine, due, or collectible. With memberId it charges that one member only.
export function ChargeForm({ members = [], memberId }: { members?: MemberOption[]; memberId?: string }) {
  const [state, action, pending] = useActionState(chargeMembers, null);
  const sections = [...new Set(members.map((m) => m.section).filter(Boolean))].sort() as string[];

  return (
    <form action={action} className="grid gap-3">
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
          <Input id="amount" name="amount" type="number" min="0.01" step="0.01" required />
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
            <NativeSelect id="target" name="target" defaultValue="all">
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
      <div className="flex items-center gap-3">
        <Button type="submit" disabled={pending}>{pending ? "Charging…" : "Charge"}</Button>
        <FormStatus state={state} />
      </div>
    </form>
  );
}
