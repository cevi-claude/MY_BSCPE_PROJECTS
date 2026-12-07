import Link from "next/link";
import { isStaff, requireOrg } from "@/lib/auth";
import { formatDate } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";
import { AnnouncementForm } from "@/components/announcements/announcement-form";
import { Chip, IconTile } from "@/components/dashboard/parts";
import { PageHeader, Panel } from "@/components/ui/page";
import { Megaphone, Plus } from "lucide-react";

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
    <div className="mx-auto grid max-w-3xl gap-5">
      <PageHeader title="Announcements" sub={staff ? "Drafts are only visible to officers." : `News from ${org.short_name}.`} />
      {staff && (
        <Panel label="New announcement" icon={Plus}>
          <AnnouncementForm events={events ?? []} orgShort={org.short_name} />
        </Panel>
      )}
      <div className="grid gap-3">
        {(items ?? []).map((a) => {
          const ev = a.event as unknown as { name: string; date: string } | null;
          const body = (
            <>
              <div className="flex items-start gap-3">
                <IconTile icon={Megaphone} />
                <div className="min-w-0 flex-1">
                  <p className="text-[15px] leading-snug font-bold">{a.title}</p>
                  <p className="text-sm text-muted-foreground">
                    {formatDate(a.created_at)}
                    {ev && ` · ${ev.name}, ${formatDate(ev.date)}`}
                  </p>
                </div>
                {staff && <Chip tone={a.status === "draft" ? "brand" : "paid"}>{a.status === "draft" ? "Draft" : "Published"}</Chip>}
              </div>
              {a.body && <p className={`mt-3 text-sm whitespace-pre-line ${staff ? "line-clamp-2" : ""}`}>{a.body}</p>}
            </>
          );
          return staff ? (
            <Link key={a.id} id={a.id} href={`/announcements/${a.id}`} className="block scroll-mt-20 rounded-2xl border bg-card p-4 hover:border-primary">
              {body}
            </Link>
          ) : (
            <article key={a.id} id={a.id} className="scroll-mt-20 rounded-2xl border bg-card p-4 target:border-primary target:ring-2 target:ring-primary/20">{body}</article>
          );
        })}
        {!items?.length && <p className="rounded-2xl border bg-card px-4 py-5 text-center text-sm text-muted-foreground">No announcements yet.</p>}
      </div>
    </div>
  );
}
