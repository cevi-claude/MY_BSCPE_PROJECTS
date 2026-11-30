"use client";

import Link from "next/link";
import { useState } from "react";
import { Search } from "lucide-react";
import { deleteObligation } from "@/app/(app)/finance/actions";
import { formatDate, formatPeso, toCents } from "@/lib/format";
import { DeleteButton } from "./delete-button";
import { PayForm } from "./pay-form";

export type BalanceRow = {
  id: string;
  member_id: string;
  type: string;
  description: string | null;
  amount: number;
  paid: number;
  remaining: number;
  due_date: string | null;
  created_at: string;
};

const TYPE_LABEL: Record<string, string> = { fine: "Fine", due: "Semester due", collectible: "Collectible" };
const FILTERS = [["all", "All"], ["fine", "Fines"], ["due", "Dues"], ["collectible", "Collectibles"]] as const;
const initials = (n: string) => n.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join("") || "?";

// Charges as cards: big amount owed, one obvious "Record payment". Works on a phone without sideways scroll.
// With names (Finance page) it adds search and type filters; without (a member's page) it lists their ledger.
export function ChargeCards({
  rows, names, canPay, canDelete,
}: {
  rows: BalanceRow[];
  names?: Record<string, string>;
  canPay: boolean;
  canDelete: boolean;
}) {
  const [q, setQ] = useState("");
  const [type, setType] = useState<string>("all");
  const needle = q.trim().toLowerCase();
  const shown = rows.filter(
    (r) => (type === "all" || r.type === type) && (!needle || (names?.[r.member_id] ?? "").toLowerCase().includes(needle)),
  );

  return (
    <div className="grid gap-3">
      {names && (
        <div className="grid gap-2">
          <label className="flex h-11 items-center gap-2 rounded-xl border bg-card px-3 focus-within:ring-2 focus-within:ring-ring/50">
            <Search className="size-4 text-muted-foreground" aria-hidden />
            <input
              type="search"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search a name"
              aria-label="Search unpaid by name"
              className="w-full min-w-0 bg-transparent text-base outline-none"
            />
          </label>
          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter by type">
            {FILTERS.map(([k, l]) => (
              <button
                key={k}
                type="button"
                aria-pressed={type === k}
                onClick={() => setType(k)}
                className="min-h-9 rounded-full border bg-card px-3.5 text-sm font-semibold aria-pressed:border-primary aria-pressed:bg-primary aria-pressed:text-primary-foreground"
              >
                {l}
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        {shown.map((r) => {
          const owed = toCents(r.remaining);
          const paid = toCents(r.paid);
          const name = names?.[r.member_id];
          return (
            <article key={r.id} className="grid content-start gap-3 rounded-2xl border bg-card p-4">
              <div className="flex items-start gap-3">
                {name && (
                  <span className="grid size-10 flex-none place-items-center rounded-xl bg-brand-soft text-sm font-bold text-brand-strong">{initials(name)}</span>
                )}
                <div className="min-w-0 flex-1">
                  {name ? (
                    <Link href={`/members/${r.member_id}`} className="block truncate font-semibold hover:underline">{name}</Link>
                  ) : (
                    <p className="font-semibold">{TYPE_LABEL[r.type] ?? r.type}</p>
                  )}
                  <p className="text-sm text-muted-foreground">
                    {[name && (TYPE_LABEL[r.type] ?? r.type), r.description].filter(Boolean).join(" · ") || formatDate(r.created_at)}
                  </p>
                </div>
                {canDelete && (
                  <DeleteButton action={deleteObligation.bind(null, r.id)} confirmText="Delete this charge? This can't be undone." />
                )}
              </div>
              <div className="flex items-end justify-between gap-2">
                <div>
                  <p className={`text-[26px] leading-none font-extrabold tabular-nums ${owed > 0 ? "text-owed" : "text-paid"}`}>
                    {owed > 0 ? formatPeso(owed) : "Paid"}
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {paid > 0 && owed > 0 ? `${formatPeso(paid)} of ${formatPeso(toCents(r.amount))} paid` : owed > 0 ? `Charged ${formatDate(r.created_at)}` : formatPeso(toCents(r.amount))}
                    {r.due_date && owed > 0 && ` · due ${formatDate(r.due_date)}`}
                  </p>
                </div>
                {owed === 0 && <span className="rounded-full bg-paid-soft px-2.5 py-0.5 text-xs font-bold text-paid">Paid</span>}
              </div>
              {canPay && owed > 0 && <PayForm obligationId={r.id} remainingCents={owed} />}
            </article>
          );
        })}
      </div>
      {shown.length === 0 && (
        <p className="rounded-2xl border bg-card px-4 py-8 text-center text-sm text-muted-foreground">
          {rows.length ? "No one matches. Try another name or filter." : names ? "Everyone is paid up. Nice work." : "No fines, dues, or collectibles yet."}
        </p>
      )}
    </div>
  );
}
