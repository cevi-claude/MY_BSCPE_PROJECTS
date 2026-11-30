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
  const { error } = await supabase.from("organizations").select("id").limit(1);
  // 42501 = reached the DB but RLS/grants blocked a signed-out visitor. That's connected.
  const ok = !error || error.code === "42501";
  return (
    <p className="text-sm text-neutral-500">
      Supabase: {ok ? "connected" : `not connected (${error.message})`}
    </p>
  );
}
