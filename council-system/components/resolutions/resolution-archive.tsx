"use client";

import Link from "next/link";
import { useState } from "react";
import { formatDate } from "@/lib/format";
import { matchesResolution } from "@/lib/resolutions";
import { Chip, List } from "@/components/dashboard/parts";
import { SearchField } from "@/components/ui/search-field";
import { NativeSelect } from "@/components/ui/native-select";

type Row = { id: string; number: number; series_year: number; title: string; status: string; approved_date: string | null };

export function ResolutionArchive({ rows, staff }: { rows: Row[]; staff: boolean }) {
  const [q, setQ] = useState("");
  const [year, setYear] = useState("");
  const [status, setStatus] = useState("");
  const years = [...new Set(rows.map((r) => r.series_year))].sort((a, b) => b - a);
  const shown = rows.filter((r) => (!year || String(r.series_year) === year) && (!status || r.status === status) && matchesResolution(r, q));

  const tone = { approved: "paid", draft: "warn", archived: "muted" } as const;
  const select = "h-11 w-auto rounded-full bg-card";

  return (
    <div className="grid gap-3">
      <div className="flex flex-wrap gap-2">
        <SearchField value={q} onChange={setQ} placeholder="Search by number, title or year" label="Search resolutions" className="min-w-48 flex-1" />
        <NativeSelect value={year} onChange={(e) => setYear(e.target.value)} className={select} aria-label="Series year">
          <option value="">All years</option>
          {years.map((y) => <option key={y}>{y}</option>)}
        </NativeSelect>
        {staff && (
          <NativeSelect value={status} onChange={(e) => setStatus(e.target.value)} className={select} aria-label="Status">
            <option value="">All statuses</option>
            <option value="draft">Draft</option>
            <option value="approved">Approved</option>
            <option value="archived">Archived</option>
          </NativeSelect>
        )}
      </div>
      <List empty={rows.length ? "No matches." : "No resolutions yet."}>
        {shown.map((r) => (
          <Link key={r.id} href={`/resolutions/${r.id}`} className="flex flex-wrap items-center gap-x-3.5 gap-y-1 px-[18px] py-3.5 hover:bg-muted">
            <span className="w-16 flex-none font-mono text-xs font-semibold text-brand-strong">{String(r.number).padStart(3, "0")}-{r.series_year}</span>
            <span className="min-w-0 flex-1 basis-44">
              <span className="block font-serif text-base leading-snug font-semibold">{r.title || "Untitled"}</span>
              <span className="block text-[13px] text-muted-foreground">
                {r.status !== "draft" && r.approved_date ? `Approved ${formatDate(r.approved_date)}` : "Not approved yet"}
              </span>
            </span>
            {(staff || r.status === "archived") && <Chip tone={tone[r.status as keyof typeof tone] ?? "muted"}><span className="capitalize">{r.status}</span></Chip>}
          </Link>
        ))}
      </List>
    </div>
  );
}
