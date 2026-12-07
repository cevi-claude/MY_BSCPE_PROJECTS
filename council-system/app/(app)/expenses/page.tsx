import { requireRole } from "@/lib/auth";
import { formatDate, formatPeso, toCents } from "@/lib/format";
import { NO_SEMESTER, todayManila } from "@/lib/form";
import { createClient } from "@/lib/supabase/server";
import { DeleteButton } from "@/components/finance/delete-button";
import { ExpenseForm } from "@/components/expenses/expense-form";
import { deleteExpense } from "./actions";
import { IconTile, List, Row } from "@/components/dashboard/parts";
import { PageHeader, Panel } from "@/components/ui/page";
import { ArrowUpRight, Paperclip, Plus } from "lucide-react";

export const instant = false;

export default async function ExpensesPage() {
  const { role, semester } = await requireRole("admin", "officer");
  const supabase = await createClient();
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
    <div className="mx-auto grid max-w-4xl gap-5">
      <PageHeader
        back={{ href: "/finance", label: "Finance" }}
        title="Expenses"
        sub={<>{semester?.name ?? "No active semester"} · <b className="text-foreground tabular-nums">{formatPeso(total)}</b> spent</>}
      />
      <Panel label="Add an expense" icon={Plus}>
        <ExpenseForm today={todayManila()} />
      </Panel>
      <List empty="No expenses this semester.">
        {(expenses ?? []).map((e) => {
          const receipt = e.receipt_path ? urlFor.get(e.receipt_path) : null;
          return (
            <Row
              key={e.id}
              icon={<IconTile icon={ArrowUpRight} tone="owed" />}
              title={e.description}
              sub={
                <>
                  {formatDate(e.date)}
                  {receipt && (
                    <>
                      {" · "}
                      <a href={receipt} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 font-semibold text-brand-strong hover:underline">
                        <Paperclip className="size-3.5" aria-hidden />Receipt
                      </a>
                    </>
                  )}
                </>
              }
              end={
                <span className="flex items-center gap-1">
                  <span className="font-bold whitespace-nowrap tabular-nums">−{formatPeso(toCents(e.amount))}</span>
                  {role === "admin" && <DeleteButton action={deleteExpense.bind(null, e.id)} confirmText="Delete this expense? This can't be undone." />}
                </span>
              }
            />
          );
        })}
      </List>
    </div>
  );
}
