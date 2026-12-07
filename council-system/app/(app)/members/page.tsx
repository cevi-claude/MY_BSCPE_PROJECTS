import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { MemberForm } from "@/components/members/member-form";
import { MemberTable } from "@/components/members/member-table";
import { ExportButtons } from "@/components/reports/export-buttons";
import { LinkButton, PageHeader, Panel } from "@/components/ui/page";
import { Upload, UserPlus } from "lucide-react";

export const instant = false;

export default async function MembersPage() {
  const { org } = await requireRole("admin", "officer");
  const supabase = await createClient();
  const { data: members } = await supabase
    .from("members")
    .select("id, id_number, full_name, section, year_level, email, active")
    .order("full_name");

  return (
    <div className="mx-auto grid max-w-4xl gap-5">
      <PageHeader
        title="Members"
        sub="The roster. Add a member's email so they can sign in and see their own balance."
        actions={
          <>
            <ExportButtons
              filename={`${org.short_name} roster`}
              columns={["ID Number", "Name", "Section", "Year Level", "Email", "Status"]}
              rows={(members ?? []).map((m) => [m.id_number, m.full_name, m.section, m.year_level, m.email, m.active ? "Active" : "Inactive"])}
            />
            <LinkButton href="/members/import" icon={Upload}>Import CSV</LinkButton>
          </>
        }
      />
      <Panel label="Add a member" icon={UserPlus}>
        <MemberForm />
      </Panel>
      <MemberTable members={members ?? []} />
    </div>
  );
}
