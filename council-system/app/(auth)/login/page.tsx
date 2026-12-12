import { Suspense } from "react";
import { AuthForm } from "@/components/auth/auth-form";
import { LoginNotice } from "@/components/auth/login-notice";

export default function LoginPage() {
  return (
    <>
      {/* Reads ?notice= on the client, so the page itself stays static. */}
      <Suspense fallback={null}>
        <LoginNotice />
      </Suspense>
      <AuthForm mode="login" />
      <p className="max-w-sm text-center text-[13px] text-muted-foreground">
        Starting a new council? Create an account first. Setting up the council comes right after.
      </p>
    </>
  );
}
