"use client";

import { useActionState, useState } from "react";
import { createOrg } from "@/app/setup/actions";
import { updateOrg } from "@/app/(app)/settings/actions";
import type { Org } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import { FormStatus } from "@/components/ui/form-status";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import { BrandPreview } from "./brand-preview";

// June onward counts as the new academic year.
function currentAcademicYear() {
  const now = new Date(new Date().toLocaleString("en-US", { timeZone: "Asia/Manila" }));
  const y = now.getFullYear();
  return now.getMonth() >= 5 ? `${y}-${y + 1}` : `${y - 1}-${y}`;
}

function Section({ step, title, children }: { step?: number; title: string; children: React.ReactNode }) {
  return (
    <fieldset className="grid gap-3 rounded-lg border p-4">
      <legend className="px-1 text-sm font-medium">
        {step ? `${step}. ` : ""}
        {title}
      </legend>
      {children}
    </fieldset>
  );
}

function Field({ id, label, children }: { id: string; label: string; children: React.ReactNode }) {
  return (
    <div className="grid gap-1.5">
      <Label htmlFor={id}>{label}</Label>
      {children}
    </div>
  );
}

// Setup wizard (no org) or Settings (org given: prefilled, no term step, replaces logos).
// currentLogos: public URLs of the saved logos (Settings), shown in the preview until replaced.
export function SetupForm({ org, currentLogos = [] }: { org?: Org; currentLogos?: (string | null)[] }) {
  const [state, action, pending] = useActionState(org ? updateOrg : createOrg, null);
  const n = (i: number) => (org ? undefined : i);
  const [color, setColor] = useState(org?.brand_color ?? "#1a3a7a");
  const [shortName, setShortName] = useState(org?.short_name ?? "");
  const [picked, setPicked] = useState<(string | null)[]>([null, null]);
  const pick = (i: number) => (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    setPicked((p) => p.map((v, j) => (j === i ? (f ? URL.createObjectURL(f) : null) : v)));
  };
  const previewLogos = [0, 1].map((i) => picked[i] ?? currentLogos[i] ?? null).filter(Boolean) as string[];

  return (
    <form action={action} className="grid gap-5">
      <Section step={n(1)} title="Organization">
        <Field id="name" label="Organization name">
          <Input id="name" name="name" defaultValue={org?.name} placeholder="Computer Engineering Department Student Council" required />
        </Field>
        <Field id="short_name" label="Short name">
          <Input id="short_name" name="short_name" value={shortName} onChange={(e) => setShortName(e.target.value)} placeholder="CpE Council" required />
        </Field>
      </Section>

      <Section step={n(2)} title="School">
        <Field id="school_name" label="School name">
          <Input id="school_name" name="school_name" defaultValue={org?.school_name} required />
        </Field>
        <Field id="address" label="Address">
          <Input id="address" name="address" defaultValue={org?.address ?? ""} placeholder="City, Province" />
        </Field>
      </Section>

      <Section step={n(3)} title={org ? "Replace logos (leave empty to keep the current ones)" : "Logos (optional, images up to 2MB)"}>
        <Field id="primary_logo" label="Primary logo (school)">
          <Input id="primary_logo" name="primary_logo" type="file" accept="image/*" onChange={pick(0)} />
        </Field>
        <Field id="secondary_logo" label="Secondary logo (department)">
          <Input id="secondary_logo" name="secondary_logo" type="file" accept="image/*" onChange={pick(1)} />
        </Field>
      </Section>

      <Section step={n(4)} title="Brand color">
        <Field id="brand_color" label="Used for the sidebar, buttons, and report headers">
          <div className="flex items-center gap-3">
            <input id="brand_color" name="brand_color" type="color" value={color} onChange={(e) => setColor(e.target.value)} className="h-11 w-16 cursor-pointer rounded-lg border" />
            <span className="font-mono text-sm text-muted-foreground">{color}</span>
          </div>
        </Field>
        <BrandPreview color={color} logos={previewLogos} shortName={shortName} />
      </Section>

      <Section step={n(5)} title="Officer positions">
        <Field id="officer_positions" label="One per line, in order of rank">
          <textarea
            id="officer_positions"
            name="officer_positions"
            rows={6}
            defaultValue={org?.officer_positions.join("\n")}
            placeholder={"Governor\nVice Governor\nSecretary\nTreasurer\nAuditor\nPRO"}
            className="rounded-lg border border-input bg-transparent px-2.5 py-1.5 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
          />
        </Field>
      </Section>

      {!org && (
        <Section step={6} title="Current term">
          <div className="grid gap-3 sm:grid-cols-2">
            <Field id="academic_year" label="Academic year">
              <Input id="academic_year" name="academic_year" defaultValue={currentAcademicYear()} pattern="\d{4}-\d{4}" required />
            </Field>
            <Field id="semester" label="Semester">
              <NativeSelect id="semester" name="semester" required>
                <option>1st Semester</option>
                <option>2nd Semester</option>
                <option>Summer</option>
              </NativeSelect>
            </Field>
          </div>
        </Section>
      )}

      <Section step={n(7)} title="Default fines per absence (₱)">
        <div className="grid gap-3 sm:grid-cols-2">
          <Field id="officer_fine" label="Officer fine">
            <Input id="officer_fine" name="officer_fine" type="number" min="0" step="0.01" defaultValue={Number(org?.default_officer_fine ?? 0).toFixed(2)} required />
          </Field>
          <Field id="member_fine" label="Member fine">
            <Input id="member_fine" name="member_fine" type="number" min="0" step="0.01" defaultValue={Number(org?.default_member_fine ?? 0).toFixed(2)} required />
          </Field>
        </div>
      </Section>

      <div className="flex items-center gap-3">
        <Button type="submit" disabled={pending}>{pending ? "Saving…" : org ? "Save settings" : "Create organization"}</Button>
        <FormStatus state={state} />
      </div>
      {!org && <p className="text-xs text-muted-foreground">Everything here can be changed later in Settings. You can add members after setup.</p>}
    </form>
  );
}
