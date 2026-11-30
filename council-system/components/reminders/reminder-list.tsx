import { setReminderStatus } from "@/app/(app)/announcements/actions";
import { formatDate } from "@/lib/format";
import { Button } from "@/components/ui/button";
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
  if (!reminders.length) return <p className="rounded-lg border px-4 py-6 text-center text-sm text-muted-foreground">No reminders.</p>;
  return (
    <ul className="divide-y rounded-lg border">
      {reminders.map((r) => {
        const overdue = r.status === "pending" && r.due_date < today;
        return (
          <li key={r.id} className="grid gap-2 px-4 py-3">
            <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
              <p>
                <span className={overdue ? "font-semibold text-destructive" : "font-medium"}>
                  {r.due_date === today ? "Today" : formatDate(r.due_date)}
                  {overdue && " (overdue)"}
                </span>
                <span className="text-muted-foreground">
                  {" · "}{r.platform}
                  {showEvent && r.event && ` · ${r.event.name}`}
                </span>
              </p>
              <div className="flex items-center gap-1.5">
                {r.status === "pending" ? (
                  <>
                    <CopyButton text={r.caption} />
                    <form action={setReminderStatus.bind(null, r.id, "posted")}>
                      <Button type="submit" size="sm">Mark posted</Button>
                    </form>
                    <form action={setReminderStatus.bind(null, r.id, "skipped")}>
                      <Button type="submit" size="sm" variant="ghost">Skip</Button>
                    </form>
                  </>
                ) : (
                  <>
                    <span className="text-xs text-muted-foreground">
                      {r.status === "posted" ? `Posted${r.posted_at ? ` ${formatDate(r.posted_at)}` : ""}` : "Skipped"}
                    </span>
                    <form action={setReminderStatus.bind(null, r.id, "pending")}>
                      <Button type="submit" size="xs" variant="ghost">Undo</Button>
                    </form>
                  </>
                )}
              </div>
            </div>
            {r.status === "pending" && (
              <details className="text-sm">
                <summary className="cursor-pointer text-muted-foreground">Caption</summary>
                <pre className="mt-1 whitespace-pre-wrap rounded bg-muted p-2 font-sans">{r.caption}</pre>
              </details>
            )}
          </li>
        );
      })}
    </ul>
  );
}
