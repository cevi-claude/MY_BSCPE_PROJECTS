"use server";

import { refreshAll } from "@/lib/fresh";
import { requireRole } from "@/lib/auth";
import { dbError } from "@/lib/form";
import { parseOrgFields, uploadLogos } from "@/lib/org-form";
import { createClient } from "@/lib/supabase/server";
import type { SetupState } from "@/app/setup/actions";

export async function updateOrg(_: SetupState, fd: FormData): Promise<SetupState> {
  const { org } = await requireRole("admin");
  const parsed = parseOrgFields(fd);
  if ("error" in parsed) return { error: parsed.error };

  const supabase = await createClient();
  const paths = await uploadLogos(supabase, org.id, parsed.logos);
  const { error } = await supabase.from("organizations").update({ ...parsed.fields, ...paths }).eq("id", org.id);
  if (error) {
    if (Object.keys(paths).length) await supabase.storage.from("logos").remove(Object.values(paths));
    return { error: dbError(error) };
  }
  // Replaced logos: delete the old files.
  const old = (Object.keys(paths) as (keyof typeof paths)[]).map((k) => org[k]).filter(Boolean) as string[];
  if (old.length) await supabase.storage.from("logos").remove(old);

  refreshAll();
  return { ok: "Settings saved." };
}
