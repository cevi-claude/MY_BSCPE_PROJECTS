import { cache } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { createClient } from "@/lib/supabase/server";

export type Org = {
  id: string;
  name: string;
  short_name: string;
  school_name: string;
  address: string | null;
  primary_logo_path: string | null;
  secondary_logo_path: string | null;
  brand_color: string;
  default_officer_fine: number;
  default_member_fine: number;
  officer_positions: string[];
};

export type Role = "admin" | "officer" | "member";

// Verified with Supabase (getUser hits the auth server), deduped per request.
export const getUser = cache(async () => {
  // Supabase reads Date.now() to check token expiry; that must only happen at request time,
  // never during Next's prerender/prefetch pass.
  await connection();
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  return data.user;
});

// For pages inside the app: signed in and belongs to an org, or redirected.
export const requireOrg = cache(async () => {
  const user = await getUser();
  if (!user) redirect("/login");

  const supabase = await createClient();
  const [{ data: profile }, { data: role }] = await Promise.all([
    supabase.from("profiles").select("full_name, member_id, org:organizations(*)").eq("id", user.id).single(),
    // Derived in the DB: officer = holds a term in the active semester.
    supabase.rpc("auth_role"),
  ]);
  if (!profile?.org) redirect("/setup");

  return {
    user,
    fullName: (profile.full_name as string | null) ?? user.email ?? "",
    role: role as Role,
    memberId: profile.member_id as string | null,
    org: profile.org as unknown as Org,
  };
});

// Page/action guard. RLS enforces the same rules; this just gives a clean redirect.
export async function requireRole(...roles: Role[]) {
  const ctx = await requireOrg();
  if (!roles.includes(ctx.role)) redirect("/dashboard");
  return ctx;
}

export const isStaff = (role: Role) => role === "admin" || role === "officer";

export function logoUrl(path: string | null) {
  return path ? `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/logos/${path}` : null;
}
