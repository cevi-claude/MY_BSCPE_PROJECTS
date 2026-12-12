import { logoUrl, requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { SetupForm } from "@/components/setup/setup-form";
import { InviteForm, RoleForm } from "@/components/settings/access-forms";
import { DeleteButton } from "@/components/finance/delete-button";
import { Chip, Initials } from "@/components/dashboard/parts";
import { PageHeader, Panel } from "@/components/ui/page";
import { UserPlus } from "lucide-react";
import { cancelInvite } from "./actions";

export const instant = false;

type Person = { id: string; full_name: string | null; email: string; role: string; app_role: string; member_name: string | null };
const LABEL: Record<string, string> = { admin: "Admin", adviser: "Adviser", officer: "Officer", member: "Member" };

export default async function SettingsPage() {
  const { org, user } = await requireRole("admin");
  const supabase = await createClient();
  const [{ data: people }, { data: invites }] = await Promise.all([
    supabase.rpc("org_people"),
    supabase.from("org_invites").select("id, email, role").order("created_at"),
  ]);
  const all = (people ?? []) as Person[];
  const lead = all.filter((p) => p.app_role !== "member");
  const students = all.filter((p) => p.app_role === "member");

  const person = (p: Person) => {
    const name = p.member_name ?? p.full_name ?? p.email;
    return (
      <li key={p.id} className="grid gap-2 px-5 py-3">
        <div className="flex items-center gap-3">
          <Initials name={name} />
          <div className="min-w-0 flex-1">
            <p className="truncate font-semibold">{name}{p.id === user.id && <span className="font-normal text-muted-foreground"> (you)</span>}</p>
            <p className="truncate text-sm text-muted-foreground">{p.email}</p>
          </div>
          <Chip tone={p.app_role === "member" ? "muted" : "brand"}>{LABEL[p.app_role] ?? p.app_role}</Chip>
        </div>
        <div className="sm:pl-[52px]"><RoleForm id={p.id} role={p.role === "officer" ? "member" : p.role} label={name} officer={p.app_role === "officer"} self={p.id === user.id} /></div>
      </li>
    );
  };

  return (
    <div className="mx-auto grid max-w-6xl gap-5">
      <PageHeader title="Settings" sub="Admin only. Changes apply to every screen, receipt and printed report." />
      <div className="grid items-start gap-5 lg:grid-cols-2">
      <SetupForm org={org} currentLogos={[logoUrl(org.primary_logo_path), logoUrl(org.secondary_logo_path)]} />

      <section id="access" className="grid scroll-mt-20 gap-3 rounded-card bg-card py-5 shadow-card">
        <h2 className="px-5 text-[17px] font-bold">Access</h2>
        <p className="px-5 text-sm text-muted-foreground">
          Students join by signing up with the email on the member list. Officers get access by holding a position this semester.
          Invite the adviser (view only) or another admin by email.
        </p>
        <div className="px-5">
          <Panel label="Invite by email" icon={UserPlus} variant="outline" wide={false}>
            <InviteForm />
          </Panel>
        </div>
        {!!invites?.length && (
          <ul className="divide-y border-t">
            {invites.map((i) => (
              <li key={i.id} className="flex items-center justify-between gap-3 px-5 py-3">
                <div className="min-w-0">
                  <p className="truncate font-semibold">{i.email}</p>
                  <p className="text-sm text-muted-foreground">Invited as {LABEL[i.role]} · not signed up yet</p>
                </div>
                <DeleteButton action={cancelInvite.bind(null, i.id)} confirmText={`Cancel the invite for ${i.email}?`} />
              </li>
            ))}
          </ul>
        )}
        <ul className="divide-y border-y">{lead.map(person)}</ul>
        {students.length > 0 && (
          <details className="grid gap-2">
            <summary className="inline-flex min-h-11 cursor-pointer list-none items-center px-5 text-sm font-bold text-brand-strong [&::-webkit-details-marker]:hidden">
              Students with accounts ({students.length})
            </summary>
            <ul className="divide-y border-y">{students.map(person)}</ul>
          </details>
        )}
      </section>
      </div>
    </div>
  );
}
