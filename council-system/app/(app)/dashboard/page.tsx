import Link from "next/link";
import { ArrowUpRight, ChevronRight, QrCode } from "lucide-react";
import { canView, isStaff, logoUrl, requireOrg } from "@/lib/auth";
import { formatDate, formatPeso, toCents, TYPE_LABEL } from "@/lib/format";
import { NO_SEMESTER, todayManila } from "@/lib/form";
import { clockLabel, finesDue } from "@/lib/attendance";
import { createClient } from "@/lib/supabase/server";
import { resolutionNo } from "@/lib/resolutions";
import { generateFines } from "@/app/(app)/events/actions";
import { ActionButton } from "@/components/ui/action-button";
import { CountUp } from "@/components/ui/count-up";
import { LinkButton, PageHeader } from "@/components/ui/page";
import { ReceiptLink } from "@/components/finance/receipt-actions";
import { Chip, DateTile, Hero, IconTile, Initials, List, Row, Seal, Section, Stat } from "@/components/dashboard/parts";

export const instant = false;

type Summary = { income: number; expenses: number; income_by_category: Record<string, number>; unpaid_by_type: Record<string, number> };
const EMPTY: Summary = { income: 0, expenses: 0, income_by_category: {}, unpaid_by_type: {} };
type Att = { event_id: string; member_id: string; time_in: string | null; time_out: string | null; source: string | null };

const WEEK = 7 * 864e5;
const ROMAN = ["I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X"];
// Request-time values (the page is dynamic, after the session check).
const nowMs = () => Date.now();
const dateLabel = () => new Intl.DateTimeFormat("en-PH", { weekday: "long", month: "short", day: "numeric", timeZone: "Asia/Manila" }).format(new Date());
const greeting = () => {
  const h = Number(new Intl.DateTimeFormat("en-PH", { hour: "numeric", hourCycle: "h23", timeZone: "Asia/Manila" }).format(new Date()));
  return h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening";
};
// "CLAUDE share" → "Claude": names are often typed in caps.
const firstName = (full: string) => {
  const w = full.trim().split(/\s+/)[0] ?? "";
  return w ? w[0]!.toUpperCase() + w.slice(1).toLowerCase() : "there";
};
const card = "rounded-card bg-card shadow-card";

