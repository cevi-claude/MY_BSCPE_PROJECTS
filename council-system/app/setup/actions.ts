"use server";

import { redirect } from "next/navigation";
import { refreshAll } from "@/lib/fresh";
import { getUser } from "@/lib/auth";
import { text } from "@/lib/form";
import { parseOrgFields, uploadLogos } from "@/lib/org-form";
import { createClient } from "@/lib/supabase/server";

export type SetupState = { error?: string; ok?: string } | null;

export async function createOrg(_: SetupState, fd: FormData): Promise<SetupState> {
  const user = await getUser();
  if (!user) redirect("/login");

  const parsed = parseOrgFields(fd);
  if ("error" in parsed) return { error: parsed.error };
  const academicYear = text(fd, "academic_year");
  const semester = text(fd, "semester");
  if (!/^\d{4}-\d{4}$/.test(academicYear)) return { error: "Academic year must look like 2026-2027." };
  if (!["1st Semester", "2nd Semester", "Summer"].includes(semester)) return { error: "Pick a semester." };

  const f = parsed.fields;
  const supabase = await createClient();
  const { data: orgId, error } = await supabase.rpc("create_org", {
    p_name: f.name,
    p_short_name: f.short_name,
    p_school_name: f.school_name,
    p_address: f.address,
    p_brand_color: f.brand_color,
    p_officer_positions: f.officer_positions,
    p_officer_fine: f.default_officer_fine,
    p_member_fine: f.default_member_fine,
  });
  if (error) return { error: error.message };

  // ponytail: not one transaction with create_org. Inputs are pre-validated so these rarely fail;
  // anything that does can be fixed in Settings. Move into the RPC if it ever bites.
  await supabase.from("semesters").insert({ org_id: orgId, name: `${semester} AY ${academicYear}`, is_active: true });
  const paths = await uploadLogos(supabase, orgId, parsed.logos);
  if (Object.keys(paths).length) await supabase.from("organizations").update(paths).eq("id", orgId);

  refreshAll();
  redirect("/members/import"); // wizard step 8: roster (skippable)
}
