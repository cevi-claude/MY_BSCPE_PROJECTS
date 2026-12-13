"use client";

import { useSearchParams } from "next/navigation";
import { AuthForm } from "./auth-form";

// Returning users open this. It starts open when they came for it (?signin, from sign-up or a
// password page) or a notice (email confirmed, link expired) asks them to sign in.
export function SignInSection() {
  const params = useSearchParams();
  const open = params.has("signin") || params.has("notice");
  return (
    <details open={open} className="group grid w-full max-w-[400px] justify-items-center gap-4">
      <summary className="inline-flex min-h-11 cursor-pointer list-none items-center gap-1 rounded-full px-4 text-sm text-muted-foreground group-open:hidden hover:bg-muted [&::-webkit-details-marker]:hidden">
        Already have an account? <span className="font-bold text-brand-strong">Sign in</span>
      </summary>
      <AuthForm mode="login" />
    </details>
  );
}
