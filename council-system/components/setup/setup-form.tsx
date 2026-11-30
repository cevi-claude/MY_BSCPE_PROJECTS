"use client";

import { useActionState } from "react";
import { createOrg } from "@/app/setup/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

// June onward counts as the new academic year.
function currentAcademicYear() {
  const now = new Date(new Date().toLocaleString("en-US", { timeZone: "Asia/Manila" }));
  const y = now.getFullYear();
  return now.getMonth() >= 5 ? `${y}-${y + 1}` : `${y - 1}-${y}`;
}

function Section({ step, title, children }: { step: number; title: string; children: React.ReactNode }) {
  return (
    <fieldset className="grid gap-3 rounded-lg border p-4">
      <legend className="px-1 text-sm font-medium">
        {step}. {title}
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

export function SetupForm() {
  const [state, action, pending] = useActionState(createOrg, null);

  return (
    <form action={action} className="grid gap-5">
      <Section step={1} title="Organization">
        <Field id="name" label="Organization name">
          <Input id="name" name="name" placeholder="Computer Engineering Department Student Council" required />
        </Field>
        <Field id="short_name" label="Short name">
          <Input id="short_name" name="short_name" placeholder="CpE Council" required />
        </Field>
      </Section>

      <Section step={2} title="School">
        <Field id="school_name" label="School name">
          <Input id="school_name" name="school_name" required />
        </Field>
        <Field id="address" label="Address">
          <Input id="address" name="address" placeholder="City, Province" />
        </Field>
      </Section>

      <Section step={3} title="Logos (optional, images up to 2MB)">
        <Field id="primary_logo" label="Primary logo (school)">
          <Input id="primary_logo" name="primary_logo" type="file" accept="image/*" />
        </Field>
        <Field id="secondary_logo" label="Secondary logo (department)">
          <Input id="secondary_logo" name="secondary_logo" type="file" accept="image/*" />
        </Field>
      </Section>

      <Section step={4} title="Brand color">
        <Field id="brand_color" label="Used for the sidebar and buttons">
          <input id="brand_color" name="brand_color" type="color" defaultValue="#1a3a7a" className="h-9 w-16 cursor-pointer rounded border" />
        </Field>
      </Section>

      <Section step={5} title="Officer positions">
        <Field id="officer_positions" label="One per line, in order of rank">
          <textarea
            id="officer_positions"
            name="officer_positions"
            rows={6}
            placeholder={"Governor\nVice Governor\nSecretary\nTreasurer\nAuditor\nPRO"}
            className="rounded-lg border border-input bg-transparent px-2.5 py-1.5 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
          />
        </Field>
      </Section>

      <Section step={6} title="Current term">
        <div className="grid gap-3 sm:grid-cols-2">
          <Field id="academic_year" label="Academic year">
            <Input id="academic_year" name="academic_year" defaultValue={currentAcademicYear()} pattern="\d{4}-\d{4}" required />
          </Field>
          <Field id="semester" label="Semester">
            <select
              id="semester"
              name="semester"
              required
              className="h-8 rounded-lg border border-input bg-transparent px-2.5 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
            >
              <option>1st Semester</option>
              <option>2nd Semester</option>
              <option>Summer</option>
            </select>
          </Field>
        </div>
      </Section>

      <Section step={7} title="Default fines (₱)">
        <div className="grid gap-3 sm:grid-cols-2">
          <Field id="officer_fine" label="Officer fine per absence">
            <Input id="officer_fine" name="officer_fine" type="number" min="0" step="0.01" defaultValue="0" required />
          </Field>
          <Field id="member_fine" label="Member fine per absence">
            <Input id="member_fine" name="member_fine" type="number" min="0" step="0.01" defaultValue="0" required />
          </Field>
        </div>
      </Section>

      {state?.error && <p role="alert" className="text-sm text-destructive">{state.error}</p>}
      <Button type="submit" disabled={pending}>
        {pending ? "Setting up…" : "Create organization"}
      </Button>
      <p className="text-xs text-muted-foreground">Everything here can be changed later in Settings. You can add members after setup.</p>
    </form>
  );
}
