"use server";

import { canView, isStaff, requireOrg } from "@/lib/auth";
import { formatDate } from "@/lib/format";
import { matchesResolution } from "@/lib/resolutions";
import { createClient } from "@/lib/supabase/server";

export type Hit = { group: "Members" | "Events" | "Resolutions" | "Announcements"; title: string; sub: string; href: string };

// Ctrl K search. RLS keeps every query inside the council (and students to what they may see); the role
// decides which groups are searched and where a hit leads, matching who can open each page.
export async function search(query: string): Promise<Hit[]> {
  const { role } = await requireOrg();
  // Characters PostgREST filters treat specially are dropped, the value is quoted (names can have dots),
  // and ilike wildcards are escaped.
  const q = query.replace(/[,()*"]/g, " ").trim().slice(0, 60);
  if (q.length < 2) return [];
  const like = `%${q.replace(/[%_\\]/g, (c) => `\\${c}`)}%`;
  const supabase = await createClient();
  const viewer = canView(role);
  const none = Promise.resolve({ data: null });

  const [members, events, resolutions, announcements] = await Promise.all([
    viewer
      ? supabase.from("members").select("id, full_name, id_number, section, active")
          .or(["full_name", "id_number", "section"].map((c) => `${c}.ilike."${like}"`).join(","))
          .order("active", { ascending: false }).order("full_name").limit(6)
      : none,
    viewer
      ? supabase.from("events").select("id, name, date").ilike("name", like).order("date", { ascending: false }).limit(5)
      : none,
    // ponytail: resolutions are matched in memory (number, year or title words); a council writes dozens a year.
    supabase.from("resolutions").select("id, number, series_year, title, status").order("series_year", { ascending: false }).order("number", { ascending: false }).limit(500),
    supabase.from("announcements").select("id, title, created_at").ilike("title", like).order("created_at", { ascending: false }).limit(4),
  ]);

  const no = (n: number, y: number) => `No. ${String(n).padStart(3, "0")}, s. ${y}`;
  return [
    ...(members.data ?? []).map((m) => ({
      group: "Members" as const, title: m.full_name, href: `/members/${m.id}`,
      sub: [m.id_number, m.section, !m.active && "Inactive"].filter(Boolean).join(" · "),
    })),
    ...(events.data ?? []).map((e) => ({ group: "Events" as const, title: e.name, sub: formatDate(e.date), href: `/events/${e.id}` })),
    ...(resolutions.data ?? []).filter((r) => matchesResolution(r, q)).slice(0, 5).map((r) => ({
      group: "Resolutions" as const, title: r.title, href: `/resolutions/${r.id}`,
      sub: `${no(r.number, r.series_year)}${r.status === "draft" ? " · Draft" : ""}`,
    })),
    ...(announcements.data ?? []).map((a) => ({
      group: "Announcements" as const, title: a.title, sub: formatDate(a.created_at),
      href: isStaff(role) ? `/announcements/${a.id}` : "/announcements",
    })),
  ];
}
