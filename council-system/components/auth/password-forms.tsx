"use client";

import Link from "next/link";
import { useActionState } from "react";
import { requestPasswordReset, updatePassword } from "@/app/(auth)/actions";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

function Status({ state }: { state: { error?: string; notice?: string } | null }) {
  if (state?.error) return <p role="alert" className="text-sm text-destructive">{state.error}</p>;
  if (state?.notice) return <p role="status" className="text-sm text-muted-foreground">{state.notice}</p>;
  return null;
}

export function ForgotPasswordForm() {
  const [state, action, pending] = useActionState(requestPasswordReset, null);
  return (
    <Card className="w-full max-w-[400px]">
      <CardHeader>
        <CardTitle>Reset your password</CardTitle>
      </CardHeader>
      <CardContent>
        <form action={action} className="flex flex-col gap-4">
          <div className="grid gap-1.5">
            <Label htmlFor="email">Email</Label>
            <Input id="email" name="email" type="email" autoComplete="email" required />
          </div>
          <Status state={state} />
          <Button type="submit" className="h-12 rounded-[14px] text-[15px] font-bold" disabled={pending}>{pending ? "Sending…" : "Send reset link"}</Button>
          <p className="text-center text-sm text-muted-foreground">
            <Link href="/login?signin=1" className="-my-3 inline-flex min-h-11 items-center font-bold text-brand-strong underline-offset-4 hover:underline">Back to sign in</Link>
          </p>
        </form>
      </CardContent>
    </Card>
  );
}

export function NewPasswordForm({ email }: { email: string }) {
  const [state, action, pending] = useActionState(updatePassword, null);
  return (
    <Card className="w-full max-w-[400px]">
      <CardHeader>
        <CardTitle>Set a new password</CardTitle>
        <p className="text-sm text-muted-foreground">{email}</p>
      </CardHeader>
      <CardContent>
        <form action={action} className="flex flex-col gap-4">
          {/* Lets password managers save the new password against the right account. */}
          <input type="email" name="username" autoComplete="username" value={email} readOnly hidden />
          <div className="grid gap-1.5">
            <Label htmlFor="password">New password</Label>
            <Input id="password" name="password" type="password" autoComplete="new-password" minLength={8} required />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="confirm">Confirm new password</Label>
            <Input id="confirm" name="confirm" type="password" autoComplete="new-password" minLength={8} required />
          </div>
          <Status state={state} />
          <Button type="submit" className="h-12 rounded-[14px] text-[15px] font-bold" disabled={pending}>{pending ? "Saving…" : "Save new password"}</Button>
        </form>
      </CardContent>
    </Card>
  );
}
