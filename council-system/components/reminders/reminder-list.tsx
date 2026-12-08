import Link from "next/link";
import { setReminderStatus } from "@/app/(app)/announcements/actions";
import { formatDate } from "@/lib/format";
import { IconTile } from "@/components/dashboard/parts";
import { ActionButton } from "@/components/ui/action-button";
import { Check, Send, SkipForward } from "lucide-react";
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
export function ReminderList({ reminders, today, showEvent = true }: { reminders: Reminder[]; today: string; showEvent?: boolean }) {
  if (!reminders.length) return <p className="rounded-2xl border bg-card px-4 py-5 text-center text-sm text-muted-foreground">No reminders.</p>;
  return (
    <div className="divide-y overflow-hidden rounded-2xl border bg-card">
      {reminders.map((r) => {
        const missed = isMissed(r, today);
        const late = r.status === "pending" && !missed && r.due_date < today;
        const by = r.poster?.member?.full_name ?? r.poster?.full_name;
        const when =
          r.status === "posted"
            ? ["Posted", r.posted_at && formatDate(r.posted_at), by && `by ${by}`].filter(Boolean).join(" ")
            : r.status === "skipped"
              ? "Skipped"
              : missed
                ? `Missed · event was ${formatDate(r.event!.date)}`
                : `${r.due_date === today ? "Today" : formatDate(r.due_date)}${late ? " · late: the caption's countdown is out of date" : ""}`;
        return (
          <div key={r.id} className="grid gap-2 px-4 py-3">
            <div className="flex items-center gap-3">
              <IconTile
                icon={r.status === "posted" ? Check : r.status === "skipped" || missed ? SkipForward : Send}
                tone={late ? "owed" : r.status === "posted" ? "paid" : "brand"}
              />
              <div className="min-w-0 flex-1">
                <p className="truncate text-[15px] font-semibold">
                  {r.platform}
                  {showEvent && r.event && (
                    <span className="font-normal text-muted-foreground">
                      {" · "}
                      {r.announcement_id ? <Link href={`/announcements/${r.announcement_id}`} className="underline-offset-2 hover:underline">{r.event.name}</Link> : r.event.name}
                    </span>
                  )}
                </p>
                <p className={`text-sm ${late ? "font-semibold text-owed" : "text-muted-foreground"}`}>{when}</p>
              </div>
              {r.status !== "pending" && <ActionButton action={setReminderStatus.bind(null, r.id, "pending")} variant="ghost">Undo</ActionButton>}
              {missed && <ActionButton action={setReminderStatus.bind(null, r.id, "skipped")} variant="ghost">Skip</ActionButton>}
            </div>
            {r.status === "pending" && !missed && (
              <>
                <details className="text-sm">
                  <summary className="inline-flex min-h-11 cursor-pointer items-center font-semibold text-brand-strong">Show caption</summary>
                  <pre className="mt-1 rounded-xl bg-surface p-3 font-sans whitespace-pre-wrap">{r.caption}</pre>
                </details>
                <div className="flex flex-wrap items-center gap-1.5">
                  <CopyButton text={r.caption} />
                  <ActionButton action={setReminderStatus.bind(null, r.id, "posted")}>Mark posted</ActionButton>
                  <ActionButton action={setReminderStatus.bind(null, r.id, "skipped")} variant="ghost">Skip</ActionButton>
                </div>
              </>
            )}
          </div>
        );
      })}
    </div>
  );
}
