import Link from "next/link";
import { isStaff, requireOrg } from "@/lib/auth";
import { formatDate } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";
import { AnnouncementForm } from "@/components/announcements/announcement-form";

export const instant = false;

export default async function AnnouncementsPage() {
  const { org, role } = await requireOrg();
  const staff = isStaff(role);
  const supabase = await createClient();
  // RLS shows members only published ones.
  const [{ data: items }, { data: events }] = await Promise.all([
    supabase.from("announcements").select("id, title, body, status, created_at, event:events(name, date)").order("created_at", { ascending: false }),
    staff ? supabase.from("events").select("id, name, date, venue").order("date", { ascending: false }).limit(50) : Promise.resolve({ data: [] }),
  ]);

  return (
    <div className="grid max-w-4xl gap-5">
      <h1 className="text-2xl font-semibold">Announcements</h1>
      {staff && (
        <details className="rounded-lg border p-4">
          <summary className="cursor-pointer text-sm font-medium">New announcement</summary>
          <div className="pt-4">
            <AnnouncementForm events={events ?? []} orgShort={org.short_name} />
          </div>
        </details>
      )}
      <ul className="grid gap-3">
        {(items ?? []).map((a) => {
          const ev = a.event as unknown as { name: string; date: string } | null;
          return (
            <li key={a.id} className="rounded-lg border p-4">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                {staff ? (
                  <Link href={`/announcements/${a.id}`} className="font-medium hover:underline">{a.title}</Link>
                ) : (
                  <p className="font-medium">{a.title}</p>
                )}
                <p className="text-xs text-muted-foreground">
                  {staff && (a.status === "draft" ? "Draft · " : "Published · ")}
                  {formatDate(a.created_at)}
                </p>
              </div>
              {ev && <p className="text-sm text-muted-foreground">{ev.name} · {formatDate(ev.date)}</p>}
              {a.body && <p className={`mt-1 whitespace-pre-line text-sm ${staff ? "line-clamp-2" : ""}`}>{a.body}</p>}
            </li>
          );
        })}
        {!items?.length && <li className="rounded-lg border px-4 py-6 text-center text-sm text-muted-foreground">No announcements yet.</li>}
      </ul>
    </div>
  );
}
