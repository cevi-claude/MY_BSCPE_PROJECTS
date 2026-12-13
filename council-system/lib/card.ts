import { renderSVG } from "uqr";
import { requireOrg } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

// The signed-in member's card: their details, active position and secret code, plus the QR as SVG
// ("cs1:" prefix so the door scanner knows it). Null when the account isn't linked to a member.
export async function loadCard() {
  const { memberId, org, semester, fullName } = await requireOrg();
  const supabase = await createClient();
  const [{ data: member }, { data: code }, { data: term }] = await Promise.all([
    memberId ? supabase.from("members").select("full_name, id_number, section, year_level").eq("id", memberId).maybeSingle() : { data: null },
    memberId ? supabase.rpc("my_card_code") : { data: null },
    memberId && semester
      ? supabase.from("officer_terms").select("position").eq("member_id", memberId).eq("semester_id", semester.id).maybeSingle()
      : { data: null },
  ]);
  if (!member || !code) return { org, fullName, card: null };
  const qr = renderSVG(`cs1:${code}`, { border: 2, boostEcc: true, blackColor: "#111318", whiteColor: "#ffffff" });
  const details = [member.section, member.year_level].filter(Boolean).join(" · ") || "Member";
  return { org, fullName, card: { ...member, details, position: (term?.position as string | undefined) ?? null, qr } };
}
