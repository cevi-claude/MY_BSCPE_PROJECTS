import Link from "next/link";
import { notFound } from "next/navigation";
import { requireRole } from "@/lib/auth";
import { formatDate, formatPeso, toCents } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";
import { ChargeForm } from "@/components/finance/charge-form";
import { ObligationsTable, type BalanceRow } from "@/components/finance/obligations-table";
import { MemberForm, type MemberFields } from "@/components/members/member-form";

export const instant = false;

type Term = { position: string; semester: { name: string; is_active: boolean } | null };

export default async function MemberPage({ params }: PageProps<"/members/[id]">) {
  const { role } = await requireRole("admin", "officer");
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

  return (
    <div className="grid max-w-4xl gap-6">
      <div>
        <Link href="/members" className="text-sm text-muted-foreground hover:underline">← Members</Link>
        <h1 className="text-2xl font-semibold">{member.full_name}</h1>
        <p className="text-sm text-muted-foreground">
          {[member.id_number, member.section, member.year_level].filter(Boolean).join(" · ")}
          {!member.active && " · Inactive"}
        </p>
        {((terms ?? []) as unknown as Term[]).map((t) => (
          <p key={t.semester?.name} className="text-sm">
            {t.position}, {t.semester?.name}
            {t.semester?.is_active && " (current)"}
          </p>
        ))}
      </div>

      <section className="grid gap-2">
        <div className="flex items-baseline justify-between">
          <h2 className="font-semibold">Ledger</h2>
          <p className={balance > 0 ? "font-semibold text-destructive" : "font-semibold"}>
            {balance > 0 ? `Owes ${formatPeso(balance)}` : "Fully paid"}
          </p>
        </div>
        <ObligationsTable rows={rows} canPay canDelete={role === "admin"} />
        {!!contributions?.length && (
          <ul className="text-sm text-muted-foreground">
            {contributions.map((c) => (
              <li key={c.id}>
                Contribution {formatPeso(toCents(c.amount))} on {formatDate(c.paid_at)}
                {c.description && ` · ${c.description}`}
              </li>
            ))}
          </ul>
        )}
      </section>

      <details className="rounded-lg border p-4">
        <summary className="cursor-pointer text-sm font-medium">Charge this member</summary>
        <div className="pt-4">
          <ChargeForm memberId={member.id} />
        </div>
      </details>

      <details className="rounded-lg border p-4">
        <summary className="cursor-pointer text-sm font-medium">Edit details</summary>
        <div className="pt-4">
          <MemberForm member={member as MemberFields} />
        </div>
      </details>
    </div>
  );
}
