import { createClient } from "@supabase/supabase-js";
import { connection } from "next/server";

// Called four times a day by Vercel Cron (vercel.json), so the free-plan Supabase project keeps seeing use
// and isn't paused after a quiet week. It has to be a query that succeeds: the first version read a table
// signed-out visitors can't open, once a day, and the project was paused anyway (Dec 21, 2026).
// list_councils is the public list the join page shows. Only { ok } goes out.
export async function GET() {
  await connection(); // never prerender: it has to hit the database each call
  const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    auth: { persistSession: false },
  });
  const { error } = await supabase.rpc("list_councils");
  if (error) console.error("keepalive failed:", error.message);
  return Response.json({ ok: !error }, { status: error ? 503 : 200 });
}
