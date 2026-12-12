import Link from "next/link";
import { canView, isStaff, requireOrg } from "@/lib/auth";
import { formatDate } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";
import { AnnouncementForm } from "@/components/announcements/announcement-form";
import { Chip } from "@/components/dashboard/parts";
import { PageHeader, Panel } from "@/components/ui/page";
import { Plus } from "lucide-react";

export const instant = false;

export default async function AnnouncementsPage() {
  const { org, role } = await requireOrg();
  const staff = isStaff(role);
  const viewer = canView(role);
  const supabase = await createClient();
  // RLS shows members only published ones.
  const [{ data: items }, { data: events }] = await Promise.all([
    supabase.from("announcements").select("id, title, body, status, created_at, event:events(name, date)").order("created_at", { ascending: false }),
    staff ? supabase.from("events").select("id, name, date, venue").order("date", { ascending: false }).limit(50) : Promise.resolve({ data: [] }),
  ]);

  return (
    <div className="mx-auto grid max-w-6xl gap-5">
      <PageHeader
        title="Announcements"
        sub={viewer ? "Students only see published ones. We write the captions; you post them." : `News from ${org.short_name}.`}
        actions={staff && (
          <Panel label="New announcement" icon={Plus} wide={false}>
            <AnnouncementForm events={events ?? []} orgShort={org.short_name} />
          </Panel>
        )}
      />
      <div className={staff ? "grid gap-3 sm:grid-cols-[repeat(auto-fill,minmax(300px,1fr))]" : "mx-auto grid w-full max-w-2xl gap-3"}>
        {(items ?? []).map((a) => {
          const ev = a.event as unknown as { name: string; date: string } | null;
          const body = (
            <>
              <div className="flex items-center justify-between gap-2">
                <span className="min-w-0 truncate text-[13px] text-muted-foreground">{ev ? `${ev.name} · ${formatDate(ev.date)}` : formatDate(a.created_at)}</span>
                {viewer && <Chip tone={a.status === "draft" ? "warn" : "paid"}>{a.status === "draft" ? "Draft" : "Published"}</Chip>}
              </div>
              <p className="mt-1.5 text-base leading-snug font-bold">{a.title}</p>
              {a.body && <p className={`mt-1.5 text-sm whitespace-pre-line text-ink-2 ${staff ? "line-clamp-3" : ""}`}>{a.body}</p>}
            </>
          );
          return staff ? (
            <Link key={a.id} id={a.id} href={`/announcements/${a.id}`} className="block scroll-mt-20 rounded-[22px] bg-card px-[18px] py-4 shadow-card transition-transform hover:-translate-y-0.5">
              {body}
            </Link>
          ) : (
            <article key={a.id} id={a.id} className="scroll-mt-20 rounded-[22px] bg-card px-[18px] py-4 shadow-card target:ring-2 target:ring-primary">{body}</article>
          );
        })}
        {!items?.length && <p className="rounded-[22px] bg-card px-4 py-5 text-center text-sm text-muted-foreground shadow-card">No announcements yet.</p>}
      </div>
    </div>
  );
}
