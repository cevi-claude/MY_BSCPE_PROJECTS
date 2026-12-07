import { createClient } from "@supabase/supabase-js";
import { connection } from "next/server";

// Called once a day by Vercel Cron (vercel.json). One tiny read counts as database
// activity, so the free-plan Supabase project never hits its 7-day idle pause.
// Anon has no table grants, so Postgres answers "permission denied" (42501): that still
// means the database is up and answered, which is all we need. It reads nothing.
export async function GET() {
  await connection(); // never prerender: it has to hit the database each call
  const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    auth: { persistSession: false },
  });
  const { error } = await supabase.from("organizations").select("id").limit(1);
  const ok = !error || error.code === "42501";
  return Response.json({ ok }, { status: ok ? 200 : 503 });
}
