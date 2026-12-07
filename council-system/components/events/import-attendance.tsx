"use client";

import Papa from "papaparse";
import { useMemo, useState, useTransition } from "react";
import { importAttendance } from "@/app/(app)/events/actions";
import { detectColumns, isLate, isPresent, matchScans, noTimeOut, mergeScan, type Column, type Columns, type MatchedScan, type RosterMember } from "@/lib/attendance";
import type { ActionState } from "@/lib/form";
import { Button } from "@/components/ui/button";
import { FormStatus } from "@/components/ui/form-status";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";

const timeFmt = new Intl.DateTimeFormat("en-PH", { timeStyle: "short", timeZone: "Asia/Manila" });
const t = (iso: string | null) => (iso ? timeFmt.format(new Date(iso)) : "—");
const COLUMN_LABEL: Record<Column, string> = { name: "Name", id: "ID Number", timeIn: "Time In", timeOut: "Time Out" };

export function ImportAttendance({
  eventId,
  eventDate,
  requireTimeOut,
  lateAfter,
  roster,
}: {
  eventId: string;
  eventDate: string;
  requireTimeOut: boolean;
  lateAfter: string | null;
  roster: RosterMember[];
}) {
  const [file, setFile] = useState<{ headers: string[]; records: Record<string, string>[] } | null>(null);
  const [cols, setCols] = useState<Columns>({});
  const [resolved, setResolved] = useState<Record<number, string>>({}); // line → member id ("" = skip)
  const [state, setState] = useState<ActionState>(null);
  const [pending, startTransition] = useTransition();

  function onFile(f: File | undefined) {
    setFile(null);
    setResolved({});
    setState(null);
    if (!f) return;
    Papa.parse<Record<string, string>>(f, {
      header: true,
      skipEmptyLines: "greedy",
      complete: (res) => {
        const headers = res.meta.fields ?? [];
        setFile({ headers, records: res.data });
        setCols(detectColumns(headers));
      },
      error: (err) => setState({ error: err.message }),
    });
  }

  const ready = !!file && !!cols.timeIn && (!!cols.name || !!cols.id);
  const result = useMemo(() => (ready ? matchScans(file!.records, cols, roster, eventDate) : null), [ready, file, cols, roster, eventDate]);

  // Matched rows plus the unmatched ones the officer assigned to a member.
  const final = useMemo(() => {
    if (!result) return new Map<string, MatchedScan>();
    const m = new Map(result.matched);
    for (const u of result.unmatched) {
      const memberId = resolved[u.line];
      if (!memberId) continue;
      m.set(memberId, mergeScan(m.get(memberId), { member_id: memberId, raw_name: u.name, time_in: u.time_in, time_out: u.time_out, matched_by: "manual" }));
    }
    return m;
  }, [result, resolved]);

  const nameOf = useMemo(() => new Map(roster.map((r) => [r.id, r])), [roster]);
  const noScan = roster.filter((r) => !final.has(r.id));
  const duplicates = [...final.values()].filter((s) => s.scans > 1).length;
  const presentCount = [...final.values()].filter((s) => isPresent(s, requireTimeOut)).length;

  function save() {
    startTransition(async () => {
      const rows = [...final.values()].map(({ member_id, time_in, time_out, raw_name }) => ({ member_id, time_in, time_out, raw_name }));
      setState(await importAttendance(eventId, rows));
    });
  }

  return (
    <div className="grid gap-4">
      <p className="text-sm text-muted-foreground">
        Upload the QR attendance export (CSV). Rows match by ID Number, then by name. Nothing is saved until you confirm.
      </p>
      <Input type="file" accept=".csv,text/csv" onChange={(e) => onFile(e.target.files?.[0])} className="max-w-sm" aria-label="Attendance CSV" />

      {file && (
        <fieldset className="grid gap-3 rounded-lg border p-3 sm:grid-cols-4">
          <legend className="px-1 text-sm font-medium">Columns</legend>
          {(Object.keys(COLUMN_LABEL) as Column[]).map((k) => (
            <div key={k} className="grid gap-1.5">
              <Label htmlFor={`col-${k}`}>{COLUMN_LABEL[k]}</Label>
              <NativeSelect id={`col-${k}`} value={cols[k] ?? ""} onChange={(e) => setCols({ ...cols, [k]: e.target.value || undefined })}>
                <option value="">(none)</option>
                {file.headers.map((h) => (
                  <option key={h}>{h}</option>
                ))}
              </NativeSelect>
            </div>
          ))}
          {!ready && <p className="text-sm text-destructive sm:col-span-4">Pick the Time In column and at least Name or ID Number.</p>}
        </fieldset>
      )}

      {result && (
        <>
          <p className="text-sm">
            <strong>{final.size}</strong> members found ({presentCount} present
            {requireTimeOut && final.size - presentCount > 0 && `, ${final.size - presentCount} missing Time Out`}),{" "}
            <strong>{duplicates}</strong> with duplicate scans (merged), <strong>{result.unmatched.length}</strong> unmatched,{" "}
            <strong>{noScan.length}</strong> on the roster with no scan.
          </p>
          {result.invalid.length > 0 && (
            <ul className="list-inside list-disc text-sm text-destructive">
              {result.invalid.map((i) => (
                <li key={i.line}>Line {i.line}: {i.reason} (skipped)</li>
              ))}
            </ul>
          )}

          {result.unmatched.length > 0 && (
            <section className="grid gap-2">
              <h3 className="text-sm font-medium">Unmatched rows: pick the member or skip</h3>
              <ul className="divide-y rounded-lg border text-sm">
                {result.unmatched.map((u) => (
                  <li key={u.line} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2">
                    <span>
                      {u.name || "(no name)"} <span className="text-muted-foreground">· {u.id_number || "no ID"} · line {u.line}</span>
                    </span>
                    <NativeSelect
                      value={resolved[u.line] ?? ""}
                      onChange={(e) => setResolved({ ...resolved, [u.line]: e.target.value })}
                      className="w-64"
                      aria-label={`Member for line ${u.line}`}
                    >
                      <option value="">Skip</option>
                      {roster.map((r) => (
                        <option key={r.id} value={r.id}>{r.full_name} ({r.id_number})</option>
                      ))}
                    </NativeSelect>
                  </li>
                ))}
              </ul>
            </section>
          )}

          <section className="grid gap-2">
            <h3 className="text-sm font-medium">Will be saved</h3>
            <div className="max-h-96 overflow-auto rounded-lg border">
              <table className="w-full text-sm">
                <thead className="sticky top-0 bg-muted text-left">
                  <tr>
                    <th className="px-3 py-2 font-medium">Member</th>
                    <th className="px-3 py-2 font-medium">Time In</th>
                    <th className="px-3 py-2 font-medium">Time Out</th>
                    <th className="px-3 py-2 font-medium">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {[...final.values()].map((s) => (
                    <tr key={s.member_id} className="border-t">
                      <td className="px-3 py-1.5">
                        {nameOf.get(s.member_id)?.full_name}
                        <span className="text-xs text-muted-foreground">
                          {s.matched_by === "name" && " · matched by name"}
                          {s.matched_by === "manual" && " · picked"}
                          {s.scans > 1 && ` · ${s.scans} scans`}
                        </span>
                      </td>
                      <td className="px-3 py-1.5">{t(s.time_in)}</td>
                      <td className="px-3 py-1.5">{t(s.time_out)}</td>
                      <td className={`px-3 py-1.5 text-xs font-medium ${isPresent(s, requireTimeOut) ? "" : "text-destructive"}`}>
                        {isPresent(s, requireTimeOut) ? "Present" : noTimeOut(s, requireTimeOut) ? "No Time Out" : "Absent"}
                        {isLate(s, eventDate, lateAfter) && " · late"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          {noScan.length > 0 && (
            <details className="text-sm">
              <summary className="cursor-pointer">No scan ({noScan.length}): will be absent unless checked in manually</summary>
              <p className="pt-2 text-muted-foreground">{noScan.map((r) => r.full_name).join(", ")}</p>
            </details>
          )}

          <div className="flex items-center gap-3">
            <Button onClick={save} disabled={pending || final.size === 0}>{pending ? "Saving…" : `Save attendance for ${final.size}`}</Button>
            <FormStatus state={state} />
          </div>
        </>
      )}
      {!result && <FormStatus state={state} />}
    </div>
  );
}
