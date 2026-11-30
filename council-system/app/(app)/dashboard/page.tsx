import Link from "next/link";
import { isStaff, requireOrg } from "@/lib/auth";
import { formatDate, formatPeso, toCents } from "@/lib/format";
import { NO_SEMESTER, todayManila } from "@/lib/form";
import { createClient } from "@/lib/supabase/server";
import { CategoryBars } from "@/components/dashboard/category-bars";
import { ReminderList, type Reminder } from "@/components/reminders/reminder-list";

export const instant = false;

type Summary = {
  income: number;
  expenses: number;
  income_by_category: Record<string, number>;
  unpaid_by_type: Record<string, number>;
};

function Stat({ label, cents, note }: { label: string; cents: number; note?: string }) {
  return (
    <div className="rounded-lg border p-4">
      <p className="text-sm text-muted-foreground">{label}</p>
      <p className="text-2xl font-semibold tabular-nums">{formatPeso(cents)}</p>
      {note && <p className="text-xs text-muted-foreground">{note}</p>}
    </div>
  );
}

export default async function DashboardPage() {
  const { org, fullName, role, memberId, semester } = await requireOrg();
  const staff = isStaff(role);
  const supabase = await createClient();
  const today = todayManila();

  const [
    { data: sem },
    { data: all },
    { data: mine },
    { count: eventCount },
    { data: upcoming },
    { data: recentPay },
    { data: recentExp },
    { data: dueReminders },
    { data: news },
  ] = await Promise.all([
      supabase.rpc("finance_summary", { p_semester: semester?.id ?? null }),
      supabase.rpc("finance_summary"),
      memberId
        ? supabase.from("obligation_balances").select("id, type, description, remaining").eq("member_id", memberId).gt("remaining", 0)
        : Promise.resolve({ data: null }),
      supabase.from("events").select("id", { count: "exact", head: true }).eq("semester_id", semester?.id ?? NO_SEMESTER),
      supabase.from("events").select("id, name, date, venue").gte("date", today).order("date").limit(5),
      staff
        ? supabase.from("payments").select("id, amount, paid_at, type, description").order("paid_at", { ascending: false }).limit(6)
        : Promise.resolve({ data: null }),
      staff
        ? supabase.from("expenses").select("id, amount, date, description").order("date", { ascending: false }).limit(6)
        : Promise.resolve({ data: null }),
      // Due today or overdue: what the PRO should post now.
      staff
        ? supabase
            .from("reminders")
            .select("id, platform, caption, due_date, status, posted_at, event:events(name)")
            .eq("status", "pending")
            .lte("due_date", today)
            .order("due_date")
        : Promise.resolve({ data: null }),
      supabase.from("announcements").select("id, title, body, created_at").eq("status", "published").order("created_at", { ascending: false }).limit(3),
    ]);

  const s = (sem ?? { income: 0, expenses: 0, income_by_category: {}, unpaid_by_type: {} }) as Summary;
  const a = (all ?? { income: 0, expenses: 0, income_by_category: {}, unpaid_by_type: {} }) as Summary;
  const myBalance = (mine ?? []).reduce((sum, o) => sum + toCents(o.remaining), 0);
  const recent = [
    ...(recentPay ?? []).map((p) => ({ id: p.id, date: p.paid_at, label: p.type === "contribution" ? `Contribution${p.description ? `: ${p.description}` : ""}` : "Payment received", cents: toCents(p.amount) })),
    ...(recentExp ?? []).map((e) => ({ id: e.id, date: e.date, label: e.description, cents: -toCents(e.amount) })),
  ]
    .sort((x, y) => y.date.localeCompare(x.date))
    .slice(0, 8);

  return (
    <div className="grid max-w-5xl gap-6">
      <div>
        <h1 className="text-2xl font-semibold">Welcome, {fullName.split(" ")[0]}</h1>
        <p className="text-sm text-muted-foreground">{org.name} · {semester?.name ?? "No active semester"}</p>
      </div>

      {memberId && (
        <section className={`rounded-lg border p-4 ${myBalance > 0 ? "border-destructive/40" : ""}`}>
          <p className="text-sm text-muted-foreground">Your balance</p>
          <p className="text-3xl font-semibold tabular-nums">{myBalance > 0 ? `You owe ${formatPeso(myBalance)}` : "All paid"}</p>
          {(mine ?? []).length > 0 && (
            <ul className="mt-2 text-sm text-muted-foreground">
              {(mine ?? []).map((o) => (
                <li key={o.id}>
                  <span className="capitalize">{o.type}</span>
                  {o.description && ` · ${o.description}`}: {formatPeso(toCents(o.remaining))}
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      {staff && !!dueReminders?.length && (
        <section className="grid gap-2">
          <div className="flex items-baseline justify-between">
            <h2 className="font-semibold">Post today ({dueReminders.length})</h2>
            <Link href="/reminders" className="text-sm hover:underline">All reminders →</Link>
          </div>
          <ReminderList reminders={dueReminders as unknown as Reminder[]} today={today} />
        </section>
      )}

      {!!news?.length && (
        <section className="grid gap-2">
          <div className="flex items-baseline justify-between">
            <h2 className="font-semibold">Announcements</h2>
            <Link href="/announcements" className="text-sm hover:underline">All →</Link>
          </div>
          <ul className="divide-y rounded-lg border text-sm">
            {news.map((n) => (
              <li key={n.id} className="px-4 py-2.5">
                <p className="font-medium">{n.title}</p>
                {n.body && <p className="line-clamp-2 text-muted-foreground">{n.body}</p>}
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Income" cents={toCents(s.income)} note="This semester" />
        <Stat label="Expenses" cents={toCents(s.expenses)} note="This semester" />
        <Stat label="Cash on hand" cents={toCents(a.income) - toCents(a.expenses)} note="All time" />
        <Stat label="Unpaid fines" cents={toCents(a.unpaid_by_type.fine ?? 0)} note={`${formatPeso(Object.values(a.unpaid_by_type).reduce((t, v) => t + toCents(v), 0))} unpaid in total`} />
      </section>

      <div className="grid gap-4 lg:grid-cols-2">
        <CategoryBars
          title="Money in by category, this semester"
          data={[
            { label: "Semester dues", cents: toCents(s.income_by_category.due ?? 0) },
            { label: "Fines", cents: toCents(s.income_by_category.fine ?? 0) },
            { label: "Collectibles", cents: toCents(s.income_by_category.collectible ?? 0) },
            { label: "Contributions", cents: toCents(s.income_by_category.contribution ?? 0) },
          ]}
        />
        <section className="grid content-start gap-2 rounded-lg border p-4">
          <h2 className="text-sm font-medium">Upcoming events · {eventCount ?? 0} this semester</h2>
          <ul className="text-sm">
            {(upcoming ?? []).map((e) => (
              <li key={e.id} className="flex justify-between gap-2 py-1">
                <span>{e.name}{e.venue && <span className="text-muted-foreground"> · {e.venue}</span>}</span>
                <span className="shrink-0 text-muted-foreground">{formatDate(e.date)}</span>
              </li>
            ))}
            {!upcoming?.length && <li className="text-muted-foreground">No upcoming events.</li>}
          </ul>
        </section>
      </div>

      {staff && (
        <section className="grid gap-2">
          <div className="flex items-baseline justify-between">
            <h2 className="font-semibold">Recent transactions</h2>
            <Link href="/finance" className="text-sm hover:underline">Finance →</Link>
          </div>
          <ul className="divide-y rounded-lg border text-sm">
            {recent.map((t) => (
              <li key={t.id} className="flex justify-between gap-3 px-3 py-2">
                <span className="min-w-0 truncate">
                  {t.label}
                  <span className="block text-xs text-muted-foreground">{formatDate(t.date)}</span>
                </span>
                <span className={`shrink-0 tabular-nums ${t.cents < 0 ? "text-destructive" : ""}`}>
                  {t.cents < 0 ? `−${formatPeso(-t.cents)}` : `+${formatPeso(t.cents)}`}
                </span>
              </li>
            ))}
            {recent.length === 0 && <li className="px-3 py-6 text-center text-muted-foreground">No transactions yet.</li>}
          </ul>
        </section>
      )}
    </div>
  );
}
