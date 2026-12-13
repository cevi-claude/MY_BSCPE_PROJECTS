import { notFound } from "next/navigation";
import { requireRole } from "@/lib/auth";
import { isLate, isPresent, noTimeOut } from "@/lib/attendance";
import { formatDate, formatPeso, toCents, TYPE_LABEL } from "@/lib/format";
import { nextReceipt, notNone, todayManila } from "@/lib/form";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { ChargeForm } from "@/components/finance/charge-form";
import { ChargeCards, type BalanceRow } from "@/components/finance/charge-cards";
import { RecordPayment } from "@/components/finance/record-payment";
import { ReceiptLink } from "@/components/finance/receipt-actions";
import { MemberForm, type MemberFields } from "@/components/members/member-form";
import { Chip, DateTile, Hero, IconTile, Initials, List, Row, Section } from "@/components/dashboard/parts";
import { Panel } from "@/components/ui/page";
import { ActionButton } from "@/components/ui/action-button";
import { deleteMember } from "../actions";
import { ChevronRight, HandCoins, HandHeart, Pencil, Plus } from "lucide-react";

export const instant = false;

const unpaidLabel = (n: number) => `${n} unpaid ${n === 1 ? "item" : "items"}`;

type Term = { position: string; semester: { name: string; is_active: boolean } | null };
type Paid = {
  id: string;
  amount: number;
  paid_at: string;
  receipt_no: string | null;
  receipt_code: string;
  obligation: { type: string; description: string | null } | null;
  receiver: { full_name: string | null; member: { full_name: string } | null } | null;
};

