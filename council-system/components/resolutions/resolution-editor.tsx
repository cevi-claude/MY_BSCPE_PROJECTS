"use client";

import { useState, useTransition } from "react";
import { saveResolution, type ResolutionDraft } from "@/app/(app)/resolutions/actions";
import type { ActionState } from "@/lib/form";
import { resolvedPrefix, whereasPrefix } from "@/lib/resolutions";
import { Button } from "@/components/ui/button";
import { FormStatus } from "@/components/ui/form-status";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const area = "min-h-20 w-full rounded-lg border border-input bg-transparent px-2.5 py-1.5 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50";

const move = <T,>(list: T[], i: number, by: number) => {
  const j = i + by;
  if (j < 0 || j >= list.length) return list;
  const next = [...list];
  [next[i], next[j]] = [next[j], next[i]];
  return next;
};

function ClauseList({ label, items, prefix, onChange }: { label: string; items: string[]; prefix: (i: number) => string; onChange: (v: string[]) => void }) {
  return (
    <fieldset className="grid gap-2">
      <legend className="mb-1 text-sm font-medium">{label}</legend>
      {items.map((text, i) => (
        <div key={i} className="grid gap-1">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-muted-foreground">{prefix(i).trim()}</span>
            <div className="flex gap-1">
              <Button type="button" variant="ghost" size="xs" onClick={() => onChange(move(items, i, -1))} disabled={i === 0} aria-label="Move up">↑</Button>
              <Button type="button" variant="ghost" size="xs" onClick={() => onChange(move(items, i, 1))} disabled={i === items.length - 1} aria-label="Move down">↓</Button>
              <Button type="button" variant="ghost" size="xs" onClick={() => onChange(items.filter((_, k) => k !== i))} aria-label="Remove">Remove</Button>
            </div>
          </div>
          <textarea
            className={area}
            value={text}
            onChange={(e) => onChange(items.map((t, k) => (k === i ? e.target.value : t)))}
            aria-label={`${prefix(i).trim()} clause ${i + 1}`}
          />
        </div>
      ))}
      <Button type="button" variant="outline" size="sm" className="justify-self-start" onClick={() => onChange([...items, ""])}>
        Add clause
      </Button>
    </fieldset>
  );
}

export function ResolutionEditor({ id, initial }: { id: string; initial: ResolutionDraft }) {
  const [d, setD] = useState(initial);
  const [state, setState] = useState<ActionState>(null);
  const [pending, startTransition] = useTransition();
  const set = <K extends keyof ResolutionDraft>(k: K, v: ResolutionDraft[K]) => setD((cur) => ({ ...cur, [k]: v }));
  const sig = d.signatories;
  const setSig = (s: Partial<typeof sig>) => set("signatories", { ...sig, ...s });

  return (
    <div className="grid gap-5">
      <div className="grid gap-1.5">
        <Label htmlFor="r-title">Title</Label>
        <textarea id="r-title" className={area} value={d.title} onChange={(e) => set("title", e.target.value)} />
      </div>

      <ClauseList label="WHEREAS clauses" items={d.whereas} prefix={whereasPrefix} onChange={(v) => set("whereas", v)} />
      <ClauseList label="RESOLVED clauses" items={d.resolved} prefix={resolvedPrefix} onChange={(v) => set("resolved", v)} />

      <div className="grid gap-3 sm:grid-cols-[1fr_2fr]">
        <div className="grid gap-1.5">
          <Label htmlFor="r-date">Date approved</Label>
          <Input id="r-date" type="date" value={d.approved_date ?? ""} onChange={(e) => set("approved_date", e.target.value || null)} />
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor="r-place">Place</Label>
          <Input id="r-place" value={d.place ?? ""} onChange={(e) => set("place", e.target.value)} placeholder="e.g. CpE Room, St. Vincent's College Incorporated, Dipolog City" />
        </div>
      </div>

      <fieldset className="grid gap-2">
        <legend className="mb-1 text-sm font-medium">Signatories</legend>
        {sig.officers.map((o, i) => (
          <div key={i} className="flex flex-wrap gap-2">
            <Input value={o.name} onChange={(e) => setSig({ officers: sig.officers.map((x, k) => (k === i ? { ...x, name: e.target.value } : x)) })} placeholder="Name" className="flex-1" aria-label="Signatory name" />
            <Input value={o.position} onChange={(e) => setSig({ officers: sig.officers.map((x, k) => (k === i ? { ...x, position: e.target.value } : x)) })} placeholder="Position" className="w-48" aria-label="Signatory position" />
            <Button type="button" variant="ghost" size="sm" onClick={() => setSig({ officers: move(sig.officers, i, -1) })} disabled={i === 0} aria-label="Move up">↑</Button>
            <Button type="button" variant="ghost" size="sm" onClick={() => setSig({ officers: sig.officers.filter((_, k) => k !== i) })}>Remove</Button>
          </div>
        ))}
        <Button type="button" variant="outline" size="sm" className="justify-self-start" onClick={() => setSig({ officers: [...sig.officers, { name: "", position: "" }] })}>
          Add signatory
        </Button>
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="grid gap-1.5">
            <Label htmlFor="r-adviser">Adviser (Noted by)</Label>
            <Input id="r-adviser" value={sig.adviser} onChange={(e) => setSig({ adviser: e.target.value })} />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="r-dean">Dean (Approved by)</Label>
            <Input id="r-dean" value={sig.dean} onChange={(e) => setSig({ dean: e.target.value })} />
          </div>
        </div>
      </fieldset>

      <div className="flex items-center gap-3">
        <Button type="button" disabled={pending} onClick={() => startTransition(async () => setState(await saveResolution(id, d)))}>
          {pending ? "Saving…" : "Save draft"}
        </Button>
        <FormStatus state={state} />
      </div>
    </div>
  );
}
