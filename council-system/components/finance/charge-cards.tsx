"use client";

import Link from "next/link";
import { useState } from "react";
import { CircleCheck, Search } from "lucide-react";
import { IconTile, List, Row } from "@/components/dashboard/parts";
import { deleteObligation } from "@/app/(app)/finance/actions";
import { formatDate, formatPeso, toCents, TYPE_LABEL } from "@/lib/format";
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

const FILTERS = [["all", "All"], ["fine", "Fines"], ["due", "Dues"], ["collectible", "Collectibles"]] as const;
const initials = (n: string) => n.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join("") || "?";

// Charges as cards: big amount owed, one obvious "Record payment". Works on a phone without sideways scroll.
// With names (Finance page) it adds search and type filters; without (a member's page) it lists their ledger.
export function ChargeCards({
  rows, names, search, canPay, canDelete,
}: {
  rows: BalanceRow[];
  names?: Record<string, string>;
  search?: Record<string, string>; // member id → text to match (name, ID number, section)
  canPay: boolean;
  canDelete: boolean;
}) {
  const [q, setQ] = useState("");
  const [type, setType] = useState<string>("all");
  const needle = q.trim().toLowerCase();
  const shown = rows.filter(
    (r) => (type === "all" || r.type === type) && (!needle || (search?.[r.member_id] ?? names?.[r.member_id] ?? "").toLowerCase().includes(needle)),
  );
  // Unpaid get the big cards; settled charges (only on a member's ledger) shrink to rows below.
  const open = shown.filter((r) => toCents(r.remaining) > 0);
  const settled = shown.filter((r) => toCents(r.remaining) <= 0);

  return (
    <div className="grid gap-3">
      {names && rows.length > 0 && (
        <div className="grid gap-2">
          <label className="flex h-11 items-center gap-2 rounded-xl border bg-card px-3 focus-within:ring-2 focus-within:ring-ring/50">
            <Search className="size-4 text-muted-foreground" aria-hidden />
            <input
              type="search"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search name, ID number or section"
              aria-label="Search unpaid"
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
                className="min-h-11 rounded-full border bg-card px-4 text-sm font-semibold aria-pressed:border-primary aria-pressed:bg-primary aria-pressed:text-primary-foreground"
              >
                {l}
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        {open.map((r) => {
          const owed = toCents(r.remaining);
          const paid = toCents(r.paid);
          const name = names?.[r.member_id];
          return (
            <article key={r.id} className="grid content-start gap-3 rounded-2xl border bg-card p-4">
              <div className="flex items-start gap-3">
                {name && (
                  <span aria-hidden className="grid size-10 flex-none place-items-center rounded-xl bg-brand-soft text-sm font-bold text-brand-strong">{initials(name)}</span>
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
                {canDelete && paid === 0 && (
                  <DeleteButton action={deleteObligation.bind(null, r.id)} confirmText="Delete this charge? This can't be undone." />
                )}
              </div>
              <div className="flex items-end justify-between gap-2">
                <div>
                  <p className="text-[26px] leading-none font-extrabold text-owed tabular-nums">{formatPeso(owed)}</p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {paid > 0 ? `${formatPeso(paid)} of ${formatPeso(toCents(r.amount))} paid` : `Charged ${formatDate(r.created_at)}`}
                    {r.due_date && ` · due ${formatDate(r.due_date)}`}
                  </p>
                </div>
              </div>
              {canPay && (
                <PayForm
                  obligationId={r.id}
                  remainingCents={owed}
                  label={`${name ?? "this member"} for ${TYPE_LABEL[r.type] ?? r.type}${r.description ? ` (${r.description})` : ""}`}
                />
              )}
            </article>
          );
        })}
      </div>
      {settled.length > 0 && (
        <List>
          {settled.map((r) => (
            <Row
              key={r.id}
              icon={<IconTile icon={CircleCheck} tone="paid" />}
              title={[names?.[r.member_id], TYPE_LABEL[r.type] ?? r.type].filter(Boolean).join(" · ")}
              sub={["Paid", r.description, `charged ${formatDate(r.created_at)}`].filter(Boolean).join(" · ")}
              end={<span className="font-bold whitespace-nowrap text-paid tabular-nums">{formatPeso(toCents(r.amount))}</span>}
            />
          ))}
        </List>
      )}
      {shown.length === 0 && (
        <p className="rounded-2xl border bg-card px-4 py-8 text-center text-sm text-muted-foreground">
          {rows.length ? "No one matches. Try another name or filter." : names ? "Everyone is paid up. Nice work." : "No fines, dues, or collectibles yet."}
        </p>
      )}
    </div>
  );
}
