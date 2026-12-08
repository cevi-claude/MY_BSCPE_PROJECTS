import Link from "next/link";
import { requireRole } from "@/lib/auth";
import { describeChange, TABLE_LABEL } from "@/lib/audit";
import { createClient } from "@/lib/supabase/server";
import { IconTile } from "@/components/dashboard/parts";
import { PageHeader } from "@/components/ui/page";
import { Pencil, Plus, Trash2, type LucideIcon } from "lucide-react";

export const instant = false;

const PAGE = 50;
const when = new Intl.DateTimeFormat("en-PH", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Manila" });
const ACTION = { insert: "added", update: "changed", delete: "deleted" } as Record<string, string>;
const ICON = { insert: Plus, update: Pencil, delete: Trash2 } as Record<string, LucideIcon>;

// Read-only. Rows are written by DB triggers on every money, event, attendance, and resolution change.
export default async function AuditPage({ searchParams }: PageProps<"/audit">) {
  await requireRole("admin", "officer", "adviser");
  const sp = await searchParams;
  const table = typeof sp.table === "string" && sp.table in TABLE_LABEL ? sp.table : "";
  const page = Math.max(0, Number(sp.page) || 0);
  const supabase = await createClient();

  let q = supabase
    .from("audit_log")
    .select("id, created_at, actor_id, action, table_name, before, after")
    .order("created_at", { ascending: false })
    .range(page * PAGE, page * PAGE + PAGE);
  if (table) q = q.eq("table_name", table);
  const [{ data: rows }, { data: people }] = await Promise.all([q, supabase.from("profiles").select("id, full_name")]);

  const who = new Map((people ?? []).map((p) => [p.id as string, (p.full_name as string) || "Someone"]));
  const list = (rows ?? []).slice(0, PAGE);
  const hasMore = (rows ?? []).length > PAGE;
  const href = (p: Record<string, string | number>) =>
    "/audit?" + new URLSearchParams(Object.entries({ table, page, ...p }).filter(([, v]) => v !== "" && v !== 0).map(([k, v]) => [k, String(v)]));

  const pill = "min-h-10 flex-none content-center rounded-full border bg-card px-4 text-sm font-semibold whitespace-nowrap aria-[current=page]:border-primary aria-[current=page]:bg-primary aria-[current=page]:text-primary-foreground";

  return (
    <div className="mx-auto grid max-w-3xl gap-5">
      <PageHeader title="Audit log" sub="Every change to money, events, attendance, and resolutions. Read-only." />
      <nav className="flex gap-1.5 overflow-x-auto pb-1" aria-label="Filter">
        {[["", "All"], ...Object.entries(TABLE_LABEL)].map(([k, label]) => (
          <Link key={k} href={href({ table: k, page: 0 })} aria-current={k === table ? "page" : undefined} className={pill}>
            {label}
          </Link>
        ))}
      </nav>

      <div className="divide-y overflow-hidden rounded-2xl border bg-card text-sm">
        {list.map((r) => {
          const d = describeChange(r.action, r.before, r.after);
          return (
            <div key={r.id} className="flex gap-3 px-4 py-3">
              <IconTile icon={ICON[r.action] ?? Pencil} tone={r.action === "delete" ? "owed" : r.action === "insert" ? "paid" : "brand"} />
              <div className="grid min-w-0 flex-1 gap-0.5">
                <p>
                  <strong>{r.actor_id ? who.get(r.actor_id) ?? "Someone" : "System"}</strong> {ACTION[r.action] ?? r.action}{" "}
                  {(TABLE_LABEL[r.table_name] ?? r.table_name).toLowerCase()}
                  {d.label && <span className="text-muted-foreground"> · {d.label}</span>}
                </p>
                <p className="text-xs text-muted-foreground">{when.format(new Date(r.created_at))}</p>
                {d.changes.length > 0 && (
                  <details>
                    <summary className="cursor-pointer text-xs font-semibold text-brand-strong">Details ({d.changes.length})</summary>
                    <table className="mt-1 text-xs">
                      <tbody>
                        {d.changes.map((c) => (
                          <tr key={c.field}>
                            <td className="pr-3 align-top text-muted-foreground">{c.field}</td>
                            {r.action === "update" ? (
                              <td className="break-all">
                                <span className="line-through opacity-60">{c.from}</span> → {c.to}
                              </td>
                            ) : (
                              <td className="break-all">{c.to || c.from}</td>
                            )}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </details>
                )}
              </div>
            </div>
          );
        })}
        {list.length === 0 && <p className="px-4 py-5 text-center text-muted-foreground">Nothing logged yet.</p>}
      </div>

      <div className="flex justify-between text-sm font-semibold text-brand-strong">
        {page > 0 ? <Link href={href({ page: page - 1 })} className="hover:underline">← Newer</Link> : <span />}
        {hasMore && <Link href={href({ page: page + 1 })} className="hover:underline">Older →</Link>}
      </div>
    </div>
  );
}
