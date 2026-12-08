import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { ImportRoster } from "@/components/members/import-roster";
import { PageHeader } from "@/components/ui/page";

export const instant = false;

export default async function ImportMembersPage() {
  await requireRole("admin", "officer");
  const supabase = await createClient();
  const { data } = await supabase.from("members").select("id_number, active");

  return (
    <div className="mx-auto grid max-w-4xl gap-5">
      <PageHeader
        back={{ href: "/members", label: "Members" }}
        title="Import roster"
        sub={<>CSV with columns <strong>Name, ID Number, Section, Year Level</strong> (Email optional). Rows matching an existing ID number update that member. Nothing is saved until you confirm.</>}
      />
      <ImportRoster existing={data ?? []} />
    </div>
  );
}
