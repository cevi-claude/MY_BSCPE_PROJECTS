"use client";

import { useState, useTransition } from "react";
import { saveResolution, setResolutionStatus, type ResolutionDraft } from "@/app/(app)/resolutions/actions";
import type { ActionState } from "@/lib/form";
import { approvalProblem, resolvedPrefix, whereasPrefix } from "@/lib/resolutions";
import { ResolutionDocument } from "@/components/resolutions/resolution-document";
import { Button } from "@/components/ui/button";
import { FormStatus } from "@/components/ui/form-status";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Panel } from "@/components/ui/page";
import { useLeaveWarning } from "@/components/ui/use-leave-warning";
import { Pencil } from "lucide-react";

const area = "min-h-20 w-full rounded-xl border border-input bg-transparent px-3 py-2 text-base outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 md:text-sm";
const iconBtn = "size-11 text-base";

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
          <div className="flex items-center justify-between gap-2">
            <span className="truncate text-xs font-semibold text-muted-foreground">{prefix(i).trim()}</span>
            <div className="flex shrink-0">
              <Button type="button" variant="ghost" className={iconBtn} onClick={() => onChange(move(items, i, -1))} disabled={i === 0} aria-label="Move up">↑</Button>
              <Button type="button" variant="ghost" className={iconBtn} onClick={() => onChange(move(items, i, 1))} disabled={i === items.length - 1} aria-label="Move down">↓</Button>
              <Button type="button" variant="ghost" onClick={() => onChange(items.filter((_, k) => k !== i))}>Remove</Button>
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
      <Button type="button" variant="outline" className="justify-self-start" onClick={() => onChange([...items, ""])}>
        Add clause
      </Button>
    </fieldset>
  );
}

// Draft editor plus the printed document, which follows what you type.
export function ResolutionEditor({ id, no, header, placeHint, initial }: {
  id: string;
  no: { number: number; series_year: number };
  header: React.ReactNode;
  placeHint: string;
  initial: ResolutionDraft;
}) {
  const [d, setD] = useState(initial);
  const [saved, setSaved] = useState(initial);
  const [state, setState] = useState<ActionState>(null);
  const [pending, startTransition] = useTransition();
  const [asking, setAsking] = useState(false);
  const set = <K extends keyof ResolutionDraft>(k: K, v: ResolutionDraft[K]) => setD((cur) => ({ ...cur, [k]: v }));
  const sig = d.signatories;
  const setSig = (s: Partial<typeof sig>) => set("signatories", { ...sig, ...s });
  const setOfficer = (i: number, o: Partial<(typeof sig.officers)[number]>) => setSig({ officers: sig.officers.map((x, k) => (k === i ? { ...x, ...o } : x)) });
  const dirty = JSON.stringify(d) !== JSON.stringify(saved);

  useLeaveWarning(dirty, "This draft has unsaved changes. Leave without saving?");

  const save = async () => {
    const res = await saveResolution(id, d);
    if (!res?.error) setSaved(d);
    return res;
  };
  const approve = () => {
    const problem = approvalProblem(d);
    if (problem) return setState({ error: problem });
    setAsking(false);
    startTransition(async () => {
      const res = await save();
      setState(res?.error ? res : await setResolutionStatus(id, "approved"));
    });
  };

  return (
    <>
      <Panel label="Edit draft" icon={Pencil} variant="soft" open>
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
              <Input id="r-place" value={d.place ?? ""} onChange={(e) => set("place", e.target.value)} placeholder={placeHint} />
            </div>
          </div>

          <fieldset className="grid gap-2">
            <legend className="mb-1 text-sm font-medium">Signatories</legend>
            {sig.officers.map((o, i) => (
              <div key={i} className="flex flex-wrap gap-2 border-b pb-2 last-of-type:border-0 sm:flex-nowrap sm:border-0 sm:pb-0">
                <Input value={o.name} onChange={(e) => setOfficer(i, { name: e.target.value })} placeholder="Name" className="min-w-0 basis-full sm:basis-auto sm:flex-1" aria-label="Signatory name" />
                <Input value={o.position} onChange={(e) => setOfficer(i, { position: e.target.value })} placeholder="Position" className="min-w-0 flex-1 sm:w-48 sm:flex-none" aria-label="Signatory position" />
                <div className="flex shrink-0">
                  <Button type="button" variant="ghost" className={iconBtn} onClick={() => setSig({ officers: move(sig.officers, i, -1) })} disabled={i === 0} aria-label="Move up">↑</Button>
                  <Button type="button" variant="ghost" className={iconBtn} onClick={() => setSig({ officers: move(sig.officers, i, 1) })} disabled={i === sig.officers.length - 1} aria-label="Move down">↓</Button>
                  <Button type="button" variant="ghost" onClick={() => setSig({ officers: sig.officers.filter((_, k) => k !== i) })}>Remove</Button>
                </div>
              </div>
            ))}
            <Button type="button" variant="outline" className="justify-self-start" onClick={() => setSig({ officers: [...sig.officers, { name: "", position: "" }] })}>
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

          <div className="flex flex-wrap items-center gap-3">
            <Button type="button" variant="outline" disabled={pending || !dirty} onClick={() => startTransition(async () => setState(await save()))}>
              {pending ? "Saving…" : dirty ? "Save draft" : "Saved"}
            </Button>
            <Button type="button" disabled={pending} onClick={() => { setState(null); setAsking(true); }}>Save and approve</Button>
            <FormStatus state={state} />
            {asking && (
              <div role="group" aria-label="Confirm" onKeyDown={(e) => e.key === "Escape" && setAsking(false)} className="grid w-full gap-2.5 rounded-tile bg-muted p-3 sm:max-w-md">
                <p className="text-sm">Save and approve this resolution? It becomes read-only and visible to members.</p>
                <div className="flex flex-wrap gap-2">
                  <Button type="button" variant="outline" onClick={() => setAsking(false)}>Cancel</Button>
                  <Button type="button" onClick={approve} autoFocus>Approve</Button>
                </div>
              </div>
            )}
          </div>
        </div>
      </Panel>

      <ResolutionDocument header={header} r={{ ...no, ...d, signatories: { ...sig, officers: sig.officers.filter((o) => o.name.trim()) } }} />
    </>
  );
}
