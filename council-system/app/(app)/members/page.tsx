import Link from "next/link";
import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { MemberForm } from "@/components/members/member-form";
import { MemberTable } from "@/components/members/member-table";
import { buttonVariants } from "@/components/ui/button";

export const instant = false;

export default async function MembersPage() {
  await requireRole("admin", "officer");
  const supabase = await createClient();
  const { data: members } = await supabase
    .from("members")
    .select("id, id_number, full_name, section, year_level, email, active")
    .order("full_name");

  return (
    <div className="grid gap-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-2xl font-semibold">Members</h1>
        <Link href="/members/import" className={buttonVariants({ variant: "outline" })}>
          Import CSV
        </Link>
      </div>
      <details className="rounded-lg border p-4">
        <summary className="cursor-pointer text-sm font-medium">Add a member</summary>
        <div className="pt-4">
          <MemberForm />
        </div>
      </details>
      <MemberTable members={members ?? []} />
    </div>
  );
}
