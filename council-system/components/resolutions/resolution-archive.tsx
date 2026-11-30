"use client";

import Link from "next/link";
import { useState } from "react";
import { matchesResolution, resolutionNo } from "@/lib/resolutions";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";

type Row = { id: string; number: number; series_year: number; title: string; status: string; approved_date: string | null };

export function ResolutionArchive({ rows, staff }: { rows: Row[]; staff: boolean }) {
  const [q, setQ] = useState("");
  const [year, setYear] = useState("");
  const [status, setStatus] = useState("");
  const years = [...new Set(rows.map((r) => r.series_year))].sort((a, b) => b - a);
  const shown = rows.filter((r) => (!year || String(r.series_year) === year) && (!status || r.status === status) && matchesResolution(r, q));

  return (
    <div className="grid gap-3">
      <div className="flex flex-wrap gap-2">
        <Input type="search" placeholder="Search number or title" value={q} onChange={(e) => setQ(e.target.value)} className="max-w-xs" aria-label="Search resolutions" />
        <NativeSelect value={year} onChange={(e) => setYear(e.target.value)} className="w-32" aria-label="Series year">
          <option value="">All years</option>
          {years.map((y) => <option key={y}>{y}</option>)}
        </NativeSelect>
        {staff && (
          <NativeSelect value={status} onChange={(e) => setStatus(e.target.value)} className="w-36" aria-label="Status">
            <option value="">All statuses</option>
            <option value="draft">Draft</option>
            <option value="approved">Approved</option>
            <option value="archived">Archived</option>
          </NativeSelect>
        )}
      </div>
      <ul className="divide-y rounded-lg border">
        {shown.map((r) => (
          <li key={r.id}>
            <Link href={`/resolutions/${r.id}`} className="flex flex-wrap items-baseline justify-between gap-2 px-4 py-3 hover:bg-muted/50">
              <div className="min-w-0">
                <p className="text-sm text-muted-foreground">{resolutionNo(r.number, r.series_year)}</p>
                <p className="font-medium">{r.title}</p>
              </div>
              <span className="text-xs capitalize text-muted-foreground">{r.status}</span>
            </Link>
          </li>
        ))}
        {shown.length === 0 && <li className="px-4 py-6 text-center text-sm text-muted-foreground">{rows.length ? "No matches." : "No resolutions yet."}</li>}
      </ul>
    </div>
  );
}
