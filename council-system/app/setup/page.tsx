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
      <p className="font-mono text-[11px] font-semibold tracking-[0.08em] text-brand-strong uppercase">New council setup</p>
      <h1 className="text-[28px] leading-tight font-extrabold tracking-tight">Set up your council</h1>
      <p className="text-sm text-muted-foreground">You&apos;ll be the admin of this organization. Everything here can be changed later in Settings.</p>
      <p className="mt-4 mb-6 rounded-tile bg-warn-soft p-4 text-sm text-warn">
        <strong>Joining an existing council?</strong> Don&apos;t fill this in. Ask an officer to add your email to the
        member roster, then reload this page. You&apos;ll be connected automatically.
      </p>
      <SetupForm />
    </main>
  );
}