export default async function MemberPage({ params }: PageProps<"/members/[id]">) {
  const { role, semester } = await requireRole("admin", "officer", "adviser");
  const { id } = await params;
  const supabase = await createClient();

  const [{ data: member }, { data: terms }, { data: balances }, { data: contributions }, { data: account }, { data: events }, { data: attendance }, { data: payments }, { data: roster }, { data: lastOr }] = await Promise.all([
    supabase.from("members").select("id, id_number, full_name, section, year_level, email, active").eq("id", id).maybeSingle(),
    supabase.from("officer_terms").select("position, semester:semesters(name, is_active)").eq("member_id", id),
    supabase.from("obligation_balances").select("*").eq("member_id", id).order("created_at"),
    supabase.from("payments").select("id, amount, paid_at, description").eq("member_id", id).eq("type", "contribution").order("paid_at"),
    supabase.from("profiles").select("id").eq("member_id", id).limit(1),
    semester
      ? supabase.from("events").select("id, name, date, require_time_out, late_after").eq("semester_id", semester.id).order("date", { ascending: false })
      : Promise.resolve({ data: [] }),
    supabase.from("attendance").select("event_id, time_in, time_out, source").eq("member_id", id),
    supabase
      .from("payments")
      .select("id, amount, paid_at, receipt_no, receipt_code, obligation:obligations(type, description), receiver:profiles(full_name, member:members(full_name))")
      .eq("member_id", id)
      .eq("type", "payment")
      .order("paid_at", { ascending: false }),
    supabase.from("members").select("section, year_level"),
    supabase.from("payments").select("receipt_no").not("receipt_no", "is", null).order("created_at", { ascending: false }).limit(1).maybeSingle(),
  ]);
  if (!member) notFound();

  const rows = (balances ?? []) as BalanceRow[];
  const distinct = (k: "section" | "year_level") => [...new Set((roster ?? []).map((m) => notNone(m[k])).filter((v): v is string => !!v))].sort();
  const paid = (payments ?? []) as unknown as Paid[];
  const balance = rows.reduce((s, r) => s + toCents(r.remaining), 0);

  const owed = rows.length ? balance : null;
  const termList = (terms ?? []) as unknown as Term[];
  const signedUp = !!account?.length;
  const today = todayManila();
  const att = new Map((attendance ?? []).map((a) => [a.event_id as string, a]));
  const attendanceRows = (events ?? []).map((e) => {
    const a = att.get(e.id);
    const [label, tone] =
      e.date > today ? ["Upcoming", "muted"]
      : isPresent(a, e.require_time_out) ? [isLate(a, e.date, e.late_after) ? "Present, late" : "Present", "paid"]
      : noTimeOut(a, e.require_time_out) ? ["No Time Out", "owed"]
      : ["Absent", "owed"];
    return { ...e, label, tone: tone as "muted" | "paid" | "owed" };
  });

  return (
    <div className="mx-auto grid max-w-6xl gap-5">
      <div className="flex flex-wrap items-center gap-4">
        <Initials name={member.full_name} size="lg" />
        <div className="min-w-[200px] flex-1">
          <h1 className="text-[26px] leading-tight font-extrabold tracking-[-0.02em] md:text-[30px]">{member.full_name}</h1>
          <p className="text-sm text-muted-foreground">{[member.id_number, member.section, member.year_level, member.email].filter(Boolean).join(" · ")}</p>
          <div className="mt-1.5 flex flex-wrap gap-1.5">
            {!member.active && <Chip tone="muted">Inactive</Chip>}
            <Chip tone={signedUp ? "paid" : "warn"}>{signedUp ? "Signed up" : member.email ? "Not signed up yet" : "No email, can't sign in"}</Chip>
            {termList.map((t) => (
              <Chip key={t.semester?.name} tone="brand">
                {t.position} · {t.semester?.name}{t.semester?.is_active ? " (current)" : ""}
              </Chip>
            ))}
          </div>
        </div>
        {role !== "adviser" && (
          <div className="flex flex-wrap gap-2 print:hidden">
            <Panel label="Charge" icon={Plus} variant="outline" wide={false} id="charge-member">
              <ChargeForm memberId={member.id} />
            </Panel>
            <Panel label="Edit" icon={Pencil} variant="outline" wide={false} id="edit-member">
              <MemberForm member={member as MemberFields} suggest={{ sections: distinct("section"), years: distinct("year_level") }} />
            </Panel>
            {/* Only for someone added by mistake; the action re-checks payments and attendance too. */}
            {role === "admin" && rows.length === 0 && termList.length === 0 && !signedUp && (
              <ActionButton
                action={deleteMember.bind(null, member.id)}
                variant="outline"
                confirmText={`Delete ${member.full_name} (${member.id_number}) from the member list? This can't be undone.`}
              >
                Delete member
              </ActionButton>
            )}
          </div>
        )}
      </div>

      {/* Two columns on wide screens: status on the left, money history on the right. */}
      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
      <div className="grid gap-5">
      {owed !== null && (
        owed > 0
          ? <Hero tone="owed" label="Owes" cents={owed} note={unpaidLabel(rows.filter((r) => toCents(r.remaining) > 0).length)} />
          : <Hero tone="paid" label="Balance" cents={0} note="Fully paid" />
      )}

      <Section title="Ledger">
        {role !== "adviser" && balance > 0 && (
          <RecordPayment
            member={{ id: member.id, name: member.full_name, meta: [member.section, member.id_number].filter(Boolean).join(" · ") }}
            charges={rows.filter((r) => toCents(r.remaining) > 0).map((r) => ({ id: r.id, label: r.description || TYPE_LABEL[r.type] || r.type, cents: toCents(r.remaining) }))}
            nextOr={nextReceipt(lastOr?.receipt_no)}
            label={`Record payment · ${formatPeso(balance)}`}
            className="h-11 rounded-full bg-primary px-[18px] text-sm font-bold text-primary-foreground sm:justify-self-start"
          />
        )}
        <ChargeCards rows={rows} canDelete={role === "admin"} />
      </Section>
      </div>

      <div className="grid gap-5">

      {paid.length > 0 && (
        <Section title="Payments">
          <List>
            {paid.map((p) => {
              const by = p.receiver?.member?.full_name ?? p.receiver?.full_name;
              return (
                <Row
                  key={p.id}
                  icon={<IconTile icon={HandCoins} tone="paid" />}
                  title={[TYPE_LABEL[p.obligation?.type ?? ""] ?? "Payment", p.obligation?.description].filter(Boolean).join(" · ")}
                  sub={[formatDate(p.paid_at), p.receipt_no && `OR ${p.receipt_no}`, by && `by ${by}`].filter(Boolean).join(" · ")}
                  end={
                    <span className="flex items-center gap-1">
                      <span className="font-bold whitespace-nowrap text-paid tabular-nums">{formatPeso(toCents(p.amount))}</span>
                      <ReceiptLink code={p.receipt_code} />
                    </span>
                  }
                />
              );
            })}
          </List>
        </Section>
      )}

      {semester && (
        <Section title={`Attendance · ${semester.name}`}>
          <List empty="No events this semester yet.">
            {attendanceRows.map((e) => (
              <Link key={e.id} href={`/events/${e.id}`} className="block hover:bg-surface">
                <Row
                  icon={<DateTile date={e.date} />}
                  title={e.name}
                  end={<span className="flex items-center gap-2"><Chip tone={e.tone}>{e.label}</Chip><ChevronRight className="size-4 text-muted-foreground" aria-hidden /></span>}
                />
              </Link>
            ))}
          </List>
        </Section>
      )}

      {!!contributions?.length && (
        <Section title="Contributions">
          <List>
            {contributions.map((c) => (
              <Row
                key={c.id}
                icon={<IconTile icon={HandHeart} tone="paid" />}
                title={c.description || "Contribution"}
                sub={formatDate(c.paid_at)}
                end={<span className="font-bold whitespace-nowrap text-paid tabular-nums">+{formatPeso(toCents(c.amount))}</span>}
              />
            ))}
          </List>
        </Section>
      )}

      </div>
      </div>
    </div>
  );
}
