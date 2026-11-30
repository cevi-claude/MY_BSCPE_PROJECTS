import { logoUrl, requireRole } from "@/lib/auth";
import { SetupForm } from "@/components/setup/setup-form";

export const instant = false;

export default async function SettingsPage() {
  const { org } = await requireRole("admin");
  return (
    <div className="mx-auto grid max-w-2xl gap-5">
      <div>
        <h1 className="text-2xl leading-tight font-extrabold tracking-tight">Settings</h1>
        <p className="text-sm text-muted-foreground">
          Council details, logos, brand colour, officer positions, and default fines. Changes show for everyone in your council.
        </p>
      </div>
      <SetupForm org={org} currentLogos={[logoUrl(org.primary_logo_path), logoUrl(org.secondary_logo_path)]} />
    </div>
  );
}
