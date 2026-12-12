"use client";

import { useActionState, useEffect, useState } from "react";
import { createOrg, type SetupState } from "@/app/setup/actions";
import { updateOrg } from "@/app/(app)/settings/actions";
import type { Org } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import { FormStatus } from "@/components/ui/form-status";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import { Check } from "lucide-react";
import { BrandPreview } from "./brand-preview";

// June onward counts as the new academic year.
function currentAcademicYear() {
  const now = new Date(new Date().toLocaleString("en-US", { timeZone: "Asia/Manila" }));
  const y = now.getFullYear();
  return now.getMonth() >= 5 ? `${y}-${y + 1}` : `${y - 1}-${y}`;
}

function Section({ step, title, children }: { step?: number; title: string; children: React.ReactNode }) {
  return (
    <fieldset className="grid gap-3 rounded-card bg-card p-5 shadow-card">
      {/* Floated so it sits inside the card like a heading, not on the border. */}
      <legend className="float-left flex w-full items-center gap-2.5 text-[17px] font-bold">
        {step && <span className="grid size-7 flex-none place-items-center rounded-full bg-brand-soft font-mono text-xs text-brand-strong">{step}</span>}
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

// A few safe picks; the colour input beside them takes any other.
const SWATCHES = ["#7a1f2b", "#4a2a79", "#1a3a7a", "#0f6b4f", "#9a5b00"];

// Setup wizard (no org) or Settings (org given: prefilled, no term step, replaces logos).
// currentLogos: public URLs of the saved logos (Settings), shown in the preview until replaced.
export function SetupForm({ org, currentLogos = [] }: { org?: Org; currentLogos?: (string | null)[] }) {
  const [dirty, setDirty] = useState(false);
  const [state, action, pending] = useActionState(async (prev: SetupState, fd: FormData) => {
    const r = await (org ? updateOrg : createOrg)(prev, fd);
    if (r?.ok) setDirty(false);
    return r;
  }, null);
  const [positions, setPositions] = useState(org?.officer_positions.join("\n") ?? "");
  const noAuditor = positions.trim() !== "" && !/auditor/i.test(positions);

  // Closing the tab or reloading with unsaved changes asks first.
  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);
  const n = (i: number) => (org ? undefined : i);
  const [color, setColor] = useState(org?.brand_color ?? "#1a3a7a");
  const [shortName, setShortName] = useState(org?.short_name ?? "");
  const [picked, setPicked] = useState<(string | null)[]>([null, null]);
  const pick = (i: number) => (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    setPicked((p) => p.map((v, j) => (j === i ? (f ? URL.createObjectURL(f) : null) : v)));
  };
  const shown = [0, 1].map((i) => picked[i] ?? currentLogos[i] ?? null);
  const previewLogos = shown.filter(Boolean) as string[];
  const logoInput = (i: number, id: string) => (
    <div className="flex items-center gap-3">
      {shown[i] ? (
        // eslint-disable-next-line @next/next/no-img-element -- local preview of a picked or saved logo
        <img src={shown[i]!} alt="" className="size-11 shrink-0 rounded-lg border bg-white object-contain" />
      ) : (
        <div className="size-11 shrink-0 rounded-lg border border-dashed" />
      )}
      <Input id={id} name={id} type="file" accept="image/*" onChange={pick(i)} />
    </div>
  );

  return (
    <form action={action} onChange={() => setDirty(true)} className="grid gap-5">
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

      <Section step={n(3)} title={org ? "Logos" : "Logos (optional)"}>
        <p className="text-sm text-muted-foreground">
          Images up to 2 MB.{org ? " Pick a file only to replace that logo; leave it empty to keep the current one." : ""}
        </p>
        <Field id="primary_logo" label="Primary logo (school)">{logoInput(0, "primary_logo")}</Field>
        <Field id="secondary_logo" label="Secondary logo (department)">{logoInput(1, "secondary_logo")}</Field>
      </Section>

      <Section step={n(4)} title="Brand colour">
        <Field id="brand_color" label="Used for the sidebar, buttons, and report headers">
          <div className="flex flex-wrap items-center gap-2.5">
            {SWATCHES.map((hex) => (
              <button
                key={hex}
                type="button"
                onClick={() => { setColor(hex); setDirty(true); }}
                aria-label={`Use ${hex}`}
                aria-pressed={color.toLowerCase() === hex}
                className="grid size-11 place-items-center rounded-[14px] text-white aria-pressed:ring-2 aria-pressed:ring-foreground aria-pressed:ring-offset-2 aria-pressed:ring-offset-card"
                style={{ background: hex }}
              >
                {color.toLowerCase() === hex && <Check className="size-5" aria-hidden />}
              </button>
            ))}
            <input id="brand_color" name="brand_color" type="color" value={color} onChange={(e) => setColor(e.target.value)} title="Any colour" className="h-11 w-14 cursor-pointer rounded-[14px] border bg-card p-1" />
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
            value={positions}
            onChange={(e) => setPositions(e.target.value)}
            placeholder={"Governor\nVice Governor\nSecretary\nTreasurer\nAuditor\nPRO"}
            className="rounded-xl border border-input bg-transparent px-3 py-2 text-base outline-none md:text-sm focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
          />
        </Field>
        {noAuditor && (
          <p className="text-sm text-amber-700 dark:text-amber-400">
            No Auditor in this list. The Auditor certifies expenses, so add one (any position with &ldquo;Auditor&rdquo; in its name).
          </p>
        )}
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

      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" className="h-11 rounded-full px-5" disabled={pending}>{pending ? "Saving…" : org ? "Save settings" : "Create organization"}</Button>
        <FormStatus state={state} />
      </div>
      {!org && <p className="text-xs text-muted-foreground">Everything here can be changed later in Settings. You can add members after setup.</p>}
    </form>
  );
}
