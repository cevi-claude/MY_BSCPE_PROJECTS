import { renderSVG } from "uqr";
import { requireOrg } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/ui/page";
import { PrintButton } from "@/components/card/print-button";

export const metadata = { title: "My member card" };

// The signed-in member's card: a QR of their secret card code (prefixed "cs1:" so the door scanner knows it),
// on white paper that stays white at night so any camera can read it.
export default async function CardPage() {
  const { memberId, org, semester, fullName } = await requireOrg();
  const supabase = await createClient();
  const [{ data: member }, { data: code }, { data: term }] = await Promise.all([
    memberId ? supabase.from("members").select("full_name, id_number, section, year_level").eq("id", memberId).maybeSingle() : { data: null },
    memberId ? supabase.rpc("my_card_code") : { data: null },
    memberId && semester
      ? supabase.from("officer_terms").select("position").eq("member_id", memberId).eq("semester_id", semester.id).maybeSingle()
      : { data: null },
  ]);

  if (!member || !code) {
    return (
      <div className="mx-auto grid max-w-md gap-5">
        <PageHeader title="My member card" />
        <p className="rounded-card bg-card p-5 text-sm shadow-card">
          Your account isn&rsquo;t linked to a member yet, so there&rsquo;s no card to show. Ask an officer to put your email on your
          name in the member list{fullName ? `, ${fullName}` : ""}.
        </p>
      </div>
    );
  }

  const qr = renderSVG(`cs1:${code}`, { border: 2, boostEcc: true, blackColor: "#111318", whiteColor: "#ffffff" });
  return (
    <div className="mx-auto grid max-w-[380px] gap-5">
      <PageHeader title="My member card" sub="Show this at the door to be scanned in." />
      <article className="scheme-light overflow-hidden rounded-hero bg-white text-neutral-900 shadow-hero print:shadow-none">
        <div className="bg-(image:--hero) px-5 py-4 text-primary-foreground">
          <p className="font-mono text-[11px] font-medium tracking-[.08em] uppercase opacity-80">Member card · {org.short_name}</p>
          <p className="font-serif text-lg leading-tight font-bold">{org.name}</p>
        </div>
        <div className="grid justify-items-center gap-1 px-5 pt-5 pb-6 text-center">
          <div role="img" aria-label="Your member QR code" className="w-[min(240px,70vw)] [&_svg]:h-auto [&_svg]:w-full" dangerouslySetInnerHTML={{ __html: qr }} />
          <p className="mt-3 text-xl leading-tight font-extrabold">{member.full_name}</p>
          <p className="text-sm text-neutral-600">{[member.section, member.year_level].filter(Boolean).join(" · ") || "Member"}</p>
          {term?.position && <p className="mt-1 rounded-full bg-brand-soft px-3 py-1 text-xs font-bold text-brand-strong">{term.position}</p>}
          <p className="mt-2 font-mono text-sm font-semibold tracking-wide">{member.id_number}</p>
        </div>
      </article>
      <p className="text-center text-[13px] text-muted-foreground print:hidden">
        Take a screenshot so it works without signal. Keep it to yourself: anyone with this code can be scanned in as you.
      </p>
      <PrintButton />
    </div>
  );
}
