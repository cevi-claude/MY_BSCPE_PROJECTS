import { redirect } from "next/navigation";
import { getUser } from "@/lib/auth";
import { NewPasswordForm } from "@/components/auth/password-forms";

export const instant = false;

// Reached from the recovery email via /auth/callback, which signs the user in first.
export default async function ResetPasswordPage() {
  const user = await getUser();
  if (!user) redirect("/login?notice=reset-failed");
  return (
    <main className="flex flex-1 items-center justify-center p-4">
      <NewPasswordForm email={user.email ?? ""} />
    </main>
  );
}