export default async function DashboardPage() {
  const { fullName, role, memberId, semester, user, org } = await requireOrg();
  const schoolLogo = logoUrl(org.primary_logo_path);
  const staff = canView(role); // officer view; advisers too, read-only
  const canAct = isStaff(role);
  const supabase = await createClient();
  const today = todayManila();
  const now = nowMs();
  const sem = semester?.id ?? NO_SEMESTER;
  const none = Promise.resolve({ data: null, count: null });

  const [
    { data: semSum }, { data: all }, { data: mine }, { data: semEvents }, { data: upcoming }, { data: news },
    { data: paidRecent }, { data: lastOr }, { data: reminders }, { data: owing }, { data: people },
    { data: auditor }, { count: toCertify }, { data: spent }, { data: needFines }, { data: terms }, { data: myLast },
  ] = await Promise.all([
    supabase.rpc("finance_summary", { p_semester: semester?.id ?? null }),
    supabase.rpc("finance_summary"),
    memberId ? supabase.from("obligation_balances").select("id, type, description, remaining, due_date, event_id").eq("member_id", memberId).gt("remaining", 0) : none,
    supabase.from("events").select("date").eq("semester_id", sem),
    staff ? none : supabase.from("events").select("id, name, date, venue, require_time_out, late_after, late_fine").gte("date", today).order("date").limit(3),
    staff ? none : supabase.from("announcements").select("id, title, body, created_at").eq("status", "published").order("created_at", { ascending: false }).limit(1),
    // 14 weeks of money in, for the bars on the cash card.
    staff ? supabase.from("payments").select("amount, paid_at").gte("paid_at", new Date(now - 14 * WEEK).toISOString()) : none,
    staff ? supabase.from("payments").select("receipt_no, paid_at, member_id").not("receipt_no", "is", null).order("paid_at", { ascending: false }).limit(1) : none,
    canAct ? supabase.from("reminders").select("platform, due_date, event:events!inner(name, date)").eq("status", "pending").lte("due_date", today).gte("event.date", today).order("due_date") : none,
    staff ? supabase.from("obligation_balances").select("member_id, type, description, remaining").gt("remaining", 0) : none,
    staff ? supabase.from("members").select("id, full_name, active") : none,
    staff ? supabase.rpc("is_auditor") : none,
    staff
      ? supabase.from("expenses").select("id", { count: "exact", head: true }).eq("semester_id", sem)
          .is("certified_at", null).or(`recorded_by.is.null,recorded_by.neq.${user.id}`)
      : none,
    // Students see where council money went (expenses are readable org-wide; totals come from finance_summary).
    staff ? none : supabase.from("expenses").select("id, amount, date, description, certified_at, resolution:resolutions(number, series_year)")
      .eq("semester_id", sem).order("date", { ascending: false }),
    // Past events this semester that still need fines: the main to-do after an event.
    staff
      ? supabase.from("events").select("id, name, date, officer_fine, member_fine, late_fine, require_time_out, half_fine_no_time_out, late_after")
          .eq("semester_id", sem).eq("fines_generated", false).lt("date", today).order("date").limit(5)
      : none,
    staff && semester ? supabase.from("officer_terms").select("member_id, position").eq("semester_id", semester.id) : none,
    !staff && memberId ? supabase.from("payments").select("amount, paid_at, receipt_no, receipt_code").eq("member_id", memberId).eq("type", "payment").order("paid_at", { ascending: false }).limit(1) : none,
  ]);

  const s = (semSum ?? EMPTY) as Summary;
  const a = (all ?? EMPTY) as Summary;
  const owe = (mine ?? []).reduce((t, o) => t + toCents(o.remaining), 0);
  const cash = toCents(a.income) - toCents(a.expenses);
  const header = (title: string, actions?: React.ReactNode) => <PageHeader eyebrow={dateLabel()} title={title} actions={actions} />;

  // ── Student (member) home: what they owe comes first ──
  if (!staff) {
    const last = myLast?.[0];
    const latest = news?.[0];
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
    return (
      <div className="mx-auto grid max-w-[1120px] gap-5">
        {header(`Hi, ${firstName(fullName)}`)}
        <div className="grid items-start gap-4 lg:grid-cols-2">
          {memberId ? (
            <section className={`overflow-hidden rounded-hero bg-card shadow-card`}>
              <div className={`relative isolate overflow-hidden p-[22px] ${owe > 0 ? "bg-owed-soft text-owed" : "bg-paid-soft text-paid"}`}>
                <Seal src={schoolLogo} />
                <p className="text-[15px] font-bold">{owe > 0 ? "You owe" : "You are paid up"}</p>
                <p className="text-[clamp(2.1rem,11vw,2.625rem)] leading-[1.05] font-extrabold tracking-[-0.03em] whitespace-nowrap tabular-nums md:text-[46px]">
                  <CountUp cents={owe} />
                </p>
                <p className="mt-1.5 text-sm">{owe > 0 ? "Pay the Treasurer at the council office." : "Thank you!"}</p>
              </div>
              {(mine ?? []).map((o) => {
                const i = o.event_id ? (o.description ?? "").indexOf(": ") : -1;
                return (
                  <div key={o.id} className="flex items-center gap-3 border-t px-[22px] py-3">
                    <div className="min-w-0 flex-1">
                      <p className="text-[15px] font-semibold">{i > 0 ? o.description.slice(i + 2) : TYPE_LABEL[o.type] ?? o.type}</p>
                      <p className="text-[13px] text-muted-foreground">
                        {[o.due_date && `Due ${formatDate(o.due_date)}`, i > 0 ? `Fine · ${o.description.slice(0, i)}` : o.description].filter(Boolean).join(" · ")}
                      </p>
                    </div>
                    <span className="text-[15px] font-bold whitespace-nowrap tabular-nums">{formatPeso(toCents(o.remaining))}</span>
                  </div>
                );
              })}
              {owe === 0 && last && (
                <div className="flex items-center gap-2.5 border-t px-[22px] py-3.5">
                  <Chip tone="paid">Paid</Chip>
                  <span className="min-w-0 flex-1 text-sm font-semibold">
                    {last.receipt_no ? <span className="font-mono">OR {last.receipt_no}</span> : "Last payment"} · {formatPeso(toCents(last.amount))} · {formatDate(last.paid_at)}
                  </span>
                  <ReceiptLink code={last.receipt_code} />
                </div>
              )}
            </section>
          ) : (
            <p className={`${card} p-5 text-sm`}>
              We can&apos;t show your balance yet. Ask an officer to link {user.email ? <b className="break-all">{user.email}</b> : "your email"} to your name in the member list.
            </p>
          )}
          <div className="grid gap-4">
            {memberId && (
              <Link href="/card" className="relative isolate flex items-center gap-4 overflow-hidden rounded-hero bg-(image:--hero) p-5 text-primary-foreground shadow-hero">
                <span className="grid size-14 flex-none place-items-center rounded-2xl bg-white text-neutral-900">
                  <QrCode className="size-8" aria-hidden />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[15px] font-bold">My member card</span>
                  <span className="block text-[13px] opacity-80">Show it at the door to be scanned in.</span>
                </span>
                <ChevronRight className="size-5 flex-none opacity-80" aria-hidden />
              </Link>
            )}
            <Section title="Coming up">
              <List empty="No upcoming events.">
                {(upcoming ?? []).map((e) => (
                  <Row
                    key={e.id}
                    icon={<DateTile date={e.date} />}
                    title={e.name}
                    sub={[e.venue, e.late_after && toCents(e.late_fine) > 0 && `${formatPeso(toCents(e.late_fine))} if late`, e.require_time_out && "Time Out required"].filter(Boolean).join(" · ") || undefined}
                    end={e.late_after && <Chip tone="brand">By {clockLabel(e.late_after)}</Chip>}
                  />
                ))}
              </List>
            </Section>
            {latest && (
              <Link href={`/announcements#${latest.id}`} className={`${card} block px-5 py-4 hover:ring-2 hover:ring-brand-soft`}>
                <p className="text-[13px] text-muted-foreground">Announcement · {formatDate(latest.created_at)}</p>
                <p className="mt-0.5 text-base font-bold">{latest.title}</p>
                <p className="mt-1 line-clamp-3 text-sm whitespace-pre-line text-ink-2">{latest.body}</p>
              </Link>
            )}
          </div>
        </div>
        <Section title="Council funds">
          <div className="grid grid-cols-2 gap-3">
            <div className="col-span-2"><Stat label="Cash on hand" cents={cash} /></div>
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
      </div>
    );
  }

  // ── Officer / admin / adviser home ──
  const name = new Map((people ?? []).map((p) => [p.id as string, p.full_name as string]));
  const unpaid = Object.values(a.unpaid_by_type).reduce((t, v) => t + toCents(v), 0);

  // Money in per week, oldest first; the last bar is the past 7 days.
  const weeks = Array<number>(14).fill(0);
  for (const p of paidRecent ?? []) {
    const i = 13 - Math.floor((now - Date.parse(p.paid_at)) / WEEK);
    if (i >= 0) weeks[i] += toCents(p.amount);
  }
  const peak = Math.max(...weeks, 1);

  // Unpaid grouped by person, biggest first: one row per member, not per charge.
  const byMember = new Map<string, { cents: number; items: { type: string; description: string | null }[] }>();
  for (const o of owing ?? []) {
    const cur = byMember.get(o.member_id) ?? { cents: 0, items: [] };
    cur.cents += toCents(o.remaining);
    cur.items.push(o);
    byMember.set(o.member_id, cur);
  }
  const topOwing = [...byMember].sort((x, y) => y[1].cents - x[1].cents).slice(0, 4);

  const held = (semEvents ?? []).filter((e) => e.date < today).length;
  const coming = (semEvents?.length ?? 0) - held;
  const or = lastOr?.[0];

  // Fines each past event would create, so "Generate" can say how many and how much.
  const fineEvents = needFines ?? [];
  const { data: att } = fineEvents.length
    ? await supabase.from("attendance").select("event_id, member_id, time_in, time_out, source").in("event_id", fineEvents.map((e) => e.id))
    : { data: [] as Att[] };
  const officers = new Set((terms ?? []).map((t) => t.member_id as string));
  const roster = (people ?? []).map((p) => ({ id: p.id as string, active: p.active as boolean, officer: officers.has(p.id) }));
  const attBy = new Map<string, Map<string, Att>>();
  for (const r of (att ?? []) as Att[]) {
    if (!attBy.has(r.event_id)) attBy.set(r.event_id, new Map());
    attBy.get(r.event_id)!.set(r.member_id, r);
  }

  // Captions due to post, one line per event.
  const toPost = new Map<string, { platforms: string[]; overdue: boolean }>();
  for (const r of reminders ?? []) {
    const ev = (r.event as unknown as { name: string } | null)?.name ?? "Reminder";
    const cur = toPost.get(ev) ?? { platforms: [], overdue: false };
    cur.platforms.push(r.platform);
    cur.overdue ||= r.due_date < today;
    toPost.set(ev, cur);
  }

  // Admin only: gaps that stop reports and certification from working.
  const filled = new Set((terms ?? []).map((t) => t.position as string));
  const vacant = role === "admin" && semester ? org.officer_positions.filter((p) => !filled.has(p)) : [];
  const noAuditor = role === "admin" && !org.officer_positions.some((p) => /auditor/i.test(p));

  type Item = { key: string; title: string; sub: string; href?: string; end?: React.ReactNode };
  const agenda: Item[] = [
    ...fineEvents.map((e) => {
      const { count, total } = finesDue(
        e,
        { officer: toCents(e.officer_fine), member: toCents(e.member_fine), late: toCents(e.late_fine) },
        roster,
        attBy.get(e.id) ?? new Map(),
      );
      const warn = attBy.has(e.id) ? "" : "No attendance recorded yet. ";
      return {
        key: e.id,
        title: `Fine ${e.name}`,
        sub: `${formatDate(e.date)} · ${count ? `${count} fine${count === 1 ? "" : "s"} · ${formatPeso(total)}` : "no one to fine"}`,
        ...(canAct
          ? {
              end: (
                <ActionButton
                  action={generateFines.bind(null, e.id)}
                  confirmText={`${warn}Create ${count} fine${count === 1 ? "" : "s"} totaling ${formatPeso(total)} for ${e.name} and lock its attendance?`}
                >
                  Generate
                </ActionButton>
              ),
            }
          : { href: `/events/${e.id}` }),
      };
    }),
    ...[...toPost].map(([ev, r]) => ({
      key: `post-${ev}`,
      title: `Post ${ev}`,
      sub: `${r.platforms.join(" + ")}${r.overdue ? " · overdue" : ""}`,
      href: "/reminders",
    })),
    ...(auditor && toCertify
      ? [{ key: "certify", title: "Certify expenses", sub: `${toCertify} waiting for your check`, href: "/expenses" }]
      : []),
    ...(noAuditor ? [{ key: "auditor", title: "Add an Auditor position", sub: "Needed so expenses can be certified", href: "/settings" }] : []),
    ...(vacant.length ? [{ key: "vacant", title: `Fill ${vacant.join(", ")}`, sub: "Reports print officers' names for signing", href: "/officers" }] : []),
  ];

  return (
    <div className="mx-auto grid max-w-[1120px] gap-5">
      {header(
        `${greeting()}, ${firstName(fullName)}`,
        canAct && (
          <>
            <LinkButton href={unpaid > 0 ? "/finance#unpaid" : "/finance"} variant="primary">Record payment</LinkButton>
            <LinkButton href="/events">New event</LinkButton>
            <LinkButton href="/announcements">Announce</LinkButton>
          </>
        ),
      )}

      <div className="grid gap-4 lg:grid-cols-2">
        <Hero label="Cash on hand" tag={semester?.name} cents={cash} seal={schoolLogo} note={`${formatPeso(weeks[13]!)} received this week`}>
          <div role="img" aria-label="Money received per week, last 14 weeks" className="mt-3.5 flex h-[72px] items-end gap-[5px]">
            {weeks.map((w, i) => (
              <span
                key={i}
                title={formatPeso(w)}
                style={{ height: `${Math.max(6, Math.round((w / peak) * 100))}%` }}
                className={`flex-1 rounded-t-[5px] rounded-b-[2px] ${i === 13 ? "bg-current" : "bg-current/25"}`}
              />
            ))}
          </div>
          <div className="mt-3 grid grid-cols-2 gap-2">
            <Link href="/finance" className="rounded-[14px] bg-current/12 px-3 py-2.5">
              <span className="block text-xs opacity-75">Income · this sem</span>
              <span className="block text-[15px] font-bold tabular-nums">{formatPeso(toCents(s.income))}</span>
            </Link>
            <Link href="/expenses" className="rounded-[14px] bg-current/12 px-3 py-2.5">
              <span className="block text-xs opacity-75">Expenses · this sem</span>
              <span className="block text-[15px] font-bold tabular-nums">({formatPeso(toCents(s.expenses))})</span>
            </Link>
          </div>
        </Hero>
        <div className="grid grid-cols-2 gap-3">
          <Stat
            label="Unpaid"
            cents={unpaid}
            tone="owed"
            href="/finance#unpaid"
            sub={byMember.size ? `${byMember.size} member${byMember.size === 1 ? "" : "s"} owe` : "Everyone is paid up"}
          />
          <Stat label="Last OR" mono value={or?.receipt_no ?? "—"} sub={or ? `${formatDate(or.paid_at)} · ${name.get(or.member_id) ?? "payment"}` : "None recorded yet"} />
          <Stat label="Events" value={`${held} held`} href="/events" sub={coming ? `${coming} coming up` : "None coming up"} />
          {canAct ? (
            <Stat
              label="Post today"
              tone="brand"
              value={String(reminders?.length ?? 0)}
              href="/reminders"
              sub={toPost.size ? [...toPost.keys()].join(", ") : "Nothing due"}
            />
          ) : (
            <Stat label="Spent · this sem" cents={toCents(s.expenses)} href="/expenses" />
          )}
        </div>
      </div>

      <div className="grid items-start gap-4 lg:grid-cols-2">
        <section className={`${card} px-5 pt-4 pb-2`}>
          <div className="flex items-baseline justify-between pb-1">
            <h2 className="font-serif text-[19px] font-bold">Order of business</h2>
            <span className="text-[13px] text-muted-foreground">Today</span>
          </div>
          {agenda.length ? (
            <ol>
              {agenda.map((it, i) => {
                const body = (
                  <>
                    <span aria-hidden className="w-7 flex-none font-serif text-lg font-bold text-brand-strong">{ROMAN[i] ?? i + 1}.</span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-[15px] font-bold">{it.title}</span>
                      <span className="block text-[13px] text-muted-foreground">{it.sub}</span>
                    </span>
                  </>
                );
                return (
                  <li key={it.key} className="border-b last:border-0">
                    {it.href ? (
                      <Link href={it.href} className="flex items-center gap-3 py-3">
                        {body}
                        <ChevronRight className="size-4 flex-none text-faint" aria-hidden />
                      </Link>
                    ) : (
                      <div className="flex flex-wrap items-center gap-3 py-3">
                        {body}
                        {it.end}
                      </div>
                    )}
                  </li>
                );
              })}
            </ol>
          ) : (
            <p className="py-6 text-center text-sm text-muted-foreground">Nothing on the agenda. Every past event has its fines and every caption is posted.</p>
          )}
        </section>

        <section className={`${card} px-2 pt-4 pb-2`}>
          <div className="flex items-baseline justify-between px-3 pb-1">
            <h2 className="font-serif text-[19px] font-bold">Owe the most</h2>
            <Link href="/finance#unpaid" className="-my-3 inline-flex min-h-11 items-center text-[13px] font-bold text-brand-strong">See all</Link>
          </div>
          {topOwing.length ? (
            topOwing.map(([id, m]) => (
              <div key={id} className="flex items-center gap-3 rounded-2xl px-3 py-2">
                <Initials name={name.get(id) ?? "?"} />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[15px] font-semibold">{name.get(id) ?? "Member"}</p>
                  <p className="truncate text-[13px] text-muted-foreground">
                    {m.items.length === 1 ? [TYPE_LABEL[m.items[0]!.type], m.items[0]!.description].filter(Boolean).join(" · ") : `${m.items.length} unpaid items`}
                  </p>
                </div>
                <span className="text-[15px] font-bold whitespace-nowrap text-owed tabular-nums">{formatPeso(m.cents)}</span>
                {canAct && (
                  <Link href={`/members/${id}`} className="inline-flex h-11 items-center rounded-full bg-foreground px-3.5 text-[13px] font-bold text-background">
                    Record
                  </Link>
                )}
              </div>
            ))
          ) : (
            <p className="px-3 py-6 text-center text-sm text-muted-foreground">Everyone is paid up.</p>
          )}
        </section>
      </div>
    </div>
  );
}
