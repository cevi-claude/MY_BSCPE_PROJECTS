import { cache } from "react";
import { redirect } from "next/navigation";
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
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  return data.user;
});

// For pages inside the app: signed in and belongs to an org, or redirected.
export const requireOrg = cache(async () => {
  const user = await getUser();
  if (!user) redirect("/login");

  const supabase = await createClient();
  const { data: profile } = await supabase
    .from("profiles")
    .select("full_name, role, member_id, org:organizations(*)")
    .eq("id", user.id)
    .single();
  if (!profile?.org) redirect("/setup");

  return {
    user,
    fullName: (profile.full_name as string | null) ?? user.email ?? "",
    role: profile.role as Role,
    org: profile.org as unknown as Org,
  };
});

export function logoUrl(path: string | null) {
  return path ? `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/logos/${path}` : null;
}
