import Link from "next/link";
import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { ImportRoster } from "@/components/members/import-roster";

export const instant = false;

export default async function ImportMembersPage() {
  await requireRole("admin", "officer");
  const supabase = await createClient();
  const { data } = await supabase.from("members").select("id_number");

  return (
    <div className="grid max-w-4xl gap-4">
      <div>
        <Link href="/members" className="text-sm text-muted-foreground hover:underline">← Members</Link>
        <h1 className="text-2xl font-semibold">Import roster</h1>
        <p className="text-sm text-muted-foreground">
          CSV with columns <strong>Name, ID Number, Section, Year Level</strong> (Email optional). Rows matching an
          existing ID number update that member. Nothing is saved until you confirm.
        </p>
      </div>
      <ImportRoster existingIds={(data ?? []).map((m) => m.id_number)} />
      <Link href="/members" className="text-sm text-muted-foreground hover:underline">Skip for now</Link>
    </div>
  );
}
