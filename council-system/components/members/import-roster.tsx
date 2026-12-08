"use client";

import Papa from "papaparse";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { importMembers } from "@/app/(app)/members/actions";
import { mapRoster, type RosterCsvRow, type RosterResult as Result } from "@/lib/roster-csv";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export function ImportRoster({ existing }: { existing: { id_number: string; active: boolean }[] }) {
  const router = useRouter();
  const [result, setResult] = useState<Result | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const [deactivate, setDeactivate] = useState(false);

  function onFile(file: File | undefined) {
    setMessage(null);
    setResult(null);
    if (!file) return;
    Papa.parse<Record<string, string>>(file, {
      header: true,
      skipEmptyLines: "greedy",
      complete: (res) => setResult(mapRoster(res.meta.fields ?? [], res.data, new Set(existing.map((m) => m.id_number)))),
      error: (err) => setMessage(err.message),
    });
  }

  // Extra isNew field is ignored: the action rebuilds each row from known fields.
  function confirm(rows: RosterCsvRow[]) {
    startTransition(async () => {
      const res = await importMembers(rows, deactivate);
      if (res?.error) return setMessage(res.error);
      router.push("/members");
    });
  }

  const rows = result && "rows" in result ? result.rows : null;
  const newCount = rows?.filter((r) => r.isNew).length ?? 0;
  const inFile = new Set(rows?.map((r) => r.id_number));
  const missing = existing.filter((m) => m.active && !inFile.has(m.id_number)).length;

  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-center gap-3">
        <Input type="file" accept=".csv,text/csv" onChange={(e) => onFile(e.target.files?.[0])} className="max-w-sm" aria-label="Roster CSV file" />
        <a href={`data:text/csv;charset=utf-8,${encodeURIComponent("Name,ID Number,Section,Year Level,Email\n")}`} download="roster-template.csv" className="inline-flex min-h-11 items-center text-sm font-semibold text-brand-strong hover:underline">
          Download a template
        </a>
      </div>

      {result && "error" in result && <p role="alert" className="text-sm text-destructive">{result.error}</p>}
      {message && <p role="alert" className="text-sm text-destructive">{message}</p>}

      {rows && result && "skipped" in result && (
        <>
          <p className="text-sm">
            <strong>{newCount}</strong> new, <strong>{rows.length - newCount}</strong> will be updated (same ID number)
            {result.skipped.length > 0 && <>, <strong>{result.skipped.length}</strong> skipped</>}.
          </p>
          {result.skipped.length > 0 && (
            <ul className="list-inside list-disc text-sm text-muted-foreground">
              {result.skipped.map((s) => (
                <li key={s.line}>Line {s.line}: {s.reason}</li>
              ))}
            </ul>
          )}
          <div className="max-h-96 overflow-auto rounded-lg border">
            <table className="w-full text-sm">
              <thead className="sticky top-0 bg-muted text-left">
                <tr>
                  <th className="px-3 py-2 font-medium">ID number</th>
                  <th className="px-3 py-2 font-medium">Name</th>
                  <th className="px-3 py-2 font-medium">Section</th>
                  <th className="px-3 py-2 font-medium">Year</th>
                  <th className="px-3 py-2 font-medium" />
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.id_number} className="border-t">
                    <td className="px-3 py-1.5 font-mono">{r.id_number}</td>
                    <td className="px-3 py-1.5">{r.full_name}</td>
                    <td className="px-3 py-1.5">{r.section}</td>
                    <td className="px-3 py-1.5">{r.year_level}</td>
                    <td className="px-3 py-1.5 text-xs text-muted-foreground">{r.isNew ? "New" : "Update"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {missing > 0 && (
            <label className="flex min-h-11 items-start gap-3 text-sm">
              <input type="checkbox" checked={deactivate} onChange={(e) => setDeactivate(e.target.checked)} className="mt-0.5 size-5 flex-none accent-primary" />
              <span>
                <span className="font-semibold">Mark the {missing} active {missing === 1 ? "member" : "members"} not in this file as inactive</span>
                <span className="block text-muted-foreground">Use this when the file is the full roster for the new semester. Their records stay.</span>
              </span>
            </label>
          )}
          <Button onClick={() => confirm(rows)} disabled={pending || rows.length === 0} className="justify-self-start">
            {pending ? "Importing…" : `Import ${rows.length} members`}
          </Button>
        </>
      )}
    </div>
  );
}
