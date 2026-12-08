import { setReminderStatus } from "@/app/(app)/announcements/actions";
import { formatDate } from "@/lib/format";
import { IconTile } from "@/components/dashboard/parts";
import { Check, Send, SkipForward } from "lucide-react";
import { CopyButton } from "@/components/ui/copy-button";

export type Reminder = {
  id: string;
  platform: string;
  caption: string;
  due_date: string;
  status: "pending" | "posted" | "skipped";
  posted_at: string | null;
  event: { name: string } | null;
};

// Copy the caption, post it yourself, then mark it. The system never posts to Facebook.
export function ReminderList({ reminders, today, showEvent = true }: { reminders: Reminder[]; today: string; showEvent?: boolean }) {
  if (!reminders.length) return <p className="rounded-2xl border bg-card px-4 py-5 text-center text-sm text-muted-foreground">No reminders.</p>;
  const ghost = "min-h-11 rounded-lg px-3 text-sm font-semibold text-muted-foreground hover:bg-muted";
  return (
    <div className="divide-y overflow-hidden rounded-2xl border bg-card">
      {reminders.map((r) => {
        const overdue = r.status === "pending" && r.due_date < today;
        return (
          <div key={r.id} className="grid gap-2 px-4 py-3">
            <div className="flex items-center gap-3">
              <IconTile
                icon={r.status === "posted" ? Check : r.status === "skipped" ? SkipForward : Send}
                tone={overdue ? "owed" : r.status === "posted" ? "paid" : "brand"}
              />
              <div className="min-w-0 flex-1">
                <p className="truncate text-[15px] font-semibold">
                  {r.platform}
                  {showEvent && r.event && <span className="font-normal text-muted-foreground"> · {r.event.name}</span>}
                </p>
                <p className={`text-sm ${overdue ? "font-semibold text-owed" : "text-muted-foreground"}`}>
                  {r.status === "pending"
                    ? `${r.due_date === today ? "Today" : formatDate(r.due_date)}${overdue ? " · overdue" : ""}`
                    : r.status === "posted"
                      ? `Posted${r.posted_at ? ` ${formatDate(r.posted_at)}` : ""}`
                      : "Skipped"}
                </p>
              </div>
              {r.status !== "pending" && (
                <form action={setReminderStatus.bind(null, r.id, "pending")}>
                  <button type="submit" className={ghost}>Undo</button>
                </form>
              )}
            </div>
            {r.status === "pending" && (
              <>
                <details className="text-sm">
                  <summary className="cursor-pointer font-semibold text-brand-strong">Show caption</summary>
                  <pre className="mt-2 rounded-xl bg-surface p-3 font-sans whitespace-pre-wrap">{r.caption}</pre>
                </details>
                <div className="flex flex-wrap items-center gap-1.5">
                  <CopyButton text={r.caption} />
                  <form action={setReminderStatus.bind(null, r.id, "posted")}>
                    <button type="submit" className="min-h-11 rounded-lg bg-primary px-3 text-sm font-bold text-primary-foreground">Mark posted</button>
                  </form>
                  <form action={setReminderStatus.bind(null, r.id, "skipped")}>
                    <button type="submit" className={ghost}>Skip</button>
                  </form>
                </div>
              </>
            )}
          </div>
        );
      })}
    </div>
  );
}
