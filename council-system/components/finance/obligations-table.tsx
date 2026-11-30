import Link from "next/link";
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

// Rows from the obligation_balances view. memberNames given = show a Member column (finance page).
export function ObligationsTable({
  rows,
  memberNames,
  canPay,
  canDelete,
}: {
  rows: BalanceRow[];
  memberNames?: Map<string, string>;
  canPay: boolean;
  canDelete: boolean;
}) {
  return (
    <div className="overflow-x-auto rounded-lg border">
      <table className="w-full text-sm">
        <thead className="bg-muted text-left">
          <tr>
            <th className="px-3 py-2 font-medium">Date</th>
            {memberNames && <th className="px-3 py-2 font-medium">Member</th>}
            <th className="px-3 py-2 font-medium">Item</th>
            <th className="px-3 py-2 text-right font-medium">Amount</th>
            <th className="px-3 py-2 text-right font-medium">Paid</th>
            <th className="px-3 py-2 text-right font-medium">Balance</th>
            {(canPay || canDelete) && <th className="px-3 py-2" />}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => {
            const remaining = toCents(r.remaining);
            return (
              <tr key={r.id} className="border-t align-top">
                <td className="whitespace-nowrap px-3 py-2">{formatDate(r.created_at)}</td>
                {memberNames && (
                  <td className="px-3 py-2">
                    <Link href={`/members/${r.member_id}`} className="hover:underline">{memberNames.get(r.member_id) ?? "?"}</Link>
                  </td>
                )}
                <td className="px-3 py-2">
                  {TYPE_LABEL[r.type] ?? r.type}
                  {r.description && <span className="text-muted-foreground"> · {r.description}</span>}
                  {r.due_date && <span className="block text-xs text-muted-foreground">Due {formatDate(r.due_date)}</span>}
                </td>
                <td className="px-3 py-2 text-right tabular-nums">{formatPeso(toCents(r.amount))}</td>
                <td className="px-3 py-2 text-right tabular-nums">{formatPeso(toCents(r.paid))}</td>
                <td className={`px-3 py-2 text-right tabular-nums ${remaining > 0 ? "font-medium" : "text-muted-foreground"}`}>
                  {remaining > 0 ? formatPeso(remaining) : "Paid"}
                </td>
                {(canPay || canDelete) && (
                  <td className="px-3 py-1.5">
                    <div className="flex items-center justify-end gap-1">
                      {canPay && remaining > 0 && <PayForm obligationId={r.id} remainingCents={remaining} />}
                      {canDelete && (
                        <DeleteButton action={deleteObligation.bind(null, r.id)} confirmText="Delete this charge? This can't be undone." />
                      )}
                    </div>
                  </td>
                )}
              </tr>
            );
          })}
          {rows.length === 0 && (
            <tr>
              <td colSpan={7} className="px-3 py-6 text-center text-muted-foreground">Nothing here.</td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}
