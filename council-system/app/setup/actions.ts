"use server";

import { redirect } from "next/navigation";
import { getUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

export type SetupState = { error: string } | null;

const MAX_LOGO_BYTES = 2 * 1024 * 1024;
const text = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();
// Money stays a string all the way to numeric(12,2). Never parse to float.
const money = (v: string) => (/^\d{1,10}(\.\d{1,2})?$/.test(v) ? v : null);

function logoFile(fd: FormData, k: string): File | null | "invalid" {
  const f = fd.get(k);
  if (!(f instanceof File) || f.size === 0) return null;
  if (!f.type.startsWith("image/") || f.size > MAX_LOGO_BYTES) return "invalid";
  return f;
}

export async function createOrg(_: SetupState, fd: FormData): Promise<SetupState> {
  const user = await getUser();
  if (!user) redirect("/login");

  const name = text(fd, "name");
  const shortName = text(fd, "short_name");
  const schoolName = text(fd, "school_name");
  const brandColor = text(fd, "brand_color") || "#1a3a7a";
  const positions = text(fd, "officer_positions").split(/\r?\n/).map((p) => p.trim()).filter(Boolean);
  const academicYear = text(fd, "academic_year");
  const semester = text(fd, "semester");
  const officerFine = money(text(fd, "officer_fine") || "0");
  const memberFine = money(text(fd, "member_fine") || "0");
  const primaryLogo = logoFile(fd, "primary_logo");
  const secondaryLogo = logoFile(fd, "secondary_logo");

  // Validate everything before writing anything.
  if (!name || !shortName || !schoolName) return { error: "Organization name, short name, and school are required." };
  if (!/^#[0-9a-fA-F]{6}$/.test(brandColor)) return { error: "Brand color must be a hex color like #1a3a7a." };
  if (!/^\d{4}-\d{4}$/.test(academicYear)) return { error: "Academic year must look like 2026-2027." };
  if (!["1st Semester", "2nd Semester", "Summer"].includes(semester)) return { error: "Pick a semester." };
  if (officerFine === null || memberFine === null) return { error: "Fines must be amounts like 50 or 50.00." };
  if (primaryLogo === "invalid" || secondaryLogo === "invalid") return { error: "Logos must be images up to 2MB." };

  const supabase = await createClient();
  const { data: orgId, error } = await supabase.rpc("create_org", {
    p_name: name,
    p_short_name: shortName,
    p_school_name: schoolName,
    p_address: text(fd, "address") || null,
    p_brand_color: brandColor,
    p_officer_positions: positions,
    p_officer_fine: officerFine,
    p_member_fine: memberFine,
  });
  if (error) return { error: error.message };

  // ponytail: not one transaction with create_org. Inputs are pre-validated so these rarely fail;
  // anything that does can be fixed later in Settings. Move into the RPC if it ever bites.
  await supabase.from("semesters").insert({ org_id: orgId, name: `${semester} AY ${academicYear}`, is_active: true });

  const paths: Record<string, string> = {};
  for (const [col, file] of [["primary_logo_path", primaryLogo], ["secondary_logo_path", secondaryLogo]] as const) {
    if (!file) continue;
    const path = `${orgId}/${col.split("_")[0]}-${Date.now()}.${file.name.split(".").pop()?.toLowerCase() || "png"}`;
    const { error: upErr } = await supabase.storage.from("logos").upload(path, file, { contentType: file.type });
    if (!upErr) paths[col] = path;
  }
  if (Object.keys(paths).length) await supabase.from("organizations").update(paths).eq("id", orgId);

  redirect("/members/import"); // wizard step 8: roster (skippable)
}
