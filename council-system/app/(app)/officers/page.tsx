import Link from "next/link";
import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { AssignForm } from "@/components/officers/assign-form";
import { Initials, List, Row } from "@/components/dashboard/parts";
import { SemesterChips } from "@/components/reports/semester-chips";
import { ActionButton } from "@/components/ui/action-button";
import { PageHeader, Panel } from "@/components/ui/page";
import { UserPlus } from "lucide-react";
import { copyOfficers, removeOfficer } from "./actions";

export const instant = false;

type Term = { id: string; position: string; member: { id: string; full_name: string } | null };

export default async function OfficersPage({ searchParams }: PageProps<"/officers">) {
  const { org, role } = await requireRole("admin", "officer", "adviser");
  const { semester: wanted } = await searchParams;
  const supabase = await createClient();

  const { data: semesters } = await supabase.from("semesters").select("id, name, is_active").order("created_at", { ascending: false });
  const semester = (semesters ?? []).find((s) => s.id === wanted) ?? (semesters ?? []).find((s) => s.is_active) ?? semesters?.[0];
  if (!semester) return <p className="text-muted-foreground">Add a semester first.</p>;

  const [{ data: terms }, { data: members }, { data: allTerms }] = await Promise.all([
    supabase.from("officer_terms").select("id, position, member:members(id, full_name)").eq("semester_id", semester.id),
    supabase.from("members").select("id, full_name, id_number").eq("active", true).order("full_name"),
    supabase.from("officer_terms").select("semester_id"),
  ]);
  // Order by the org's position list (its rank order), unknown positions last.
  const rank = (p: string) => (org.officer_positions.indexOf(p) + 1 || 999);
  const sorted = ((terms ?? []) as unknown as Term[]).sort((a, b) => rank(a.position) - rank(b.position));
  const isAdmin = role === "admin";
  const vacant = org.officer_positions.filter((p) => !sorted.some((t) => t.position === p));
  const holders = new Map<string, string[]>();
  for (const t of sorted) holders.set(t.position, [...(holders.get(t.position) ?? []), t.member?.full_name ?? "?"]);
  const held = Object.fromEntries(sorted.map((t) => [t.member?.id ?? "", t.position]));
  // Other semesters that have officers to copy from, while this one has empty positions.
  const termCount = new Map<string, number>();
  for (const t of allTerms ?? []) termCount.set(t.semester_id, (termCount.get(t.semester_id) ?? 0) + 1);
  const sources = vacant.length ? (semesters ?? []).filter((s) => s.id !== semester.id && termCount.get(s.id)) : [];

  return (
    <div className="mx-auto grid max-w-3xl gap-5">
      <PageHeader title="Officers" sub="Who holds each position, per semester. Officers get the officer pages automatically." />
      <nav className="flex flex-wrap gap-2" aria-label="Semester">
        <SemesterChips
          path="/officers"
          semesters={(semesters ?? []).map((s) => ({ id: s.id, name: s.is_active ? `${s.name} · active` : s.name }))}
          current={semester.id}
        />
      </nav>
      {!semester.is_active && (
        <p className="rounded-2xl border bg-card px-4 py-3 text-sm text-muted-foreground">
          <span className="font-semibold text-foreground">Not the active semester.</span> These officers get officer access when it&apos;s made
          active on <Link href="/semesters" className="-my-3 inline-flex min-h-11 items-center font-semibold text-brand-strong">Semesters</Link>.
        </p>
      )}

      {isAdmin && (
        <Panel label="Assign an officer" icon={UserPlus}>
          <AssignForm semesterId={semester.id} positions={org.officer_positions} firstOpen={vacant[0]} holders={Object.fromEntries(holders)} held={held} members={members ?? []} />
        </Panel>
      )}

      <List empty={`No officers assigned for ${semester.name} yet.`}>
        {sorted.map((t) => (
          <Row
            key={t.id}
            icon={<Initials name={t.member?.full_name ?? "?"} />}
            title={<Link href={`/members/${t.member?.id}`} className="-my-3 inline-flex min-h-11 items-center hover:underline">{t.member?.full_name}</Link>}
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
      {isAdmin &&
        sources.map((s) => (
          <ActionButton
            key={s.id}
            variant="outline"
            action={copyOfficers.bind(null, s.id, semester.id)}
            confirmText={`Copy officers from ${s.name} into ${semester.name}? Each keeps the same position. Positions already filled here, people who already hold one here, and inactive members are skipped.`}
          >
            Copy officers from {s.name}
          </ActionButton>
        ))}
    </div>
  );
}
