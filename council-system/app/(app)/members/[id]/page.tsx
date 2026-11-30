import Link from "next/link";
import { notFound } from "next/navigation";
import { requireRole } from "@/lib/auth";
import { formatDate, formatPeso, toCents } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";
import { MemberForm, type MemberFields } from "@/components/members/member-form";

export const instant = false;

type Obligation = { id: string; type: string; amount: number; description: string | null; created_at: string };
type Payment = { id: string; amount: number; paid_at: string; type: string; obligation_id: string | null };
type Term = { position: string; semester: { name: string; is_active: boolean } | null };

export default async function MemberPage({ params }: PageProps<"/members/[id]">) {
  await requireRole("admin", "officer");
  const { id } = await params;
  const supabase = await createClient();

  // Separate queries: payments links to both members and obligations, which makes embeds ambiguous.
  const [{ data: member }, { data: terms }, { data: obligations }, { data: payments }] = await Promise.all([
    supabase.from("members").select("id, id_number, full_name, section, year_level, email, active").eq("id", id).maybeSingle(),
    supabase.from("officer_terms").select("position, semester:semesters(name, is_active)").eq("member_id", id),
    supabase.from("obligations").select("id, type, amount, description, created_at").eq("member_id", id).order("created_at"),
    supabase.from("payments").select("id, amount, paid_at, type, obligation_id").eq("member_id", id).order("paid_at"),
  ]);
  if (!member) notFound();

  const pays = (payments ?? []) as Payment[];
  const paidFor = (oblId: string) => pays.filter((p) => p.obligation_id === oblId).reduce((s, p) => s + toCents(p.amount), 0);
  const rows = ((obligations ?? []) as Obligation[]).map((o) => ({ ...o, owed: toCents(o.amount), paid: paidFor(o.id) }));
  const balance = rows.reduce((s, r) => s + r.owed - r.paid, 0);
  const contributions = pays.filter((p) => p.type === "contribution");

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
        <div className="overflow-x-auto rounded-lg border">
          <table className="w-full text-sm">
            <thead className="bg-muted text-left">
              <tr>
                <th className="px-3 py-2 font-medium">Date</th>
                <th className="px-3 py-2 font-medium">Item</th>
                <th className="px-3 py-2 text-right font-medium">Amount</th>
                <th className="px-3 py-2 text-right font-medium">Paid</th>
                <th className="px-3 py-2 text-right font-medium">Balance</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id} className="border-t">
                  <td className="px-3 py-2">{formatDate(r.created_at)}</td>
                  <td className="px-3 py-2">
                    <span className="capitalize">{r.type}</span>
                    {r.description && <span className="text-muted-foreground"> · {r.description}</span>}
                  </td>
                  <td className="px-3 py-2 text-right tabular-nums">{formatPeso(r.owed)}</td>
                  <td className="px-3 py-2 text-right tabular-nums">{formatPeso(r.paid)}</td>
                  <td className="px-3 py-2 text-right tabular-nums">{formatPeso(r.owed - r.paid)}</td>
                </tr>
              ))}
              {rows.length === 0 && (
                <tr>
                  <td colSpan={5} className="px-3 py-6 text-center text-muted-foreground">No fines, dues, or collectibles yet.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        {contributions.length > 0 && (
          <p className="text-sm text-muted-foreground">
            Contributions: {formatPeso(contributions.reduce((s, p) => s + toCents(p.amount), 0))}
          </p>
        )}
      </section>

      <details className="rounded-lg border p-4">
        <summary className="cursor-pointer text-sm font-medium">Edit details</summary>
        <div className="pt-4">
          <MemberForm member={member as MemberFields} />
        </div>
      </details>
    </div>
  );
}
