import { requireRole } from "@/lib/auth";
import { formatDate, formatPeso, toCents } from "@/lib/format";
import { NO_SEMESTER, todayManila } from "@/lib/form";
import { createClient } from "@/lib/supabase/server";
import { DeleteButton } from "@/components/finance/delete-button";
import { ExpenseForm } from "@/components/expenses/expense-form";
import { deleteExpense } from "./actions";

export const instant = false;

export default async function ExpensesPage() {
  const { role } = await requireRole("admin", "officer");
  const supabase = await createClient();
  const { data: semester } = await supabase.from("semesters").select("id, name").eq("is_active", true).maybeSingle();
  const { data: expenses } = await supabase
    .from("expenses")
    .select("id, amount, description, date, receipt_path")
    .eq("semester_id", semester?.id ?? NO_SEMESTER)
    .order("date", { ascending: false });

  // Receipts bucket is private: hand out short-lived links.
  const paths = (expenses ?? []).map((e) => e.receipt_path).filter(Boolean) as string[];
  const { data: signed } = paths.length
    ? await supabase.storage.from("receipts").createSignedUrls(paths, 60 * 60)
    : { data: [] };
  const urlFor = new Map((signed ?? []).map((s) => [s.path, s.signedUrl]));
  const total = (expenses ?? []).reduce((s, e) => s + toCents(e.amount), 0);

  return (
    <div className="grid max-w-4xl gap-6">
      <div>
        <h1 className="text-2xl font-semibold">Expenses</h1>
        <p className="text-sm text-muted-foreground">{semester?.name ?? "No active semester"}</p>
      </div>
      <div className="rounded-lg border p-4">
        <ExpenseForm today={todayManila()} />
      </div>
      <section className="grid gap-2">
        <div className="flex items-baseline justify-between">
          <h2 className="font-semibold">This semester</h2>
          <p className="text-sm text-muted-foreground">{formatPeso(total)} total</p>
        </div>
        <ul className="divide-y rounded-lg border text-sm">
          {(expenses ?? []).map((e) => (
            <li key={e.id} className="flex items-center justify-between gap-3 px-3 py-2">
              <div className="min-w-0">
                <p className="truncate">{e.description}</p>
                <p className="text-xs text-muted-foreground">
                  {formatDate(e.date)}
                  {e.receipt_path && urlFor.get(e.receipt_path) && (
                    <>
                      {" · "}
                      <a href={urlFor.get(e.receipt_path)!} target="_blank" rel="noreferrer" className="underline underline-offset-2">
                        Receipt
                      </a>
                    </>
                  )}
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-1">
                <span className="tabular-nums">{formatPeso(toCents(e.amount))}</span>
                {role === "admin" && <DeleteButton action={deleteExpense.bind(null, e.id)} confirmText="Delete this expense? This can't be undone." />}
              </div>
            </li>
          ))}
          {!expenses?.length && <li className="px-3 py-6 text-center text-muted-foreground">No expenses this semester.</li>}
        </ul>
      </section>
    </div>
  );
}
