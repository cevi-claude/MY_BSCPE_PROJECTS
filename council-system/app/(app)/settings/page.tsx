import { logoUrl, requireRole } from "@/lib/auth";
import { SetupForm } from "@/components/setup/setup-form";

export const instant = false;

export default async function SettingsPage() {
  const { org } = await requireRole("admin");
  const logos = [org.primary_logo_path, org.secondary_logo_path].map(logoUrl).filter(Boolean) as string[];
  return (
    <div className="grid max-w-2xl gap-5">
      <div>
        <h1 className="text-2xl font-semibold">Settings</h1>
        <p className="text-sm text-muted-foreground">Org details, logos, brand color, officer positions, and default fines. Semesters have their own page.</p>
      </div>
      {logos.length > 0 && (
        <div className="flex gap-3">
          {logos.map((src) => (
            // eslint-disable-next-line @next/next/no-img-element -- small public logo preview
            <img key={src} src={src} alt="Current logo" className="size-16 rounded border object-contain" />
          ))}
        </div>
      )}
      <SetupForm org={org} />
    </div>
  );
}
