import Link from "next/link";
import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { AssignForm } from "@/components/officers/assign-form";
import { Button } from "@/components/ui/button";
import { removeOfficer } from "./actions";

export const instant = false;

type Term = { id: string; position: string; member: { id: string; full_name: string } | null };

export default async function OfficersPage({ searchParams }: PageProps<"/officers">) {
  const { org, role } = await requireRole("admin", "officer");
  const { semester: wanted } = await searchParams;
  const supabase = await createClient();

  const { data: semesters } = await supabase.from("semesters").select("id, name, is_active").order("created_at", { ascending: false });
  const semester = (semesters ?? []).find((s) => s.id === wanted) ?? (semesters ?? []).find((s) => s.is_active) ?? semesters?.[0];
  if (!semester) return <p className="text-muted-foreground">Add a semester first.</p>;

  const [{ data: terms }, { data: members }] = await Promise.all([
    supabase.from("officer_terms").select("id, position, member:members(id, full_name)").eq("semester_id", semester.id),
    supabase.from("members").select("id, full_name, id_number").eq("active", true).order("full_name"),
  ]);
  // Order by the org's position list (its rank order), unknown positions last.
  const rank = (p: string) => (org.officer_positions.indexOf(p) + 1 || 999);
  const sorted = ((terms ?? []) as unknown as Term[]).sort((a, b) => rank(a.position) - rank(b.position));
  const isAdmin = role === "admin";

  return (
    <div className="grid max-w-3xl gap-5">
      <h1 className="text-2xl font-semibold">Officers</h1>
      <nav className="flex flex-wrap gap-2" aria-label="Semester">
        {(semesters ?? []).map((s) => (
          <Link
            key={s.id}
            href={`/officers?semester=${s.id}`}
            aria-current={s.id === semester.id ? "page" : undefined}
            className="rounded-full border px-3 py-1 text-sm aria-[current=page]:bg-primary aria-[current=page]:text-primary-foreground"
          >
            {s.name}
            {s.is_active && " · active"}
          </Link>
        ))}
      </nav>

      {isAdmin && (
        <div className="rounded-lg border p-4">
          <AssignForm semesterId={semester.id} positions={org.officer_positions} members={members ?? []} />
        </div>
      )}

      <ul className="divide-y rounded-lg border">
        {sorted.map((t) => (
          <li key={t.id} className="flex items-center justify-between gap-2 px-4 py-2.5">
            <div>
              <p className="text-sm text-muted-foreground">{t.position}</p>
              <Link href={`/members/${t.member?.id}`} className="font-medium hover:underline">{t.member?.full_name}</Link>
            </div>
            {isAdmin && (
              <form action={removeOfficer.bind(null, t.id)}>
                <Button type="submit" variant="ghost" size="sm">Remove</Button>
              </form>
            )}
          </li>
        ))}
        {sorted.length === 0 && <li className="px-4 py-6 text-center text-sm text-muted-foreground">No officers assigned for {semester.name}.</li>}
      </ul>
    </div>
  );
}
