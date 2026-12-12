import Link from "next/link";
import { setReminderStatus } from "@/app/(app)/announcements/actions";
import { formatDate } from "@/lib/format";
import { Chip } from "@/components/dashboard/parts";
import { ActionButton } from "@/components/ui/action-button";
import { CopyButton } from "@/components/ui/copy-button";

export type Reminder = {
  id: string;
  announcement_id: string | null;
  platform: string;
  caption: string;
  due_date: string;
  status: "pending" | "posted" | "skipped";
  posted_at: string | null;
  event: { name: string; date: string } | null;
  poster?: { full_name: string | null; member: { full_name: string } | null } | null;
};

// Pending, but the event is over: the countdown caption can't be used any more.
export const isMissed = (r: Reminder, today: string) => r.status === "pending" && !!r.event && r.event.date < today;

// Copy the caption, post it yourself, then mark it. The system never posts to Facebook.
// Ones to post now are cards with the caption showing; everything else (missed, done, later) is a row.
export function ReminderList({ reminders, today, showEvent = true, empty = "No reminders." }: { reminders: Reminder[]; today: string; showEvent?: boolean; empty?: string }) {
  if (!reminders.length) return <p className="rounded-[22px] bg-card px-4 py-5 text-center text-sm text-muted-foreground shadow-card">{empty}</p>;
  const isCard = (r: Reminder) => r.status === "pending" && !isMissed(r, today) && r.due_date <= today;
  const cards = reminders.filter(isCard);
  const rows = reminders.filter((r) => !isCard(r));
  const eventLink = (r: Reminder) =>
    showEvent && r.event && (r.announcement_id ? <Link href={`/announcements/${r.announcement_id}`} className="underline-offset-2 hover:underline">{r.event.name}</Link> : r.event.name);

  return (
    <div className="grid gap-3">
      {cards.map((r) => {
        const late = r.due_date < today;
        return (
          <article key={r.id} className="grid gap-3 rounded-[22px] bg-card p-4 shadow-card">
            <div className="flex flex-wrap items-center gap-2">
              <Chip tone="brand">{r.platform}</Chip>
              {late && <Chip tone="warn">Countdown out of date</Chip>}
              <span className="text-sm font-bold">{eventLink(r) || (late ? `Was due ${formatDate(r.due_date)}` : "Today")}</span>
            </div>
            <p className="rounded-[14px] bg-muted p-3 text-sm leading-relaxed whitespace-pre-line text-ink-2">{r.caption}</p>
            <div className="flex flex-wrap items-center gap-2">
              <CopyButton text={r.caption} label="Copy caption" variant="default" className="flex-1" />
              <ActionButton action={setReminderStatus.bind(null, r.id, "posted")} variant="outline">Mark posted</ActionButton>
              <ActionButton action={setReminderStatus.bind(null, r.id, "skipped")} variant="ghost">Skip</ActionButton>
            </div>
          </article>
        );
      })}
      {rows.length > 0 && (
        <div className="divide-y overflow-hidden rounded-[22px] bg-card shadow-card">
          {rows.map((r) => {
            const missed = isMissed(r, today);
            const by = r.poster?.member?.full_name ?? r.poster?.full_name;
            const when =
              r.status === "posted" ? ["Posted", r.posted_at && formatDate(r.posted_at), by && `by ${by}`].filter(Boolean).join(" ")
              : r.status === "skipped" ? "Skipped"
              : missed ? `Event was ${formatDate(r.event!.date)}`
              : formatDate(r.due_date);
            const ev = eventLink(r);
            return (
              <div key={r.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
                <div className="min-w-0 flex-1">
                  <p className={`text-[15px] font-semibold ${missed ? "text-muted-foreground" : ""}`}>{ev || r.platform}</p>
                  <p className={`text-[13px] ${missed ? "text-faint" : "text-muted-foreground"}`}>{[ev && r.platform, when].filter(Boolean).join(" · ")}</p>
                </div>
                {r.status === "posted" && <Chip tone="paid">Posted</Chip>}
                {r.status === "skipped" && <Chip tone="muted">Skipped</Chip>}
                {r.status === "pending" && !missed && <CopyButton text={r.caption} label="Copy early" />}
                {r.status !== "pending" && <ActionButton action={setReminderStatus.bind(null, r.id, "pending")} variant="ghost">Undo</ActionButton>}
                {missed && <ActionButton action={setReminderStatus.bind(null, r.id, "skipped")} variant="outline">Skip</ActionButton>}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
