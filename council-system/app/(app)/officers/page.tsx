import Link from "next/link";
import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { AssignForm } from "@/components/officers/assign-form";
import { Initials, List, Row } from "@/components/dashboard/parts";
import { ActionButton } from "@/components/ui/action-button";
import { PageHeader, Panel } from "@/components/ui/page";
import { UserPlus } from "lucide-react";
import { removeOfficer } from "./actions";

export const instant = false;

type Term = { id: string; position: string; member: { id: string; full_name: string } | null };

export default async function OfficersPage({ searchParams }: PageProps<"/officers">) {
  const { org, role } = await requireRole("admin", "officer", "adviser");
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
  const vacant = org.officer_positions.filter((p) => !sorted.some((t) => t.position === p));
  const holders = new Map<string, string[]>();
  for (const t of sorted) holders.set(t.position, [...(holders.get(t.position) ?? []), t.member?.full_name ?? "?"]);
  const held = Object.fromEntries(sorted.map((t) => [t.member?.id ?? "", t.position]));

  return (
    <div className="mx-auto grid max-w-3xl gap-5">
      <PageHeader title="Officers" sub="Who holds each position, per semester. Officers get the officer pages automatically." />
      <nav className="flex gap-1.5 overflow-x-auto pb-1" aria-label="Semester">
        {(semesters ?? []).map((s) => (
          <Link
            key={s.id}
            href={`/officers?semester=${s.id}`}
            aria-current={s.id === semester.id ? "page" : undefined}
            className="min-h-11 flex-none content-center rounded-full border bg-card px-4 text-sm font-semibold whitespace-nowrap aria-[current=page]:border-primary aria-[current=page]:bg-primary aria-[current=page]:text-primary-foreground"
          >
            {s.name}
            {s.is_active && " · active"}
          </Link>
        ))}
      </nav>

      {isAdmin && (
        <Panel label="Assign an officer" icon={UserPlus}>
          <AssignForm semesterId={semester.id} positions={org.officer_positions} holders={Object.fromEntries(holders)} held={held} members={members ?? []} />
        </Panel>
      )}

      <List empty={`No officers assigned for ${semester.name} yet.`}>
        {sorted.map((t) => (
          <Row
            key={t.id}
            icon={<Initials name={t.member?.full_name ?? "?"} />}
            title={<Link href={`/members/${t.member?.id}`} className="hover:underline">{t.member?.full_name}</Link>}
            sub={t.position}
            end={
              isAdmin && (
                <ActionButton
                  variant="outline"
                  action={removeOfficer.bind(null, t.id)}
                  confirmText={`Remove ${t.member?.full_name ?? "this officer"} as ${t.position}? They lose officer access for ${semester.name}.`}
                >
                  Remove
                </ActionButton>
              )
            }
          />
        ))}
      </List>
      {vacant.length > 0 && (
        <p className="text-sm text-muted-foreground">
          <span className="font-semibold text-foreground">Not filled for {semester.name}:</span> {vacant.join(", ")}
        </p>
      )}
    </div>
  );
}
