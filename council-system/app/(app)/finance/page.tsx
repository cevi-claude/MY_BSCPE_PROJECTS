import Link from "next/link";
import { requireRole } from "@/lib/auth";
import { formatDate, formatPeso, toCents } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";
import { ChargeForm, type MemberOption } from "@/components/finance/charge-form";
import { ContributionForm } from "@/components/finance/contribution-form";
import { DeleteButton } from "@/components/finance/delete-button";
import { ObligationsTable, type BalanceRow } from "@/components/finance/obligations-table";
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

export default async function FinancePage() {
  const { role } = await requireRole("admin", "officer");
  const supabase = await createClient();
  const [{ data: members }, { data: outstanding }, { data: payments }] = await Promise.all([
    supabase.from("members").select("id, full_name, id_number, section").eq("active", true).order("full_name"),
    supabase.from("obligation_balances").select("*").gt("remaining", 0).order("created_at"),
    supabase
      .from("payments")
      .select("id, amount, paid_at, type, description, member_id, obligation:obligations(type, description)")
      .order("paid_at", { ascending: false })
      .limit(25),
  ]);
  // Outstanding rows can belong to inactive members too, so name lookup covers everyone listed.
  const { data: allNames } = await supabase.from("members").select("id, full_name");
  const names = new Map((allNames ?? []).map((m) => [m.id as string, m.full_name as string]));
  const rows = (outstanding ?? []) as BalanceRow[];
  const totalOutstanding = rows.reduce((s, r) => s + toCents(r.remaining), 0);
  const isAdmin = role === "admin";

  return (
    <div className="grid max-w-5xl gap-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-2xl font-semibold">Finance</h1>
        <Link href="/expenses" className="text-sm underline-offset-4 hover:underline">Expenses →</Link>
      </div>

      <div className="grid gap-3 md:grid-cols-2">
        <details className="rounded-lg border p-4">
          <summary className="cursor-pointer text-sm font-medium">Charge members (dues, collectibles, fines)</summary>
          <div className="pt-4"><ChargeForm members={(members ?? []) as MemberOption[]} /></div>
        </details>
        <details className="rounded-lg border p-4">
          <summary className="cursor-pointer text-sm font-medium">Record a contribution</summary>
          <div className="pt-4"><ContributionForm members={(members ?? []) as MemberOption[]} /></div>
        </details>
      </div>

      <section className="grid gap-2">
        <div className="flex items-baseline justify-between">
          <h2 className="font-semibold">Unpaid</h2>
          <p className="text-sm text-muted-foreground">{formatPeso(totalOutstanding)} outstanding</p>
        </div>
        <ObligationsTable rows={rows} memberNames={names} canPay canDelete={isAdmin} />
      </section>

      <section className="grid gap-2">
        <h2 className="font-semibold">Recent payments</h2>
        <ul className="divide-y rounded-lg border text-sm">
          {((payments ?? []) as unknown as Payment[]).map((p) => (
            <li key={p.id} className="flex items-center justify-between gap-3 px-3 py-2">
              <div className="min-w-0">
                <p className="truncate">
                  {p.member_id ? names.get(p.member_id) : "Non-member"}
                  <span className="text-muted-foreground">
                    {" · "}
                    {p.type === "contribution"
                      ? `Contribution${p.description ? `: ${p.description}` : ""}`
                      : [p.obligation?.type, p.obligation?.description].filter(Boolean).join(": ")}
                  </span>
                </p>
                <p className="text-xs text-muted-foreground">{formatDate(p.paid_at)}</p>
              </div>
              <div className="flex shrink-0 items-center gap-1">
                <span className="tabular-nums">{formatPeso(toCents(p.amount))}</span>
                {isAdmin && <DeleteButton action={deletePayment.bind(null, p.id)} confirmText="Delete this payment? The charge becomes unpaid again." />}
              </div>
            </li>
          ))}
          {!payments?.length && <li className="px-3 py-6 text-center text-muted-foreground">No payments yet.</li>}
        </ul>
      </section>
    </div>
  );
}
