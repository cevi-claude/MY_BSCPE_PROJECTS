import Link from "next/link";
import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { AssignForm } from "@/components/officers/assign-form";
import { Initials, List, Row, Section } from "@/components/dashboard/parts";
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
  // One seat per position in rank order (a position with two holders gets two seats), then the empty ones.
  const seats = [
    ...sorted.map((t) => ({ key: t.id, position: t.position, member: t.member })),
    ...vacant.map((p) => ({ key: `vacant-${p}`, position: p, member: null })),
  ].sort((a, b) => rank(a.position) - rank(b.position));

  return (
    <div className="mx-auto grid max-w-4xl gap-5">
      <PageHeader
        title="Officers"
        sub="Officers are seated per semester from the council's position list, and get the officer pages automatically."
        actions={isAdmin && (
          <Panel label="Assign officer" icon={UserPlus} wide={false}>
            <AssignForm semesterId={semester.id} positions={org.officer_positions} firstOpen={vacant[0]} holders={Object.fromEntries(holders)} held={held} members={members ?? []} />
          </Panel>
        )}
      />
      <nav className="flex flex-wrap gap-2" aria-label="Semester">
        <SemesterChips
          path="/officers"
          semesters={(semesters ?? []).map((s) => ({ id: s.id, name: s.is_active ? `${s.name} · active` : s.name }))}
          current={semester.id}
        />
      </nav>
      {!semester.is_active && (
        <p className="rounded-tile bg-warn-soft px-4 py-3 text-sm text-ink-2">
          <span className="font-semibold text-foreground">Not the active semester.</span> These officers get officer access when it&apos;s made
          active on <Link href="/semesters" className="-my-3 inline-flex min-h-11 items-center font-semibold text-brand-strong">Semesters</Link>.
        </p>
      )}

      <section className="grid gap-4 rounded-card bg-card p-5 shadow-card">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="font-serif text-[19px] font-bold">The council, {semester.name}</h2>
          {vacant.length > 0 && <p className="text-[13px] font-bold text-owed">{vacant.length} vacant</p>}
        </div>
        {seats.length ? (
          <ul className="grid grid-cols-[repeat(auto-fill,minmax(84px,1fr))] gap-x-2 gap-y-4">
            {seats.map((x) => (
              <li key={x.key}>
                {x.member ? (
                  <Link href={`/members/${x.member.id}`} className="flex flex-col items-center gap-1.5 rounded-tile py-1 text-center hover:bg-muted">
                    <span className="grid size-[52px] place-items-center rounded-full border-2 border-transparent bg-brand-soft text-[15px] font-bold text-brand-strong">
                      {x.member.full_name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join("")}
                    </span>
                    <span className="text-[13px] leading-tight font-semibold">{x.member.full_name}</span>
                    <span className="text-[11px] text-muted-foreground">{x.position}</span>
                  </Link>
                ) : (
                  <div className="flex flex-col items-center gap-1.5 py-1 text-center">
                    <span aria-hidden className="size-[52px] rounded-full border-2 border-dashed border-input" />
                    <span className="text-[13px] leading-tight font-semibold text-faint">Vacant</span>
                    <span className="text-[11px] text-muted-foreground">{x.position}</span>
                  </div>
                )}
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-muted-foreground">No positions set up yet. Add them in Settings.</p>
        )}
      </section>

      {isAdmin && sorted.length > 0 && (
      <Section title="Change officers">
      <List>
        {sorted.map((t) => (
          <Row
            key={t.id}
            icon={<Initials name={t.member?.full_name ?? "?"} />}
            title={<Link href={`/members/${t.member?.id}`} className="-my-3 inline-flex min-h-11 items-center hover:underline">{t.member?.full_name}</Link>}
            sub={t.position}
            end={
              (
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
      </Section>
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
