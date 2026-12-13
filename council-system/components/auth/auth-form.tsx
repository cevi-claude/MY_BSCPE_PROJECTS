"use client";

import Link from "next/link";
import { useActionState } from "react";
import { signIn, signUp } from "@/app/(auth)/actions";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const INTENT = {
  new: {
    title: "Create an account for a new council",
    note: "Next you'll set up the council: its name, school, logos, colour and officer positions.",
  },
  join: {
    title: "Join your council",
    note: "Use the email your council's officers put on the member list. Once you confirm it, you're connected to your council automatically.",
  },
};

// intent: which choice on the sign-in page brought them here (signup only).
// council: short name of the council picked on the Join path, used in the note.
export function AuthForm({ mode, intent, council }: { mode: "login" | "signup"; intent?: keyof typeof INTENT; council?: string }) {
  const [state, action, pending] = useActionState(mode === "login" ? signIn : signUp, null);
  const isSignup = mode === "signup";

  return (
    <Card className="w-full max-w-[400px]">
      <CardHeader>
        <CardTitle>{isSignup ? (intent ? INTENT[intent].title : "Create an account") : "Sign in"}</CardTitle>
        {isSignup && intent && (
          <p className="text-sm text-muted-foreground">
            {council
              ? `Use the email ${council}'s officers put on the member list. Once you confirm it, you're in ${council} automatically.`
              : INTENT[intent].note}
          </p>
        )}
      </CardHeader>
      <CardContent>
        <form action={action} className="flex flex-col gap-4">
          {isSignup && (
            <div className="grid gap-1.5">
              <Label htmlFor="full_name">Full name</Label>
              <Input id="full_name" name="full_name" autoComplete="name" required />
            </div>
          )}
          <div className="grid gap-1.5">
            <Label htmlFor="email">Email</Label>
            <Input id="email" name="email" type="email" autoComplete="email" required />
          </div>
          <div className="grid gap-1.5">
            <div className="flex items-center justify-between">
              <Label htmlFor="password">Password</Label>
              {!isSignup && (
                <Link href="/forgot-password" className="-my-3 inline-flex min-h-11 items-center text-[13px] font-semibold text-brand-strong underline-offset-4 hover:underline">
                  Forgot password?
                </Link>
              )}
            </div>
            <Input
              id="password"
              name="password"
              type="password"
              autoComplete={isSignup ? "new-password" : "current-password"}
              minLength={isSignup ? 8 : undefined}
              required
            />
          </div>
          {state?.error && <p role="alert" className="text-sm text-destructive">{state.error}</p>}
          {state?.notice && <p role="status" className="text-sm text-muted-foreground">{state.notice}</p>}
          <Button type="submit" className="h-12 rounded-[14px] text-[15px] font-bold" disabled={pending}>
            {pending ? "Please wait…" : isSignup ? "Create account" : "Sign in"}
          </Button>
          {/* Sign in lives under the two choices on /login, so only sign-up needs a way back. */}
          {isSignup && (
            <p className="text-center text-sm text-muted-foreground">
              Already have an account?{" "}
              <Link href="/login?signin=1" className="-my-3 inline-flex min-h-11 items-center font-bold text-brand-strong underline-offset-4 hover:underline">
                Sign in
              </Link>
            </p>
          )}
        </form>
      </CardContent>
    </Card>
  );
}
