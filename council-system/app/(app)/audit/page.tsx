import Link from "next/link";
import { requireRole } from "@/lib/auth";
import { describeChange, TABLE_LABEL } from "@/lib/audit";
import { createClient } from "@/lib/supabase/server";

export const instant = false;

const PAGE = 50;
const when = new Intl.DateTimeFormat("en-PH", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Manila" });
const ACTION = { insert: "added", update: "changed", delete: "deleted" } as Record<string, string>;

// Read-only. Rows are written by DB triggers on every money, event, attendance, and resolution change.
export default async function AuditPage({ searchParams }: PageProps<"/audit">) {
  await requireRole("admin", "officer");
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

  return (
    <div className="grid max-w-4xl gap-5">
      <div>
        <h1 className="text-2xl font-semibold">Audit log</h1>
        <p className="text-sm text-muted-foreground">Every change to money, events, attendance, and resolutions. Read-only.</p>
      </div>
      <nav className="flex flex-wrap gap-2 text-sm" aria-label="Filter">
        {[["", "All"], ...Object.entries(TABLE_LABEL)].map(([k, label]) => (
          <Link
            key={k}
            href={href({ table: k, page: 0 })}
            aria-current={k === table ? "page" : undefined}
            className="rounded-full border px-3 py-0.5 aria-[current=page]:bg-primary aria-[current=page]:text-primary-foreground"
          >
            {label}
          </Link>
        ))}
      </nav>

      <ul className="divide-y rounded-lg border text-sm">
        {list.map((r) => {
          const d = describeChange(r.action, r.before, r.after);
          return (
            <li key={r.id} className="grid gap-1 px-4 py-2.5">
              <p>
                <strong>{r.actor_id ? who.get(r.actor_id) ?? "Someone" : "System"}</strong> {ACTION[r.action] ?? r.action}{" "}
                {(TABLE_LABEL[r.table_name] ?? r.table_name).toLowerCase()}
                {d.label && <span className="text-muted-foreground"> · {d.label}</span>}
                <span className="float-right text-xs text-muted-foreground">{when.format(new Date(r.created_at))}</span>
              </p>
              {d.changes.length > 0 && (
                <details>
                  <summary className="cursor-pointer text-xs text-muted-foreground">Details ({d.changes.length})</summary>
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
            </li>
          );
        })}
        {list.length === 0 && <li className="px-4 py-6 text-center text-muted-foreground">Nothing logged yet.</li>}
      </ul>

      <div className="flex justify-between text-sm">
        {page > 0 ? <Link href={href({ page: page - 1 })} className="hover:underline">← Newer</Link> : <span />}
        {hasMore && <Link href={href({ page: page + 1 })} className="hover:underline">Older →</Link>}
      </div>
    </div>
  );
}
