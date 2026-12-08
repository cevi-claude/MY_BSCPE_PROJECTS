"use client";

import { useActionState } from "react";
import { saveMember } from "@/app/(app)/members/actions";
import { Button } from "@/components/ui/button";
import { FormStatus } from "@/components/ui/form-status";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export type MemberFields = {
  id: string;
  id_number: string;
  full_name: string;
  section: string | null;
  year_level: string | null;
  email: string | null;
  active: boolean;
};

// Add (no member) or edit (member given).
export function MemberForm({ member }: { member?: MemberFields }) {
  const [state, action, pending] = useActionState(saveMember, null);
  const f = (id: string, label: string, props: React.ComponentProps<typeof Input> = {}) => (
    <div className="grid gap-1.5">
      <Label htmlFor={id}>{label}</Label>
      <Input id={id} name={id} defaultValue={(member?.[id as keyof MemberFields] as string) ?? ""} {...props} />
    </div>
  );

  return (
    <form action={action} className="grid gap-3">
      {member && <input type="hidden" name="id" value={member.id} />}
      <div className="grid gap-3 sm:grid-cols-2">
        {f("id_number", "ID number", { required: true })}
        {f("full_name", "Full name", { required: true })}
        {f("section", "Section")}
        {f("year_level", "Year level")}
        {f("email", "Email (lets them sign in)", { type: "email" })}
      </div>
      {member && (
        <label className="flex min-h-11 items-start gap-3 text-sm">
          <input type="checkbox" name="active" defaultChecked={member.active} className="mt-0.5 size-5 flex-none accent-primary" />
          <span>
            <span className="font-semibold">Active</span>
            <span className="block text-muted-foreground">Inactive members aren&rsquo;t fined or counted at events. Their records stay.</span>
          </span>
        </label>
      )}
      <div className="flex items-center gap-3">
        <Button type="submit" disabled={pending}>{pending ? "Saving…" : member ? "Save" : "Add member"}</Button>
        <FormStatus state={state} />
      </div>
    </form>
  );
}
