// Org fields shared by the setup wizard and Settings: one validation, one logo upload path.
import type { createClient } from "@/lib/supabase/server";
import { money, text } from "@/lib/form";

const MAX_LOGO_BYTES = 2 * 1024 * 1024;
type Supabase = Awaited<ReturnType<typeof createClient>>;
type LogoCol = "primary_logo_path" | "secondary_logo_path";

function logoFile(fd: FormData, k: string): File | null | "invalid" {
  const f = fd.get(k);
  if (!(f instanceof File) || f.size === 0) return null;
  if (!f.type.startsWith("image/") || f.size > MAX_LOGO_BYTES) return "invalid";
  return f;
}

export function parseOrgFields(fd: FormData) {
  const fields = {
    name: text(fd, "name"),
    short_name: text(fd, "short_name"),
    school_name: text(fd, "school_name"),
    address: text(fd, "address") || null,
    brand_color: text(fd, "brand_color") || "#1a3a7a",
    officer_positions: text(fd, "officer_positions").split(/\r?\n/).map((p) => p.trim()).filter(Boolean),
    // Strings all the way to numeric(12,2).
    default_officer_fine: money(text(fd, "officer_fine") || "0"),
    default_member_fine: money(text(fd, "member_fine") || "0"),
  };
  const logos = { primary_logo_path: logoFile(fd, "primary_logo"), secondary_logo_path: logoFile(fd, "secondary_logo") };

  if (!fields.name || !fields.short_name || !fields.school_name) return { error: "Organization name, short name, and school are required." } as const;
  if (!/^#[0-9a-fA-F]{6}$/.test(fields.brand_color)) return { error: "Brand colour must be a hex colour like #1a3a7a." } as const;
  if (fields.default_officer_fine === null || fields.default_member_fine === null) return { error: "Fines must be amounts like 50 or 50.00." } as const;
  if (logos.primary_logo_path === "invalid" || logos.secondary_logo_path === "invalid") return { error: "Logos must be images up to 2MB." } as const;
  return { fields: fields as typeof fields & { default_officer_fine: string; default_member_fine: string }, logos: logos as Record<LogoCol, File | null> };
}

// Uploads new logos under <org_id>/ and returns the columns to update. A unique name per upload
// busts browser caches. Failed uploads are skipped (the old logo stays).
export async function uploadLogos(supabase: Supabase, orgId: string, logos: Record<LogoCol, File | null>) {
  const paths: Partial<Record<LogoCol, string>> = {};
  for (const col of ["primary_logo_path", "secondary_logo_path"] as const) {
    const file = logos[col];
    if (!file) continue;
    const path = `${orgId}/${col.split("_")[0]}-${Date.now()}.${file.name.split(".").pop()?.toLowerCase() || "png"}`;
    const { error } = await supabase.storage.from("logos").upload(path, file, { contentType: file.type });
    if (!error) paths[col] = path;
  }
  return paths;
}
