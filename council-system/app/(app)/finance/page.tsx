import Link from "next/link";
import { HandHeart, Plus } from "lucide-react";
import { isStaff, requireRole } from "@/lib/auth";
import { formatDate, formatPeso, toCents, TYPE_LABEL } from "@/lib/format";
import { nextReceipt } from "@/lib/form";
import { ReceiptLink } from "@/components/finance/receipt-actions";
import { createClient } from "@/lib/supabase/server";
import { ChargeForm, type MemberOption } from "@/components/finance/charge-form";
import { ContributionForm } from "@/components/finance/contribution-form";
import { DeleteButton } from "@/components/finance/delete-button";
import { UnpaidGrid, type Debtor } from "@/components/finance/unpaid-grid";
import { List, Row } from "@/components/dashboard/parts";
import { PageHeader, Panel } from "@/components/ui/page";
import { deletePayment } from "./actions";

export const instant = false;

type Payment = {
  id: string;
  amount: number;
  paid_at: string;
  type: string;
  description: string | null;
  member_id: string | null;
  receipt_no: string | null;
  receipt_code: string;
  obligation: { type: string; description: string | null } | null;
  receiver: { full_name: string | null; member: { full_name: string } | null } | null;
};
type Balance = { id: string; member_id: string; type: string; description: string | null; remaining: number };
const PAGE = 25;
const TABS = [["unpaid", "Unpaid charges"], ["payments", "Payments"], ["contrib", "Contributions"]] as const;

