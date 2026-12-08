import Link from "next/link";
import { requireRole } from "@/lib/auth";
import { describeChange, groupRows, TABLE_LABEL, TABLE_PLURAL } from "@/lib/audit";
import { createClient } from "@/lib/supabase/server";
import { IconTile } from "@/components/dashboard/parts";
import { PageHeader } from "@/components/ui/page";
import { Pencil, Plus, Trash2, type LucideIcon } from "lucide-react";

export const instant = false;

const PAGE = 50;
const when = new Intl.DateTimeFormat("en-PH", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Manila" });
const ACTION = { insert: "added", update: "changed", delete: "deleted" } as Record<string, string>;
const ICON = { insert: Plus, update: Pencil, delete: Trash2 } as Record<string, LucideIcon>;
const toggle = "inline-flex min-h-11 cursor-pointer items-center text-xs font-semibold text-brand-strong";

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
  const [{ data: rows }, { data: people }, { data: members }, { data: events }] = await Promise.all([
    q,
    supabase.from("profiles").select("id, full_name, member:members(full_name)"),
    supabase.from("members").select("id, full_name"),
    supabase.from("events").select("id, name"),
  ]);

  const who = new Map(
    (people ?? []).map((p) => [p.id as string, (p.member as unknown as { full_name: string } | null)?.full_name || p.full_name || "Someone"]),
  );
  const names = {
    member: new Map((members ?? []).map((m) => [m.id as string, m.full_name as string])),
    event: new Map((events ?? []).map((e) => [e.id as string, e.name as string])),
  };
  // ponytail: a bulk action that straddles two pages shows as two groups; fine at 50 rows a page.
  const groups = groupRows((rows ?? []).slice(0, PAGE));
  const hasMore = (rows ?? []).length > PAGE;
  const href = (p: Record<string, string | number>) =>
    "/audit?" + new URLSearchParams(Object.entries({ table, page, ...p }).filter(([, v]) => v !== "" && v !== 0).map(([k, v]) => [k, String(v)]));

  const pill = "inline-flex min-h-11 flex-none items-center rounded-full border bg-card px-4 text-sm font-semibold whitespace-nowrap aria-[current=page]:border-primary aria-[current=page]:bg-primary aria-[current=page]:text-primary-foreground";
  const pager = "inline-flex min-h-11 items-center hover:underline";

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
        {groups.map((g) => {
          const r = g[0]!;
          const actor = r.actor_id ? who.get(r.actor_id) ?? "Someone" : "System";
          const verb = ACTION[r.action] ?? r.action;
          const items = g.map((x) => ({ id: x.id, ...describeChange(x.action, x.before, x.after, names) }));
          const one = items[0]!;
          return (
            <div key={r.id} className="flex gap-3 px-4 py-3">
              <IconTile icon={ICON[r.action] ?? Pencil} tone={r.action === "delete" ? "owed" : r.action === "insert" ? "paid" : "brand"} />
              <div className="grid min-w-0 flex-1 gap-0.5">
                <p>
                  <strong>{actor}</strong> {verb}{" "}
                  {g.length > 1 ? `${g.length} ${TABLE_PLURAL[r.table_name] ?? r.table_name}` : (TABLE_LABEL[r.table_name] ?? r.table_name).toLowerCase()}
                  {g.length === 1 && one.label && <span className="text-muted-foreground"> · {one.label}</span>}
                </p>
                <p className="text-xs text-muted-foreground">{when.format(new Date(r.created_at))}</p>
                {g.length > 1 ? (
                  <details>
                    <summary className={toggle}>Show all {g.length}</summary>
                    <ul className="grid gap-0.5 text-xs">
                      {items.map((x) => <li key={x.id} className="break-words">{x.label || "—"}</li>)}
                    </ul>
                  </details>
                ) : (
                  one.changes.length > 0 && (
                    <details>
                      <summary className={toggle}>Details ({one.changes.length})</summary>
                      <table className="text-xs">
                        <tbody>
                          {one.changes.map((c) => (
                            <tr key={c.field}>
                              <td className="pr-3 align-top whitespace-nowrap text-muted-foreground">{c.field}</td>
                              {r.action === "update" ? (
                                <td className="break-words">
                                  <span className="line-through opacity-60">{c.from}</span> → {c.to}
                                </td>
                              ) : (
                                <td className="break-words">{c.to || c.from}</td>
                              )}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </details>
                  )
                )}
              </div>
            </div>
          );
        })}
        {groups.length === 0 && <p className="px-4 py-5 text-center text-muted-foreground">Nothing logged yet.</p>}
      </div>

      <div className="flex justify-between text-sm font-semibold text-brand-strong">
        {page > 0 ? <Link href={href({ page: page - 1 })} className={pager}>← Newer</Link> : <span />}
        {hasMore && <Link href={href({ page: page + 1 })} className={pager}>Older →</Link>}
      </div>
    </div>
  );
}
