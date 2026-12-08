import { requireRole } from "@/lib/auth";
import { formatDate, formatPeso, toCents } from "@/lib/format";
import { NO_SEMESTER, todayManila } from "@/lib/form";
import { createClient } from "@/lib/supabase/server";
import { DeleteButton } from "@/components/finance/delete-button";
import { ExpenseForm } from "@/components/expenses/expense-form";
import { SemesterChips } from "@/components/reports/semester-chips";
import { resolutionNo } from "@/lib/resolutions";
import { ActionButton } from "@/components/ui/action-button";
import { certifyExpense, deleteExpense } from "./actions";
import { Chip, IconTile, List, Row } from "@/components/dashboard/parts";
import { PageHeader, Panel } from "@/components/ui/page";
import { ArrowUpRight, Paperclip, Plus } from "lucide-react";

export const instant = false;

type Recorder = { full_name: string | null; member: { full_name: string } | null } | null;

export default async function ExpensesPage({ searchParams }: PageProps<"/expenses">) {
  const { role, semester: active, user } = await requireRole("admin", "officer", "adviser");
  const { semester: wanted } = await searchParams;
  const semId = (typeof wanted === "string" && wanted) || active?.id || NO_SEMESTER;
  const supabase = await createClient();
  const [{ data: semesters }, { data: expenses }, { data: auditor }, { data: resolutions }] = await Promise.all([
    supabase.from("semesters").select("id, name").order("created_at", { ascending: false }),
    supabase
      .from("expenses")
      .select("id, amount, description, date, receipt_path, recorded_by, certified_at, resolution_id, resolution:resolutions(number, series_year), recorder:profiles!expenses_recorded_by_fkey(full_name, member:members(full_name))")
      .eq("semester_id", semId)
      .order("date", { ascending: false }),
    supabase.rpc("is_auditor"),
    supabase.from("resolutions").select("id, number, series_year, title").eq("status", "approved")
      .order("series_year", { ascending: false }).order("number", { ascending: false }).limit(100),
  ]);

  // Receipts bucket is private: hand out short-lived links.
  const paths = (expenses ?? []).map((e) => e.receipt_path).filter(Boolean) as string[];
  const { data: signed } = paths.length
    ? await supabase.storage.from("receipts").createSignedUrls(paths, 60 * 60)
    : { data: [] };
  const urlFor = new Map((signed ?? []).map((s) => [s.path, s.signedUrl]));
  const total = (expenses ?? []).reduce((s, e) => s + toCents(e.amount), 0);
  const semester = (semesters ?? []).find((s) => s.id === semId);
  const canEdit = role !== "adviser";
  const resolutionOptions = (resolutions ?? []).map((r) => ({ id: r.id, label: `No. ${String(r.number).padStart(3, "0")}-${r.series_year} · ${r.title}` }));

  return (
    <div className="mx-auto grid max-w-4xl gap-5">
      <PageHeader
        back={{ href: "/finance", label: "Finance" }}
        title="Expenses"
        sub={<>{semester?.name ?? "No active semester"} · <b className="text-foreground tabular-nums">{formatPeso(total)}</b> spent</>}
      />
      {(semesters ?? []).length > 1 && (
        <nav className="flex flex-wrap gap-2" aria-label="Semester">
          <SemesterChips path="/expenses" semesters={semesters ?? []} current={semId} />
        </nav>
      )}
      {canEdit && semId === active?.id && <Panel label="Add an expense" icon={Plus}>
        <ExpenseForm today={todayManila()} resolutions={resolutionOptions} />
      </Panel>}
      <List empty="No expenses in this semester.">
        {(expenses ?? []).map((e) => {
          const receipt = e.receipt_path ? urlFor.get(e.receipt_path) : null;
          const res = e.resolution as unknown as { number: number; series_year: number } | null;
          const certified = !!e.certified_at;
          const canCertify = !certified && !!auditor && e.recorded_by !== user.id;
          const rec = e.recorder as unknown as Recorder;
          const by = rec?.member?.full_name ?? rec?.full_name;
          return (
            <div key={e.id}>
              <Row
                icon={<IconTile icon={ArrowUpRight} tone="owed" />}
                title={e.description}
                sub={[formatDate(e.date), by && `by ${by}`].filter(Boolean).join(" · ")}
                end={
                  <span className="flex items-center gap-1">
                    <span className="font-bold whitespace-nowrap tabular-nums">−{formatPeso(toCents(e.amount))}</span>
                    {role === "admin" && !certified && <DeleteButton action={deleteExpense.bind(null, e.id)} confirmText="Delete this expense? This can't be undone." />}
                  </span>
                }
              />
              <div className="-mt-1 flex flex-wrap items-center gap-2 px-4 pb-3 pl-17 text-sm">
                {certified ? <Chip tone="paid">Certified</Chip> : <Chip tone="muted">Not certified</Chip>}
                {res ? <Chip tone="brand">{resolutionNo(res.number, res.series_year).replace("Resolution ", "Res. ")}</Chip> : <Chip tone="muted">No resolution</Chip>}
                {!e.receipt_path && <Chip tone="owed">No receipt</Chip>}
                {receipt && (
                  <a href={receipt} target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center gap-1 font-semibold text-brand-strong hover:underline">
                    <Paperclip className="size-3.5" aria-hidden />Receipt
                  </a>
                )}
                {canCertify && (
                  <ActionButton action={certifyExpense.bind(null, e.id, true)} variant="outline" confirmText={`${e.receipt_path ? "" : "No receipt is attached. "}Certify that "${e.description}" (${formatPeso(toCents(e.amount))}) is a correct, legitimate expense?`}>
                    Certify
                  </ActionButton>
                )}
                {!certified && canEdit && (
                  <details className="group w-full">
                    <summary className="inline-flex min-h-11 cursor-pointer list-none items-center font-semibold text-brand-strong [&::-webkit-details-marker]:hidden">
                      <span className="group-open:hidden">Edit</span><span className="hidden group-open:inline">Close edit</span>
                    </summary>
                    <div className="mt-2 rounded-2xl border bg-surface p-4">
                      <ExpenseForm
                        today={todayManila()}
                        resolutions={resolutionOptions}
                        expense={{ id: e.id, amount: e.amount, date: e.date, description: e.description, resolution_id: e.resolution_id, hasReceipt: !!e.receipt_path }}
                      />
                    </div>
                  </details>
                )}
                {certified && role === "admin" && (
                  <ActionButton action={certifyExpense.bind(null, e.id, false)} variant="outline" confirmText="Remove the Auditor's certification so this expense can be changed or deleted?">
                    Un-certify
                  </ActionButton>
                )}
              </div>
            </div>
          );
        })}
      </List>
    </div>
  );
}
