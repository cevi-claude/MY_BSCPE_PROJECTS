import { redirect } from "next/navigation";
import { getUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { SetupForm } from "@/components/setup/setup-form";

export const instant = false;

export default async function SetupPage() {
  const user = await getUser();
  if (!user) redirect("/login");

  const supabase = await createClient();
  const { data: profile } = await supabase.from("profiles").select("org_id").eq("id", user.id).single();
  if (profile?.org_id) redirect("/dashboard");

  return (
    <main className="mx-auto w-full max-w-2xl p-4 sm:p-8">
      <h1 className="text-2xl font-semibold">Set up your council</h1>
      <p className="text-sm text-muted-foreground">You&apos;ll be the admin of this organization.</p>
      <p className="mb-6 mt-2 rounded-lg bg-muted p-3 text-sm">
        <strong>Joining an existing council?</strong> Don&apos;t fill this in. Ask an officer to add your email to the
        member roster, then reload this page. You&apos;ll be connected automatically.
      </p>
      <SetupForm />
    </main>
  );
}
