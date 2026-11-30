import { Suspense } from "react";
import { AuthForm } from "@/components/auth/auth-form";
import { LoginNotice } from "@/components/auth/login-notice";

export default function LoginPage() {
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-3 p-4">
      {/* Reads ?notice= on the client, so the page itself stays static. */}
      <Suspense fallback={null}>
        <LoginNotice />
      </Suspense>
      <AuthForm mode="login" />
    </main>
  );
}
