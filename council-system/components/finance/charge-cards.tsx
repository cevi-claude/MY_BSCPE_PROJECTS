import { CircleCheck } from "lucide-react";
import { IconTile, List, Row } from "@/components/dashboard/parts";
import { deleteObligation } from "@/app/(app)/finance/actions";
import { formatDate, formatPeso, toCents, TYPE_LABEL } from "@/lib/format";
import { DeleteButton } from "./delete-button";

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

// A member's ledger: unpaid charges as cards (amount owed in red), settled ones as rows below.
// Payments are recorded with the page's Record payment sheet, not per card.
export function ChargeCards({ rows, canDelete }: { rows: BalanceRow[]; canDelete: boolean }) {
  const open = rows.filter((r) => toCents(r.remaining) > 0);
  const settled = rows.filter((r) => toCents(r.remaining) <= 0);
  if (!rows.length)
    return <p className="rounded-[22px] bg-card px-4 py-7 text-center text-[15px] text-muted-foreground shadow-card">No fines, dues, or collectibles yet.</p>;

  return (
    <div className="grid gap-3">
      {open.length > 0 && (
        <div className="grid gap-3 sm:grid-cols-[repeat(auto-fill,minmax(260px,1fr))]">
          {open.map((r) => {
            const paid = toCents(r.paid);
            return (
              <article key={r.id} className="grid content-start gap-2 rounded-[22px] bg-card px-[18px] py-4 shadow-card">
                <div className="flex items-start gap-2">
                  <div className="min-w-0 flex-1">
                    <p className="text-[15px] font-bold">{TYPE_LABEL[r.type] ?? r.type}</p>
                    {r.description && <p className="text-[13px] text-muted-foreground">{r.description}</p>}
                  </div>
                  {canDelete && paid === 0 && (
                    <DeleteButton action={deleteObligation.bind(null, r.id)} confirmText="Delete this charge? This can't be undone." />
                  )}
                </div>
                <p className="text-[26px] leading-none font-extrabold text-owed tabular-nums">{formatPeso(toCents(r.remaining))}</p>
                <p className="text-xs text-muted-foreground">
                  {paid > 0 ? `${formatPeso(paid)} of ${formatPeso(toCents(r.amount))} paid` : `Charged ${formatDate(r.created_at)}`}
                  {r.due_date && ` · due ${formatDate(r.due_date)}`}
                </p>
              </article>
            );
          })}
        </div>
      )}
      {settled.length > 0 && (
        <List>
          {settled.map((r) => (
            <Row
              key={r.id}
              icon={<IconTile icon={CircleCheck} tone="paid" />}
              title={TYPE_LABEL[r.type] ?? r.type}
              sub={["Paid", r.description, `charged ${formatDate(r.created_at)}`].filter(Boolean).join(" · ")}
              end={<span className="font-bold whitespace-nowrap text-paid tabular-nums">{formatPeso(toCents(r.amount))}</span>}
            />
          ))}
        </List>
      )}
    </div>
  );
}
