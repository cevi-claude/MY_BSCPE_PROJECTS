import Link from "next/link";
import { ArrowDownLeft, CircleCheck, HandHeart, Plus, Receipt } from "lucide-react";
import { isStaff, requireRole } from "@/lib/auth";
import { formatDate, formatPeso, toCents, TYPE_LABEL } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";
import { ChargeCards, type BalanceRow } from "@/components/finance/charge-cards";
import { ChargeForm, type MemberOption } from "@/components/finance/charge-form";
import { ContributionForm } from "@/components/finance/contribution-form";
import { DeleteButton } from "@/components/finance/delete-button";
import { IconTile, List, Row, Section } from "@/components/dashboard/parts";
import { deletePayment } from "./actions";

export const instant = false;

type Payment = {
  id: string;
  amount: number;
  paid_at: string;
  type: string;
  description: string | null;
  member_id: string | null;
  obligation: { type: string; description: string | null } | null;
};

// A summary styled as a real button; the panel opens below it (native <details>, works without JS).
const panelButton =
  "flex min-h-11 cursor-pointer list-none items-center justify-center gap-2 rounded-xl px-4 text-sm font-bold [&::-webkit-details-marker]:hidden";

export default async function FinancePage({ searchParams }: PageProps<"/finance">) {
  const { role } = await requireRole("admin", "officer", "adviser");
  const { charge } = await searchParams; // dashboard "Charge" quick action opens the form
  const supabase = await createClient();
  // All members (inactive too: their unpaid rows still need names); forms get only active ones.
  const [{ data: everyone }, { data: outstanding }, { data: payments }] = await Promise.all([
    supabase.from("members").select("id, full_name, id_number, section, active").order("full_name"),
    supabase.from("obligation_balances").select("*").gt("remaining", 0).order("created_at"),
    supabase
      .from("payments")
      .select("id, amount, paid_at, type, description, member_id, obligation:obligations(type, description)")
      .order("paid_at", { ascending: false })
      .limit(25),
  ]);
  const members = (everyone ?? []).filter((m) => m.active) as MemberOption[];
  const names = Object.fromEntries((everyone ?? []).map((m) => [m.id as string, m.full_name as string]));
  const rows = (outstanding ?? []) as BalanceRow[];
  const total = rows.reduce((s, r) => s + toCents(r.remaining), 0);
  const people = new Set(rows.map((r) => r.member_id)).size;
  const isAdmin = role === "admin";

  return (
    <div className="mx-auto grid max-w-6xl gap-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl leading-tight font-extrabold tracking-tight">Finance</h1>
          {total > 0 ? (
            <p className="text-sm text-muted-foreground">
              <span className="font-bold text-owed tabular-nums">{formatPeso(total)}</span> unpaid from {people} {people === 1 ? "person" : "people"}
            </p>
          ) : (
            <p className="flex items-center gap-1 text-sm font-semibold text-paid">
              <CircleCheck className="size-4" aria-hidden /> Everyone is paid up
            </p>
          )}
        </div>
        <Link href="/expenses" className="inline-flex min-h-11 items-center gap-2 rounded-xl border bg-card px-4 text-sm font-semibold">
          <Receipt className="size-4" aria-hidden /> Expenses
        </Link>
      </div>

      {isStaff(role) && <div className="grid gap-3 md:grid-cols-2">
        <details id="charge" open={!!charge} className="group rounded-2xl border bg-card open:p-4">
          <summary className={`${panelButton} bg-primary text-primary-foreground group-open:mb-4`}>
            <Plus className="size-4" aria-hidden /> Charge members
          </summary>
          <ChargeForm members={members} />
        </details>
        <details className="group rounded-2xl border bg-card open:p-4">
          <summary className={`${panelButton} bg-brand-soft text-brand-strong group-open:mb-4`}>
            <HandHeart className="size-4" aria-hidden /> Record a contribution
          </summary>
          <ContributionForm members={members} />
        </details>
      </div>}

      {rows.length > 0 && (
        <Section title="Unpaid" id="unpaid">
          <ChargeCards rows={rows} names={names} canPay={isStaff(role)} canDelete={isAdmin} />
        </Section>
      )}

      <Section title="Recent payments">
        <List empty="No payments yet.">
          {((payments ?? []) as unknown as Payment[]).map((p) => (
            <Row
              key={p.id}
              icon={<IconTile icon={ArrowDownLeft} tone="paid" />}
              title={p.member_id ? <Link href={`/members/${p.member_id}`} className="hover:underline">{names[p.member_id] ?? "Member"}</Link> : "Non-member"}
              sub={[
                formatDate(p.paid_at), // first, so a narrow screen truncates the label, not the date
                ...(p.type === "contribution" ? ["Contribution", p.description] : [TYPE_LABEL[p.obligation?.type ?? ""], p.obligation?.description]),
              ].filter(Boolean).join(" · ")}
              end={
                <span className="flex items-center gap-1">
                  <span className="font-bold whitespace-nowrap text-paid tabular-nums">+{formatPeso(toCents(p.amount))}</span>
                  {isAdmin && <DeleteButton action={deletePayment.bind(null, p.id)} confirmText="Delete this payment? The charge becomes unpaid again." />}
                </span>
              }
            />
          ))}
        </List>
      </Section>
    </div>
  );
}
