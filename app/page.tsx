import { Suspense } from "react";
import { createClient } from "@/lib/supabase/server";

// Placeholder until the auth + setup wizard phase. Confirms the Supabase connection.
export default function Home() {
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-2 p-8">
      <h1 className="text-2xl font-semibold">Council System</h1>
      <Suspense fallback={<p className="text-sm text-neutral-500">Checking Supabase…</p>}>
        <SupabaseStatus />
      </Suspense>
    </main>
  );
}

async function SupabaseStatus() {
  const supabase = await createClient();
  const { error } = await supabase.from("organizations").select("id", { head: true, count: "exact" });
  return (
    <p className="text-sm text-neutral-500">
      Supabase: {error ? `not connected (${error.message})` : "connected"}
    </p>
  );
}
