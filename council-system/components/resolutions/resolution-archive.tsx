"use client";

import Link from "next/link";
import { useState } from "react";
import { formatDate } from "@/lib/format";
import { matchesResolution } from "@/lib/resolutions";
import { Chip, IconTile, List, Row } from "@/components/dashboard/parts";
import { SearchField } from "@/components/ui/search-field";
import { ScrollText } from "lucide-react";
import { NativeSelect } from "@/components/ui/native-select";

type Row = { id: string; number: number; series_year: number; title: string; status: string; approved_date: string | null };

export function ResolutionArchive({ rows, staff }: { rows: Row[]; staff: boolean }) {
  const [q, setQ] = useState("");
  const [year, setYear] = useState("");
  const [status, setStatus] = useState("");
  const years = [...new Set(rows.map((r) => r.series_year))].sort((a, b) => b - a);
  const shown = rows.filter((r) => (!year || String(r.series_year) === year) && (!status || r.status === status) && matchesResolution(r, q));

  const tone = { approved: "paid", draft: "muted", archived: "muted" } as const;
  const select = "h-11 w-auto rounded-xl bg-card";

  return (
    <div className="grid gap-3">
      <div className="flex flex-wrap gap-2">
        <SearchField value={q} onChange={setQ} placeholder="Search number or title" label="Search resolutions" className="min-w-48 flex-1" />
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
          <Link key={r.id} href={`/resolutions/${r.id}`} className="block hover:bg-surface">
            <Row
              icon={<IconTile icon={ScrollText} tone={r.status === "approved" ? "paid" : "brand"} />}
              title={r.title || "Untitled"}
              sub={[`No. ${String(r.number).padStart(3, "0")}-${r.series_year}`, r.status !== "draft" && r.approved_date && `Approved ${formatDate(r.approved_date)}`].filter(Boolean).join(" · ")}
              end={(staff || r.status === "archived") && <Chip tone={tone[r.status as keyof typeof tone] ?? "muted"}><span className="capitalize">{r.status}</span></Chip>}
            />
          </Link>
        ))}
      </List>
    </div>
  );
}
