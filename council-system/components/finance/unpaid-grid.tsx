"use client";

import Link from "next/link";
import { useState } from "react";
import { SearchField } from "@/components/ui/search-field";
import { CountUp } from "@/components/ui/count-up";
import { formatPeso } from "@/lib/format";
import { RecordPayment, type Charge } from "./record-payment";

export type Debtor = { id: string; name: string; meta: string; search: string; charges: Charge[] };

const initials = (n: string) => n.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join("") || "?";

// One card per member who owes: total in red, their first charges as chips, one "Record ₱X".
// Search runs in the browser (name, ID number or section).
// ponytail: filters in the browser. Fine for a council (hundreds); move to server queries past ~5k.
export function UnpaidGrid({ debtors, canPay, nextOr }: { debtors: Debtor[]; canPay: boolean; nextOr: string }) {
  const [q, setQ] = useState("");
  const needle = q.trim().toLowerCase();
  const shown = debtors.filter((d) => !needle || d.search.toLowerCase().includes(needle));
  const total = debtors.reduce((s, d) => s + d.charges.reduce((t, c) => t + c.cents, 0), 0);

  return (
    <div className="grid gap-3">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <SearchField value={q} onChange={setQ} placeholder="Search name, ID number or section" label="Search unpaid" className="basis-full sm:basis-0 sm:flex-1" />
        <p className="text-sm font-bold text-owed tabular-nums">
          <CountUp cents={total} /> unpaid
        </p>
      </div>
      <div className="grid gap-3 sm:grid-cols-[repeat(auto-fill,minmax(300px,1fr))]">
        {shown.map((d) => {
          const sum = d.charges.reduce((t, c) => t + c.cents, 0);
          return (
            <article key={d.id} className="flex flex-col gap-3 rounded-[22px] bg-card px-[18px] py-4 shadow-card">
              <div className="flex items-center gap-3">
                <span aria-hidden className="grid size-10 flex-none place-items-center rounded-full bg-brand-soft text-[13px] font-bold text-brand-strong">{initials(d.name)}</span>
                <div className="min-w-0 flex-1">
                  <Link href={`/members/${d.id}`} className="block truncate text-[15px] font-bold hover:underline">{d.name}</Link>
                  {d.meta && <p className="truncate text-[13px] text-muted-foreground">{d.meta}</p>}
                </div>
                <span className="text-[17px] font-extrabold whitespace-nowrap text-owed tabular-nums">{formatPeso(sum)}</span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {d.charges.slice(0, 3).map((c) => (
                  <span key={c.id} className="max-w-full truncate rounded-full bg-muted px-2.5 py-1 text-xs font-semibold text-ink-2">
                    {c.label} · {formatPeso(c.cents)}
                  </span>
                ))}
                {d.charges.length > 3 && (
                  <span className="rounded-full bg-muted px-2.5 py-1 text-xs font-semibold text-ink-2">+{d.charges.length - 3} more</span>
                )}
              </div>
              {canPay && (
                <RecordPayment
                  member={{ id: d.id, name: d.name, meta: d.meta }}
                  charges={d.charges}
                  nextOr={nextOr}
                  label={`Record ${formatPeso(sum)}`}
                  className="mt-auto h-11 rounded-[14px] bg-primary text-sm font-bold text-primary-foreground"
                />
              )}
            </article>
          );
        })}
      </div>
      {shown.length === 0 && (
        <p className="rounded-[22px] bg-card px-4 py-7 text-center text-[15px] text-muted-foreground shadow-card">
          {debtors.length ? "No unpaid charges match. Try a different name, ID or section." : "Everyone is paid up. Nice work."}
        </p>
      )}
    </div>
  );
}