export default async function FinancePage({ searchParams }: PageProps<"/finance">) {
  const { role } = await requireRole("admin", "officer", "adviser");
  const { tab: rawTab, all } = await searchParams;
  const tab = TABS.some(([k]) => k === rawTab) ? (rawTab as string) : "unpaid";
  const supabase = await createClient();
  let paymentsQuery = supabase
    .from("payments")
    .select("id, amount, paid_at, type, description, member_id, receipt_no, receipt_code, obligation:obligations(type, description), receiver:profiles(full_name, member:members(full_name))")
    .eq("type", tab === "contrib" ? "contribution" : "payment")
    .order("paid_at", { ascending: false });
  if (all !== "1") paymentsQuery = paymentsQuery.limit(PAGE);
  // All members (inactive too: their unpaid rows still need names); forms get only active ones.
  const [{ data: everyone }, { data: outstanding }, { data: payments }, { data: lastOr }] = await Promise.all([
    supabase.from("members").select("id, full_name, id_number, section, active").order("full_name"),
    supabase.from("obligation_balances").select("id, member_id, type, description, remaining").gt("remaining", 0).order("created_at"),
    tab === "unpaid" ? Promise.resolve({ data: [] }) : paymentsQuery,
    supabase.from("payments").select("receipt_no").not("receipt_no", "is", null).order("created_at", { ascending: false }).limit(1).maybeSingle(),
  ]);
  const members = (everyone ?? []).filter((m) => m.active) as MemberOption[];
  const byId = new Map((everyone ?? []).map((m) => [m.id as string, m]));
  const names = (id: string | null) => (id && byId.get(id)?.full_name) || "Member";

  // One card per member, charges oldest first (the order payments settle them).
  const debtors = new Map<string, Debtor>();
  for (const r of (outstanding ?? []) as Balance[]) {
    const m = byId.get(r.member_id);
    let d = debtors.get(r.member_id);
    if (!d) {
      d = {
        id: r.member_id,
        name: m?.full_name ?? "Member",
        meta: [m?.section, m?.id_number].filter(Boolean).join(" · "),
        search: [m?.full_name, m?.id_number, m?.section].filter(Boolean).join(" "),
        charges: [],
      };
      debtors.set(r.member_id, d);
    }
    d.charges.push({ id: r.id, label: r.description || TYPE_LABEL[r.type] || r.type, cents: toCents(r.remaining) });
  }
  const list = [...debtors.values()].sort((a, b) => b.charges.reduce((s, c) => s + c.cents, 0) - a.charges.reduce((s, c) => s + c.cents, 0));
  const rows = (payments ?? []) as unknown as Payment[];
  const isAdmin = role === "admin";

  return (
    <div className="mx-auto grid max-w-6xl gap-5">
      <PageHeader
        title="Finance"
        sub="Charges are owed by members. Payments settle them."
        actions={isStaff(role) && (
          <>
            <Panel label="Charge" icon={Plus} variant="outline" wide={false} id="charge">
              <ChargeForm members={members} />
            </Panel>
            <Panel label="Contribution" icon={HandHeart} variant="outline" wide={false} id="contribution">
              <ContributionForm members={members} />
            </Panel>
          </>
        )}
      />

      <nav aria-label="Finance" className="flex gap-1 overflow-x-auto rounded-[14px] bg-muted p-1 sm:self-start">
        {TABS.map(([k, l]) => (
          <Link
            key={k}
            href={k === "unpaid" ? "/finance" : `/finance?tab=${k}`}
            aria-current={tab === k ? "page" : undefined}
            className="flex h-10 flex-1 items-center justify-center rounded-[10px] px-2 text-sm sm:flex-none sm:px-3.5 font-bold whitespace-nowrap text-muted-foreground aria-[current=page]:bg-card aria-[current=page]:text-foreground aria-[current=page]:shadow-[0_1px_3px_rgb(20_23_31/0.12)]"
          >
            {l}
          </Link>
        ))}
      </nav>

      {tab === "unpaid" && (
        <section id="unpaid">
          <UnpaidGrid debtors={list} canPay={isStaff(role)} nextOr={nextReceipt(lastOr?.receipt_no)} />
        </section>
      )}

      {tab !== "unpaid" && (
        <div className="grid gap-2">
          <List empty={tab === "contrib" ? "No contributions yet." : "No payments yet."}>
            {rows.map((p) => {
              const by = p.receiver?.member?.full_name ?? p.receiver?.full_name;
              return (
                <Row
                  key={p.id}
                  icon={tab === "payments" && (
                    <span className="hidden w-[52px] truncate font-mono text-[13px] font-semibold text-muted-foreground sm:block">{p.receipt_no ?? "—"}</span>
                  )}
                  title={
                    tab === "contrib"
                      ? p.description ?? "Contribution"
                      : <Link href={`/members/${p.member_id}`} className="hover:underline">{names(p.member_id)}</Link>
                  }
                  sub={[
                    tab === "payments" && p.receipt_no && <span key="or" className="font-mono sm:hidden">OR {p.receipt_no} · </span>,
                    [formatDate(p.paid_at),
                    tab === "contrib"
                      ? p.member_id && names(p.member_id)
                      : p.obligation?.description || TYPE_LABEL[p.obligation?.type ?? ""],
                    by && `by ${by}`,
                  ].filter(Boolean).join(" · ")]}
                  end={
                    <span className="flex items-center gap-1">
                      <span className="font-bold whitespace-nowrap text-paid tabular-nums">{formatPeso(toCents(p.amount))}</span>
                      <ReceiptLink code={p.receipt_code} />
                      {isAdmin && <DeleteButton action={deletePayment.bind(null, p.id)} confirmText={tab === "contrib" ? "Delete this contribution?" : "Delete this payment? The charge becomes unpaid again."} />}
                    </span>
                  }
                />
              );
            })}
          </List>
          {tab === "contrib" && <p className="px-1 text-[13px] text-muted-foreground">Contributions are money received that no member owed, like donations.</p>}
          {all !== "1" && rows.length === PAGE && (
            <Link href={`/finance?tab=${tab}&all=1`} className="inline-flex min-h-11 w-fit items-center justify-self-center text-sm font-bold text-brand-strong hover:underline">
              Show all {tab === "contrib" ? "contributions" : "payments"}
            </Link>
          )}
        </div>
      )}
    </div>
  );
}
