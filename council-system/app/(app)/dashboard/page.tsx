import Link from "next/link";
import { ArrowDownLeft, ArrowUpRight, CalendarDays, HandCoins, Megaphone, Plus, ScrollText } from "lucide-react";
import { canView, isStaff, requireOrg } from "@/lib/auth";
import { formatDate, formatPeso, toCents, TYPE_LABEL } from "@/lib/format";
import { NO_SEMESTER, todayManila } from "@/lib/form";
import { clockLabel } from "@/lib/attendance";
import { createClient } from "@/lib/supabase/server";
import { resolutionNo } from "@/lib/resolutions";
import { CopyButton } from "@/components/ui/copy-button";
import { Chip, DateTile, Hero, IconTile, Initials, List, QuickActions, Row, Section, Stat } from "@/components/dashboard/parts";

export const instant = false;

type Summary = { income: number; expenses: number; income_by_category: Record<string, number>; unpaid_by_type: Record<string, number> };
const EMPTY: Summary = { income: 0, expenses: 0, income_by_category: {}, unpaid_by_type: {} };

// Request-time values (the page is dynamic, after the session check).
const weekAgoISO = () => new Date(Date.now() - 7 * 864e5).toISOString();
const greeting = () => {
  const h = Number(new Intl.DateTimeFormat("en-PH", { hour: "numeric", hourCycle: "h23", timeZone: "Asia/Manila" }).format(new Date()));
  return h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening";
};
// "CLAUDE share" → "Claude": names are often typed in caps.
const firstName = (full: string) => {
  const w = full.trim().split(/\s+/)[0] ?? "";
  return w ? w[0]!.toUpperCase() + w.slice(1).toLowerCase() : "there";
};

