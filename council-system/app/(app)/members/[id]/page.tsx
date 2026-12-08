import { notFound } from "next/navigation";
import { requireRole } from "@/lib/auth";
import { formatDate, formatPeso, toCents } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";
import { ChargeForm } from "@/components/finance/charge-form";
import { ChargeCards, type BalanceRow } from "@/components/finance/charge-cards";
import { MemberForm, type MemberFields } from "@/components/members/member-form";
import { Chip, Hero, IconTile, Initials, List, Row, Section } from "@/components/dashboard/parts";
import { PageHeader, Panel } from "@/components/ui/page";
import { HandHeart, Pencil, Plus } from "lucide-react";

export const instant = false;

const unpaidLabel = (n: number) => `${n} unpaid ${n === 1 ? "item" : "items"}`;

type Term = { position: string; semester: { name: string; is_active: boolean } | null };

export default async function MemberPage({ params }: PageProps<"/members/[id]">) {
  const { role } = await requireRole("admin", "officer", "adviser");
  const { id } = await params;
  const supabase = await createClient();

  const [{ data: member }, { data: terms }, { data: balances }, { data: contributions }] = await Promise.all([
    supabase.from("members").select("id, id_number, full_name, section, year_level, email, active").eq("id", id).maybeSingle(),
    supabase.from("officer_terms").select("position, semester:semesters(name, is_active)").eq("member_id", id),
    supabase.from("obligation_balances").select("*").eq("member_id", id).order("created_at"),
    supabase.from("payments").select("id, amount, paid_at, description").eq("member_id", id).eq("type", "contribution").order("paid_at"),
  ]);
  if (!member) notFound();

  const rows = (balances ?? []) as BalanceRow[];
  const balance = rows.reduce((s, r) => s + toCents(r.remaining), 0);

  const owed = rows.length ? balance : null;
  const termList = (terms ?? []) as unknown as Term[];

  return (
    <div className="mx-auto grid max-w-4xl gap-5">
      <PageHeader
        back={{ href: "/members", label: "Members" }}
        title={<span className="flex items-center gap-3"><Initials name={member.full_name} /><span className="min-w-0">{member.full_name}</span></span>}
        sub={[member.id_number, member.section, member.year_level, member.email].filter(Boolean).join(" · ")}
      />
      {(!member.active || termList.length > 0) && (
        <div className="flex flex-wrap gap-1.5">
          {!member.active && <span className="rounded-full bg-muted px-2.5 py-0.5 text-xs font-bold text-muted-foreground">Inactive</span>}
          {termList.map((t) => (
            <Chip key={t.semester?.name} tone="brand">
              {t.position} · {t.semester?.name}{t.semester?.is_active ? " (current)" : ""}
            </Chip>
          ))}
        </div>
      )}

      {owed !== null && (
        owed > 0
          ? <Hero tone="owed" label="Owes" cents={owed} note={unpaidLabel(rows.filter((r) => toCents(r.remaining) > 0).length)} />
          : <Hero tone="paid" label="Balance" cents={0} note="Fully paid" />
      )}

      <Section title="Ledger">
        <ChargeCards rows={rows} canPay={role !== "adviser"} canDelete={role === "admin"} />
      </Section>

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

      {role !== "adviser" && <div className="grid gap-3 md:grid-cols-2">
        <Panel label="Charge this member" icon={Plus}>
          <ChargeForm memberId={member.id} />
        </Panel>
        <Panel label="Edit details" icon={Pencil} variant="soft">
          <MemberForm member={member as MemberFields} />
        </Panel>
      </div>}
    </div>
  );
}
