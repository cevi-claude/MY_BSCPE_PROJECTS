"use client";

import { useActionState } from "react";
import { inviteAccess, setAccess } from "@/app/(app)/settings/actions";
import { Button } from "@/components/ui/button";
import { FormStatus } from "@/components/ui/form-status";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";

export function InviteForm() {
  const [state, action, pending] = useActionState(inviteAccess, null);
  return (
    <form action={action} className="grid gap-3">
      <div className="grid gap-3 sm:grid-cols-[2fr_1fr]">
        <div className="grid gap-1.5">
          <Label htmlFor="invite-email">Email</Label>
          <Input id="invite-email" name="email" type="email" required placeholder="adviser@school.edu.ph" />
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor="invite-role">Joins as</Label>
          <NativeSelect id="invite-role" name="role" defaultValue="adviser">
            <option value="adviser">Adviser (view only)</option>
            <option value="admin">Admin</option>
          </NativeSelect>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" disabled={pending}>{pending ? "Inviting…" : "Invite"}</Button>
        <FormStatus state={state} />
      </div>
    </form>
  );
}

// Account role for one person. Officer isn't here: it comes from holding a position this semester.
export function RoleForm({ id, role, label, officer }: { id: string; role: string; label: string; officer: boolean }) {
  const [state, action, pending] = useActionState(setAccess.bind(null, id), null);
  return (
    <form action={action} className="flex flex-wrap items-center gap-2">
      <NativeSelect name="role" defaultValue={role} aria-label={`Access for ${label}`} className="w-auto">
        <option value="member">{officer ? "Officer (from position)" : "Member"}</option>
        <option value="adviser">Adviser (view only)</option>
        <option value="admin">Admin</option>
      </NativeSelect>
      <Button type="submit" variant="outline" disabled={pending}>{pending ? "Saving…" : "Save"}</Button>
      <FormStatus state={state} />
    </form>
  );
}