export default async function DashboardPage() {
  const { fullName, role, memberId, semester, user } = await requireOrg();
  const staff = canView(role); // officer view; advisers too, read-only
  const supabase = await createClient();
  const today = todayManila();
  const weekAgo = weekAgoISO();
  const none = Promise.resolve({ data: null, count: null });

  const [
    { data: sem }, { data: all }, { data: mine }, { count: eventCount }, { data: upcoming },
    { data: recentPay }, { data: recentExp }, { data: dueReminders }, { data: news }, { data: week }, { data: owing }, { data: people },
    { data: auditor }, { count: toCertify }, { data: spent },
  ] = await Promise.all([
    supabase.rpc("finance_summary", { p_semester: semester?.id ?? null }),
    supabase.rpc("finance_summary"),
    memberId ? supabase.from("obligation_balances").select("id, type, description, remaining, due_date, event_id").eq("member_id", memberId).gt("remaining", 0) : none,
    supabase.from("events").select("id", { count: "exact", head: true }).eq("semester_id", semester?.id ?? NO_SEMESTER),
    supabase.from("events").select("id, name, date, venue, require_time_out, late_after, late_fine").gte("date", today).order("date").limit(3),
    staff ? supabase.from("payments").select("id, amount, paid_at, type, description, member_id").order("paid_at", { ascending: false }).limit(5) : none,
    staff ? supabase.from("expenses").select("id, amount, date, description").order("date", { ascending: false }).limit(5) : none,
    staff ? supabase.from("reminders").select("id, platform, caption, due_date, event:events(name)").eq("status", "pending").lte("due_date", today).order("due_date").limit(3) : none,
    supabase.from("announcements").select("id, title, body").eq("status", "published").order("created_at", { ascending: false }).limit(3),
    staff ? supabase.from("payments").select("amount").gte("paid_at", weekAgo) : none,
    staff ? supabase.from("obligation_balances").select("id, member_id, type, description, remaining").gt("remaining", 0).order("remaining", { ascending: false }).limit(4) : none,
    staff ? supabase.from("members").select("id, full_name") : none,
    staff ? supabase.rpc("is_auditor") : none,
    staff
      ? supabase.from("expenses").select("id", { count: "exact", head: true }).eq("semester_id", semester?.id ?? NO_SEMESTER)
          .is("certified_at", null).or(`recorded_by.is.null,recorded_by.neq.${user.id}`)
      : none,
    // Students see where council money went (expenses are readable org-wide; totals come from finance_summary).
    staff ? none : supabase.from("expenses").select("id, amount, date, description, certified_at, resolution:resolutions(number, series_year)")
      .eq("semester_id", semester?.id ?? NO_SEMESTER).order("date", { ascending: false }),
  ]);

  const s = (sem ?? EMPTY) as Summary;
  const a = (all ?? EMPTY) as Summary;
  const name = new Map((people ?? []).map((p) => [p.id as string, p.full_name as string]));
  const owe = (mine ?? []).reduce((t, o) => t + toCents(o.remaining), 0);
  const unpaid = Object.values(a.unpaid_by_type).reduce((t, v) => t + toCents(v), 0);
  const weekIn = (week ?? []).reduce((t, p) => t + toCents(p.amount), 0);

  const header = (
    <div>
      <p className="text-sm text-muted-foreground">{greeting()}</p>
      <h1 className="text-2xl leading-tight font-extrabold tracking-tight">{firstName(fullName)}</h1>
      <p className="text-sm text-muted-foreground">{semester?.name ?? "No active semester"}</p>
    </div>
  );

  const events = (
    <Section title="Coming up">
      <List empty="No upcoming events.">
        {(upcoming ?? []).map((e) => (
          <Row
            key={e.id}
            icon={<DateTile date={e.date} />}
            title={e.name}
            sub={[e.venue, e.late_after && toCents(e.late_fine) > 0 && `${formatPeso(toCents(e.late_fine))} if late`, e.require_time_out && "Time Out required"].filter(Boolean).join(" · ") || formatDate(e.date)}
            end={e.late_after && <Chip tone="brand">By {clockLabel(e.late_after)}</Chip>}
          />
        ))}
      </List>
    </Section>
  );

  const announcements = (
    <Section title="Announcements" href="/announcements">
      <List empty="No announcements yet.">
        {(news ?? []).map((n) => (
          <Link key={n.id} href={staff ? `/announcements/${n.id}` : `/announcements#${n.id}`} className="block hover:bg-surface">
            <Row icon={<IconTile icon={Megaphone} />} title={n.title} sub={n.body} />
          </Link>
        ))}
      </List>
    </Section>
  );

  // ── Student (member) home: what they owe comes first ──
  if (!staff) {
    const spentRow = (e: NonNullable<typeof spent>[number]) => {
      const r = e.resolution as unknown as { number: number; series_year: number } | null;
      return (
        <Row
          key={e.id}
          icon={<IconTile icon={ArrowUpRight} tone="owed" />}
          title={e.description}
          sub={[formatDate(e.date), r && resolutionNo(r.number, r.series_year).replace("Resolution ", "Res. "), e.certified_at && "Checked by Auditor"].filter(Boolean).join(" · ")}
          end={<span className="font-bold whitespace-nowrap tabular-nums">{formatPeso(toCents(e.amount))}</span>}
        />
      );
    };
    const funds = (
      <Section title="Council funds">
        <div className="grid grid-cols-2 gap-3">
          <div className="col-span-2"><Stat label="Cash on hand" cents={toCents(a.income) - toCents(a.expenses)} /></div>
          <Stat label="Collected · this sem" cents={toCents(s.income)} />
          <Stat label="Spent · this sem" cents={toCents(s.expenses)} />
        </div>
        <List empty="Nothing spent yet this semester.">{(spent ?? []).slice(0, 5).map(spentRow)}</List>
        {(spent?.length ?? 0) > 5 && (
          <details className="grid gap-2">
            <summary className="inline-flex min-h-11 cursor-pointer list-none items-center px-0.5 text-sm font-semibold text-brand-strong [&::-webkit-details-marker]:hidden">
              Show all {spent!.length} expenses
            </summary>
            <List>{spent!.slice(5).map(spentRow)}</List>
          </details>
        )}
      </Section>
    );
    return (
      <div className="mx-auto grid max-w-3xl gap-5">
        {header}
        {memberId ? (
          owe > 0 ? (
            <Hero tone="owed" label="You owe" cents={owe} note="Pay the Treasurer at the council office" />
          ) : (
            <Hero tone="paid" label="Your balance" cents={0} note="All paid. Thank you!" />
          )
        ) : (
          <p className="rounded-2xl border bg-brand-soft p-4 text-sm">
            We can&apos;t show your balance yet. Ask an officer to link {user.email ? <b className="break-all">{user.email}</b> : "your email"} to your name in the member list.
          </p>
        )}
        {!!mine?.length && (
          <List>
            {mine.map((o) => {
              const i = o.event_id ? (o.description ?? "").indexOf(": ") : -1;
              return (
                <Row
                  key={o.id}
                  icon={<IconTile icon={HandCoins} tone="owed" />}
                  title={i > 0 ? o.description.slice(i + 2) : TYPE_LABEL[o.type] ?? o.type}
                  // Due date first, so a narrow screen truncates the description, not the date.
                  sub={[o.due_date && `Due ${formatDate(o.due_date)}`, i > 0 ? `Fine · ${o.description.slice(0, i)}` : o.description].filter(Boolean).join(" · ")}
                  end={<Chip tone="owed">{formatPeso(toCents(o.remaining))}</Chip>}
                />
              );
            })}
          </List>
        )}
        <div className="grid gap-5 md:grid-cols-2">
          {announcements}
          {events}
        </div>
        {funds}
      </div>
    );
  }

  // ── Officer / admin home ──
  const recent = [
    ...(recentPay ?? []).map((p) => ({
      id: p.id, date: p.paid_at as string, cents: toCents(p.amount), href: p.member_id ? `/members/${p.member_id}` : "/finance",
      title: p.type === "contribution" ? "Contribution" : "Payment received",
      sub: [p.member_id ? name.get(p.member_id) : p.description, formatDate(p.paid_at)].filter(Boolean).join(" · "),
    })),
    ...(recentExp ?? []).map((e) => ({ id: e.id, date: e.date as string, cents: -toCents(e.amount), title: e.description as string, sub: `Expense · ${formatDate(e.date)}`, href: "/expenses" })),
  ].sort((x, y) => y.date.localeCompare(x.date)).slice(0, 5);

  return (
    <div className="mx-auto grid max-w-6xl gap-5">
      {header}
      <div className="grid gap-3 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] lg:items-stretch">
        <Hero label="Cash on hand" cents={toCents(a.income) - toCents(a.expenses)} note={<><ArrowDownLeft className="size-4" aria-hidden />{formatPeso(weekIn)} in the last 7 days</>} />
        <div className="grid grid-cols-2 gap-3">
          <Stat label="Income · this sem" cents={toCents(s.income)} href="/finance" />
          <Stat label="Expenses · this sem" cents={toCents(s.expenses)} href="/expenses" />
          <Stat label="Unpaid" cents={unpaid} tone="owed" href="/finance#unpaid" />
          <Stat label="Events · this sem" value={String(eventCount ?? 0)} href="/events" />
        </div>
      </div>

      {isStaff(role) && <QuickActions
        items={[
          { href: "/finance#unpaid", label: "Record payment", icon: HandCoins },
          { href: "/finance?charge=1", label: "Charge", icon: Plus },
          { href: "/events", label: "New event", icon: CalendarDays },
          { href: "/announcements", label: "Announce", icon: Megaphone },
        ]}
      />}

      <div className="grid gap-5 lg:grid-cols-2">
        <div className="grid content-start gap-5">
          {!!auditor && !!toCertify && (
            <Section title="To certify" href="/expenses" linkLabel="Expenses">
              <List>
                <Link href="/expenses" className="block hover:bg-surface">
                  <Row
                    icon={<IconTile icon={ArrowUpRight} tone="owed" />}
                    title={`${toCertify} expense${toCertify === 1 ? "" : "s"} waiting for your check`}
                    sub="As Auditor, certify each one is correct"
                  />
                </Link>
              </List>
            </Section>
          )}
          {!!dueReminders?.length && (
            <Section title="Post today" href="/reminders" linkLabel="Reminders">
              <List>
                {dueReminders.map((r) => (
                  <Row
                    key={r.id}
                    icon={<IconTile icon={Megaphone} />}
                    title={(r.event as unknown as { name: string } | null)?.name ?? "Reminder"}
                    sub={`${r.platform}${r.due_date < today ? " · overdue" : ""}`}
                    end={<CopyButton text={r.caption} />}
                  />
                ))}
              </List>
            </Section>
          )}
          <Section title="Recent" href="/finance">
            <List empty="No transactions yet.">
              {recent.map((t) => (
                <Link key={t.id} href={t.href} className="block hover:bg-surface">
                  <Row
                    icon={<IconTile icon={t.cents < 0 ? ArrowUpRight : ArrowDownLeft} tone={t.cents < 0 ? "owed" : "paid"} />}
                    title={t.title}
                    sub={t.sub}
                    end={
                      <span className={`font-bold whitespace-nowrap tabular-nums ${t.cents < 0 ? "" : "text-paid"}`}>
                        {t.cents < 0 ? `−${formatPeso(-t.cents)}` : `+${formatPeso(t.cents)}`}
                      </span>
                    }
                  />
                </Link>
              ))}
            </List>
          </Section>
        </div>
        <div className="grid content-start gap-5">
          <Section title="Needs attention" href="/finance" linkLabel="Finance">
            <List empty="Everyone is paid up. Nice work.">
              {(owing ?? []).map((o) => (
                <Link key={o.id} href={`/members/${o.member_id}`} className="block hover:bg-surface">
                  <Row
                    icon={<Initials name={name.get(o.member_id) ?? "?"} />}
                    title={name.get(o.member_id) ?? "Member"}
                    sub={[TYPE_LABEL[o.type], o.description].filter(Boolean).join(" · ")}
                    end={<Chip tone="owed">{formatPeso(toCents(o.remaining))}</Chip>}
                  />
                </Link>
              ))}
            </List>
          </Section>
          {events}
          {memberId && owe > 0 && (
            <Section title="Your own balance">
              <List>
                <Row icon={<IconTile icon={ScrollText} tone="owed" />} title="You owe" end={<Chip tone="owed">{formatPeso(owe)}</Chip>} />
              </List>
            </Section>
          )}
        </div>
      </div>
    </div>
  );
}
