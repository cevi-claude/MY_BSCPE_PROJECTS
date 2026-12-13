import Link from "next/link";
import { logoUrl } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { AuthForm } from "@/components/auth/auth-form";
import { CouncilMark, CouncilPicker, SchoolLine, type Council } from "@/components/auth/council-picker";

export const instant = false;

export default async function SignupPage({ searchParams }: PageProps<"/signup">) {
  const { intent, council } = await searchParams;
  if (intent !== "join") return <AuthForm mode="signup" intent={intent === "new" ? "new" : undefined} />;

  // Public list (list_councils is granted to signed-out visitors): names, school, logo, colour only.
  const supabase = await createClient();
  const { data } = await supabase.rpc("list_councils");
  type Row = Omit<Council, "logo" | "school_logo"> & { primary_logo_path: string | null; secondary_logo_path?: string | null };
  const rows = (data ?? []) as Row[];
  // Primary logo is the school's, secondary the council's (see Settings).
  const councils: Council[] = rows.map((c) => ({
    ...c,
    logo: logoUrl(c.secondary_logo_path ?? null) ?? logoUrl(c.primary_logo_path),
    school_logo: logoUrl(c.primary_logo_path),
  }));
  const picked = councils.find((c) => c.id === council);
  if (!picked) return <CouncilPicker councils={councils} />;

  // Picking only frames the page: joining itself still goes by the email on that council's member list.
  return (
    <>
      <div className="flex w-full max-w-[400px] items-center gap-3 rounded-card bg-card p-3 pr-2 shadow-card">
        <CouncilMark c={picked} />
        <span className="grid min-w-0 flex-1">
          <span className="text-[15px] leading-snug font-bold">{picked.name}</span>
          <SchoolLine c={picked} />
        </span>
        <Link href="/signup?intent=join" className="inline-flex h-10 flex-none items-center rounded-full bg-brand-soft px-3.5 text-[13px] font-bold text-brand-strong">
          Change
        </Link>
      </div>
      <AuthForm mode="signup" intent="join" council={picked.short_name} />
    </>
  );
}
