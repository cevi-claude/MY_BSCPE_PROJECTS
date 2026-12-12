import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { NO_SEMESTER, notNone } from "@/lib/form";
import { toCents } from "@/lib/format";
import { MemberForm } from "@/components/members/member-form";
import { MemberTable } from "@/components/members/member-table";
import { ExportButtons } from "@/components/reports/export-buttons";
import { LinkButton, PageHeader, Panel } from "@/components/ui/page";
import { Upload, UserPlus } from "lucide-react";

export const instant = false;

export default async function MembersPage() {
  const { org, semester, role } = await requireRole("admin", "officer", "adviser");
  const supabase = await createClient();
  const [{ data: members }, { data: owing }, { data: accounts }, { data: terms }] = await Promise.all([
    supabase.from("members").select("id, id_number, full_name, section, year_level, email, active").order("full_name"),
    supabase.from("obligation_balances").select("member_id, remaining").gt("remaining", 0),
    supabase.from("profiles").select("member_id").not("member_id", "is", null),
    supabase.from("officer_terms").select("member_id, position").eq("semester_id", semester?.id ?? NO_SEMESTER),
  ]);
  const owed = new Map<string, number>();
  for (const o of owing ?? []) owed.set(o.member_id, (owed.get(o.member_id) ?? 0) + toCents(o.remaining));
  const linked = new Set((accounts ?? []).map((a) => a.member_id as string));
  const position = new Map((terms ?? []).map((t) => [t.member_id as string, t.position as string]));
  const distinct = (k: "section" | "year_level") => [...new Set((members ?? []).map((m) => notNone(m[k])).filter((v): v is string => !!v))].sort();
  const suggest = { sections: distinct("section"), years: distinct("year_level") };
  const roster = (members ?? []).map((m) => ({ ...m, owedCents: owed.get(m.id) ?? 0, linked: linked.has(m.id), position: position.get(m.id) }));

  return (
    <div className="mx-auto grid max-w-4xl gap-5">
      <PageHeader
        title="Members"
        sub={`Roster${semester ? ` for ${semester.name}` : ""}. Add a member's email so they can sign in and see their own balance.`}
        actions={
          <>
            <ExportButtons
              filename={`${org.short_name} roster`}
              columns={["ID Number", "Name", "Section", "Year Level", "Email", "Position", "Status", "Balance (PHP)"]}
              rows={roster.map((m) => [m.id_number, m.full_name, m.section, m.year_level, m.email, m.position ?? "", m.active ? "Active" : "Inactive", m.owedCents / 100])}
            />
            {role !== "adviser" && <LinkButton href="/members/import" icon={Upload}>Import CSV</LinkButton>}
            {role !== "adviser" && (
              <Panel label="Add member" icon={UserPlus} wide={false}>
                <MemberForm suggest={suggest} />
              </Panel>
            )}
          </>
        }
      />
      <MemberTable members={roster} />
    </div>
  );
}
