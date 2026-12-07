import { createClient } from "@supabase/supabase-js";
import { connection } from "next/server";

// Called once a day by Vercel Cron (vercel.json). One tiny read counts as database
// activity, so the free-plan Supabase project never hits its 7-day idle pause.
// Anon key + RLS: it reads nothing private (the row count is all it gets, usually 0).
export async function GET() {
  await connection(); // never prerender: it has to hit the database each call
  const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    auth: { persistSession: false },
  });
  const { error } = await supabase.from("organizations").select("id", { head: true, count: "exact" });
  return Response.json({ ok: !error }, { status: error ? 503 : 200 });
}
